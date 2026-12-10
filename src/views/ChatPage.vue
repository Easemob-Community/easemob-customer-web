<script setup lang="ts">
import { computed } from 'vue'
import { EmMessageInput, EmMessageList, useUIKit } from '@easemob-community/uikit-im'
import type { ChatConfig } from '@easemob-community/uikit-im'
import { useSessionStore } from '@/store/session'
import { useCustomerChat } from './composables/useCustomerChat'
import WelcomeCard from './components/WelcomeCard.vue'
import EvaluateDialog from './components/EvaluateDialog.vue'

const sessionStore = useSessionStore()
const { h5 } = useUIKit()
const {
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
} = useCustomerChat()

const isClosed = computed(() =>
  ['CLOSED', 'EVALUATED'].includes(sessionStore.sessionInfo?.status ?? '')
)
const hasTeam = computed(() => ['DEDICATED', 'COLLABORATIVE'].includes(sessionStore.sessionInfo?.scene ?? ''))
const waitingForAgent = computed(() => waitingForHuman.value || Boolean(sessionStore.sessionInfo?.queuePosition))
const hasEvaluated = computed(() => sessionStore.sessionInfo?.status === 'EVALUATED' || evaluationScore.value !== null)
const teamName = computed(() => sessionStore.sessionInfo?.teamName || '')
const teamMembers = computed(() => sessionStore.sessionInfo?.members || [])
const title = computed(() => {
  const scene = sessionStore.sessionInfo?.scene
  if (scene === 'DEDICATED') return '我的支持群'
  if (scene === 'COLLABORATIVE') return '协同服务'
  return '在线客服'
})

const chatConfig: ChatConfig = {
  enableDraft: false,
  hooks: {
    resolveExt: ({ conversationId }) => {
      const session = sessionStore.sessionInfo
      if (!session || session.groupId !== conversationId) {
        throw new Error('会话已切换，请重新发送')
      }
      return { sessionId: session.sessionId }
    },
    afterSend: recordSentMessage
  },
  input: {
    mode: 'simple',
    showSendButton: true,
    resizable: false,
    expandable: false,
    enableTyping: false,
    features: {
      emoji: false,
      image: false,
      file: false,
      voice: false,
      video: false,
      translation: false,
      contactCard: false,
      mention: false
    }
  },
  messageList: {
    showAvatar: true,
    showSelfAvatar: false,
    showTime: 'always',
    bubbleShape: 'round',
    messageGap: 12,
    messagePadding: 16,
    loadHistory: { enable: true, mode: 'auto' },
    pinnedBar: { visible: false },
    search: { enabled: false },
    messageStatus: { showText: false }
  },
  messageAction: {
    enableQuote: false,
    enableCopy: true,
    enableDownload: true,
    enableDelete: false,
    enableRecall: false,
    enableRecallOther: false,
    enableEdit: false,
    enableForward: false,
    enableMultiSelect: false,
    enableTranslate: false,
    enableVoiceToText: false,
    enablePin: false
  },
  groupReadReceipt: { enabled: false }
}
</script>

<template>
  <div class="chat-page">
    <div class="chat-header">
      <span class="title">{{ title }}</span>
      <span v-if="sessionStore.sessionInfo" class="status">
        <template v-if="isClosed">已结束</template>
        <template v-else-if="sessionStore.sessionInfo.scene === 'DEDICATED'">{{ teamName || '专属服务' }}</template>
        <template v-else-if="sessionStore.sessionInfo.scene === 'COLLABORATIVE'">协同服务中</template>
        <template v-else>
          {{ sessionStore.sessionInfo.handlerType === 'HUMAN' ? '人工服务中' : '智能客服' }}
        </template>
      </span>
    </div>

    <div v-if="!started" class="start-panel">
      <WelcomeCard welcome="" @click-question="start" />
      <button class="start-btn" :disabled="sessionStore.loading" @click="start()">
        {{ sessionStore.loading ? '接入中...' : '开始咨询' }}
      </button>
    </div>

    <template v-else>
      <WelcomeCard
        v-if="!isClosed"
        :welcome="sessionStore.sessionInfo?.welcome"
        @click-question="sendText"
      />
      <div v-if="hasTeam && teamMembers.length" class="team-panel">
        <span class="team-label">{{ teamName || '服务团队' }}：</span>
        <span v-for="m in teamMembers" :key="m.agentId" class="team-member">{{ m.nickname }}</span>
      </div>
      <EmMessageList class="uikit-message-list" :config="chatConfig" />
      <div v-if="isClosed" class="closed-bar">
        <span class="closed-text">会话已结束</span>
        <div class="closed-actions">
          <button v-if="!hasEvaluated" type="button" class="evaluate-btn" @click="showEvaluate = true">
            评价本次服务
          </button>
          <span v-else class="evaluated-text">
            已评价<template v-if="evaluationScore !== null"> · {{ evaluationScore }} 分</template>
          </span>
          <button class="restart-btn" :disabled="sessionStore.loading || sending" @click="restart">
            {{ sessionStore.loading ? '接入中...' : '重新咨询' }}
          </button>
        </div>
      </div>
      <template v-else>
        <div class="input-area">
          <div v-if="waitingForAgent" class="queue-tip" role="status">
            <template v-if="sessionStore.sessionInfo?.queuePosition">
              正在为您排队，当前第 {{ sessionStore.sessionInfo.queuePosition }} 位，请稍候～
            </template>
            <template v-else>正在为您接入人工客服，请稍候～</template>
          </div>
          <EmMessageInput
            class="uikit-message-input"
            :config="chatConfig"
            :is-group="true"
            :keyboard-height="h5.keyboardHeight.value"
          >
          <template #toolbar-extra>
            <button
              v-if="sessionStore.sessionInfo?.handlerType === 'AI'"
              type="button"
              class="transfer-btn"
              :disabled="sending || transferring || waitingForHuman"
              @click="transfer"
            >
              {{ transferring ? '申请中…' : waitingForHuman ? '等待接入…' : '转人工' }}
            </button>
            </template>
          </EmMessageInput>
        </div>
      </template>
      <EvaluateDialog
        v-if="showEvaluate && sessionStore.sessionInfo"
        :session-id="sessionStore.sessionInfo.sessionId"
        @close="showEvaluate = false"
        @submitted="completeEvaluation"
      />
    </template>
  </div>
</template>

<style scoped>
.chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  min-height: 0;
  max-width: 480px;
  margin: 0 auto;
  background: #fff;
  border-left: 1px solid #e5e5e5;
  border-right: 1px solid #e5e5e5;
}
.chat-header {
  display: flex;
  flex: none;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  padding-top: calc(12px + var(--uikit-safe-top, 0px));
  background: #3b6cff;
  color: #fff;
}
.title {
  font-weight: 600;
}
.status {
  font-size: 13px;
}
.start-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 20px;
  padding: 20px;
}
.start-btn {
  padding: 12px 40px;
  background: #3b6cff;
  color: #fff;
  border: none;
  border-radius: 24px;
  font-size: 16px;
  cursor: pointer;
}
.start-btn:disabled {
  opacity: 0.7;
}
.team-panel {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}
.team-label {
  font-size: 13px;
  color: #666;
}
.team-member {
  font-size: 12px;
  padding: 2px 10px;
  background: #eef2ff;
  color: #3b6cff;
  border-radius: 12px;
}
.uikit-message-list {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.closed-bar {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 16px 12px;
  padding-bottom: calc(16px + var(--uikit-safe-bottom, 0px));
  border-top: 1px solid #e5e5e5;
  background: #fafafa;
}
.closed-text {
  color: #999;
  font-size: 13px;
}
.closed-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.evaluate-btn {
  padding: 8px 20px;
  border: 1px solid #3b6cff;
  border-radius: 20px;
  color: #3b6cff;
  background: #fff;
  font-size: 14px;
  cursor: pointer;
}
.evaluated-text {
  color: #666;
  font-size: 14px;
}
.restart-btn {
  padding: 8px 32px;
  background: #3b6cff;
  color: #fff;
  border: none;
  border-radius: 20px;
  font-size: 14px;
  cursor: pointer;
}
.restart-btn:disabled {
  opacity: 0.7;
}
.input-area {
  flex: none;
  border-top: 1px solid var(--uikit-border-light);
  background: var(--uikit-bg-base);
}
.uikit-message-input {
  flex: none;
}
.transfer-btn {
  align-self: center;
  padding: 6px 12px;
  border: 1px solid var(--uikit-primary-color);
  border-radius: var(--uikit-components-radius);
  color: var(--uikit-primary-color);
  background: var(--uikit-bg-base);
  cursor: pointer;
  white-space: nowrap;
}
.transfer-btn:disabled {
  border-color: var(--uikit-border-color);
  color: var(--uikit-text-tertiary);
  cursor: not-allowed;
}
.queue-tip {
  padding: 8px 16px;
  color: var(--uikit-warning-color);
  background: var(--uikit-bg-base);
  font-size: 14px;
  text-align: center;
}
</style>
