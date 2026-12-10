import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as sessionApi from '@/api/session'
import { useUserStore } from './user'
import type { CustomerSystemEvent, HandlerType, SessionInfo, SessionStatus } from '@/types'

export const useSessionStore = defineStore('session', () => {
  const sessionInfo = ref<SessionInfo | null>(null)
  const loading = ref(false)

  async function start(channel = 'web') {
    loading.value = true
    try {
      const userStore = useUserStore()
      await userStore.ensureCredentials(channel)

      const res = await sessionApi.startSession({ userId: userStore.userId, channel })
      if (res.code !== 0) throw new Error(res.msg)
      sessionInfo.value = {
        sessionId: res.data.sessionId,
        groupId: res.data.groupId,
        status: res.data.status,
        handlerType: res.data.handlerType,
        scene: res.data.scene || 'ONE_TO_ONE',
        aiAccount: res.data.aiAccount || {
          id: res.data.aiAccountId || '',
          nickname: res.data.aiNickname || '智能客服'
        },
        teamName: res.data.teamName,
        members: res.data.members || [],
        welcome: res.data.welcome,
        queuePosition: 0
      }
      return res.data
    } finally {
      loading.value = false
    }
  }

  function applySystemEvent(e: CustomerSystemEvent) {
    if (!sessionInfo.value) return
    if (e.type === 'TRANSFERRED') {
      sessionInfo.value.handlerType = 'HUMAN'
      sessionInfo.value.agent = e.agent
      sessionInfo.value.queuePosition = 0
    } else if (e.type === 'QUEUE_UPDATE') {
      sessionInfo.value.queuePosition = e.position ?? 0
    } else if (e.type === 'CLOSED') {
      sessionInfo.value.status = 'CLOSED' as SessionStatus
    } else if (e.type === 'INVITED') {
      sessionInfo.value.scene = 'COLLABORATIVE'
      const agent = e.agent
      if (agent && !sessionInfo.value.members?.some((m) => m.agentId === agent.id)) {
        sessionInfo.value.members = [
          ...(sessionInfo.value.members || []),
          { agentId: agent.id, nickname: agent.nickname, role: agent.role || '' }
        ]
      }
    }
  }

  function markEvaluated() {
    if (sessionInfo.value) {
      sessionInfo.value.status = 'EVALUATED'
    }
  }

  function setHandlerType(type: HandlerType) {
    if (sessionInfo.value) {
      sessionInfo.value.handlerType = type
    }
  }

  async function transferToHuman(reason = 'USER_TRANSFER') {
    const userStore = useUserStore()
    if (!sessionInfo.value || !userStore.userId) return
    const res = await sessionApi.transferSession({
      sessionId: sessionInfo.value.sessionId,
      userId: userStore.userId,
      reason
    })
    if (res.code !== 0) throw new Error(res.msg)
  }

  return { sessionInfo, loading, start, applySystemEvent, setHandlerType, markEvaluated, transferToHuman }
})
