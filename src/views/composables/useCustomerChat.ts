import { onUnmounted, ref, watch } from 'vue'
import {
  useChat,
  useClient,
  useConversation,
  useConversationStore,
  useToast
} from '@easemob-community/uikit-im'
import type { UiMessage } from '@easemob-community/uikit-im'
import { recordMessage } from '@/api/session'
import { useSessionStore } from '@/store/session'
import { useUserStore } from '@/store/user'
import type { CustomerSystemEvent, CustomerSystemEventType, SessionAgent } from '@/types'

const BUSINESS_EVENTS: CustomerSystemEventType[] = ['TRANSFERRED', 'QUEUE_UPDATE', 'CLOSED', 'INVITED']

type SentMessage = Pick<UiMessage, 'type' | 'body' | 'ext' | 'msgServerId' | 'msgLocalId'>

function messageIdentity(message: UiMessage) {
  return message.msgServerId || message.msgLocalId || message.localId || ''
}

function parseAgent(value: unknown): SessionAgent | undefined {
  if (!value || typeof value !== 'object') return undefined
  const agent = value as Record<string, unknown>
  if (typeof agent.id !== 'string') return undefined
  return {
    id: agent.id,
    nickname: typeof agent.nickname === 'string' ? agent.nickname : agent.id,
    avatar: typeof agent.avatar === 'string' ? agent.avatar : undefined,
    role: typeof agent.role === 'string' ? agent.role : undefined
  }
}

export function useCustomerChat() {
  const sessionStore = useSessionStore()
  const userStore = useUserStore()
  const { currentUser, isLoggedIn, login, logout } = useClient()
  const { messages, currentConversation, sendTextMessage } = useChat()
  const conversationStore = useConversationStore()
  const { selectConversation, leaveConversation } = useConversation()
  const toast = useToast()

  const started = ref(false)
  const sending = ref(false)
  const showEvaluate = ref(false)
  const transferring = ref(false)
  const waitingForHuman = ref(false)
  const evaluationScore = ref<number | null>(null)
  let startPromise: Promise<void> | null = null
  let tokenRefreshPromise: Promise<void> | null = null
  let generation = 0
  let acceptEventsAfter = 0
  let handledMessageIds = new Set<string>()

  function resetMessageTracking() {
    handledMessageIds = new Set(messages.value.map(messageIdentity).filter(Boolean))
  }

  function processBusinessMessage(message: UiMessage) {
    const session = sessionStore.sessionInfo
    if (!started.value || !session || message.timestamp < acceptEventsAfter) return
    if (message.conversationId !== session.groupId || message.isOnline === false) return
    const eventSessionId = message.ext.sessionId
    if (typeof eventSessionId === 'string' && eventSessionId !== session.sessionId) return
    const type = message.ext.bizType
    if (typeof type !== 'string' || !BUSINESS_EVENTS.includes(type as CustomerSystemEventType)) return

    const event: CustomerSystemEvent = {
      type: type as CustomerSystemEventType,
      agent: parseAgent(message.ext.agent),
      position: typeof message.ext.position === 'number' ? message.ext.position : undefined
    }
    sessionStore.applySystemEvent(event)
  }

  watch(messages, (list) => {
    for (const message of list) {
      const id = messageIdentity(message)
      if (!id || handledMessageIds.has(id)) continue
      handledMessageIds.add(id)
      processBusinessMessage(message)
    }
  }, { flush: 'post' })

  watch(
    () => sessionStore.sessionInfo?.handlerType,
    (handlerType) => {
      if (handlerType === 'HUMAN') waitingForHuman.value = false
    }
  )

  watch(
    () => sessionStore.sessionInfo?.status,
    (status) => {
      if (status === 'CLOSED' || status === 'EVALUATED') {
        waitingForHuman.value = false
        showEvaluate.value = false
      }
    }
  )

  async function ensureLogin(force = false) {
    if (!force && isLoggedIn.value && currentUser.value === userStore.userId) return
    if (isLoggedIn.value && (force || currentUser.value !== userStore.userId)) await logout()
    await login({ user: userStore.userId, accessToken: userStore.easemobToken })
  }

  async function refreshTokenAndLogin() {
    if (tokenRefreshPromise) return tokenRefreshPromise
    tokenRefreshPromise = (async () => {
      try {
        await userStore.refreshTokens()
        await ensureLogin(true)
      } catch (error) {
        console.error('refresh token failed', error)
        toast.error('登录状态已过期，请重新进入会话')
      } finally {
        tokenRefreshPromise = null
      }
    })()
    return tokenRefreshPromise
  }

  watch(() => userStore.tokenRefreshRequested, () => {
    void refreshTokenAndLogin()
  })

  function selectSessionConversation(startedAt: number) {
    const session = sessionStore.sessionInfo
    if (!session) throw new Error('会话未初始化')
    if (!conversationStore.conversationList.some(item => item.id === session.groupId)) {
      conversationStore.addConversation({
        id: session.groupId,
        name: session.teamName || '在线客服',
        type: 'groupChat',
        unreadCount: 0,
        lastMessageText: '',
        isPinned: false,
        isMuted: false,
        marks: []
      })
    }
    selectConversation(session.groupId)
    acceptEventsAfter = startedAt
    resetMessageTracking()
  }

  function recordSentMessage(message: SentMessage) {
    if (message.type !== 'text' || Array.isArray(message.body)) return
    const content = (message.body as { content?: unknown }).content
    const sessionId = message.ext.sessionId
    if (typeof sessionId !== 'string' || typeof content !== 'string') return

    void recordMessage({
      sessionId,
      msgId: message.msgServerId || message.msgLocalId,
      content,
      type: 'TXT'
    }).then((res) => {
      if (res.code !== 0) throw new Error(res.msg)
    }).catch((error) => {
      console.error('record message failed', error)
      toast.warning('消息已发送，但消息记录同步失败')
    })
  }

  async function sendText(text: string) {
    const content = text.trim()
    const session = sessionStore.sessionInfo
    if (!content || sending.value || !session || ['CLOSED', 'EVALUATED'].includes(session.status)) return
    if (currentConversation.value?.id !== session.groupId) {
      toast.error('当前会话尚未就绪，请稍后重试')
      return
    }

    sending.value = true
    let sentMessage
    try {
      sentMessage = await sendTextMessage(content, { sessionId: session.sessionId })
      if (!sentMessage) throw new Error('消息发送失败')
    } catch (error) {
      console.error('send failed', error)
      toast.error('消息发送失败，请稍后重试')
      sending.value = false
      return
    }

    recordSentMessage(sentMessage)
    sending.value = false
  }

  async function start(question?: string) {
    if (startPromise) return startPromise
    const wasStarted = started.value
    const startedAt = Date.now()
    const ticket = ++generation
    startPromise = (async () => {
      try {
        await sessionStore.start('web')
        if (ticket !== generation) return
        await ensureLogin()
        if (ticket !== generation) return
        selectSessionConversation(startedAt)
        started.value = true
        if (question) await sendText(question)
      } catch (error) {
        console.error('start failed', error)
        if (!wasStarted) started.value = false
        toast.error(error instanceof Error ? error.message : '接入失败，请稍后重试')
      } finally {
        startPromise = null
      }
    })()
    return startPromise
  }

  async function restart() {
    showEvaluate.value = false
    waitingForHuman.value = false
    evaluationScore.value = null
    await start()
  }

  function completeEvaluation(score: number) {
    evaluationScore.value = score
    showEvaluate.value = false
    sessionStore.markEvaluated()
  }

  async function transfer() {
    const session = sessionStore.sessionInfo
    if (transferring.value || waitingForHuman.value || !session || session.handlerType !== 'AI' || ['CLOSED', 'EVALUATED'].includes(session.status)) return
    transferring.value = true
    try {
      await sessionStore.transferToHuman('USER_TRANSFER')
      waitingForHuman.value = sessionStore.sessionInfo?.handlerType === 'AI'
    } catch (error) {
      console.error('transfer failed', error)
      toast.error('转人工失败，请稍后重试')
    } finally {
      transferring.value = false
    }
  }

  onUnmounted(() => {
    generation += 1
    leaveConversation()
  })

  return {
    started,
    sending,
    transferring,
    waitingForHuman,
    showEvaluate,
    evaluationScore,
    start,
    restart,
    sendText,
    transfer,
    completeEvaluation,
    recordSentMessage
  }
}
