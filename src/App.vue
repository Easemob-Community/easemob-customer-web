<script setup lang="ts">
import { EmUIKitProvider } from '@easemob-community/uikit-im'
import { useUserStore } from '@/store/user'
import ChatPage from './views/ChatPage.vue'

const appKey = import.meta.env.VITE_EASEMOB_APP_KEY
const userStore = useUserStore()

function handleTokenExpired() {
  userStore.requestTokenRefresh()
}

const theme = {
  mode: 'light' as const,
  primaryColor: { h: 225, s: 100, l: 62 },
  bubbleColor: { self: '#3b6cff', other: '#f1f1f1' },
  chatBg: '#f7f8fa',
  inputBg: '#ffffff'
}

const h5 = {
  safeArea: true,
  keyboardAdapt: true,
  pullRefresh: 'auto'
} as const
</script>

<template>
  <EmUIKitProvider
    :app-key="appKey"
    locale="zh-CN"
    :theme="theme"
    :h5="h5"
    :enable-contact="false"
    :enable-blocklist="false"
    :enable-presence="false"
    :enable-user-info-subscription="false"
    :enable-draft="false"
    :enable-at-me="false"
    :enable-typing="false"
    :enable-read-receipt="false"
    :notification="{ enable: false }"
    :on-token-will-expire="handleTokenExpired"
    :on-token-expired="handleTokenExpired"
  >
    <ChatPage />
  </EmUIKitProvider>
</template>

<style>
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
#app {
  min-height: 100vh;
  min-height: 100dvh;
  background: #f5f6f8;
}
</style>
