import { defineStore } from 'pinia'
import { ref } from 'vue'
import { guestToken } from '@/api/session'

const STORAGE_KEYS = {
  userId: 'cs_guest_user_id',
  nickname: 'cs_guest_nickname',
  token: 'cs_guest_token',
  easemobToken: 'cs_easemob_token'
}

export const useUserStore = defineStore('user', () => {
  const userId = ref(localStorage.getItem(STORAGE_KEYS.userId) || '')
  const nickname = ref(localStorage.getItem(STORAGE_KEYS.nickname) || '访客')
  const token = ref(localStorage.getItem(STORAGE_KEYS.token) || '')
  const easemobToken = ref(localStorage.getItem(STORAGE_KEYS.easemobToken) || '')
  const tokenRefreshRequested = ref(0)
  let refreshPromise: Promise<void> | null = null

  function requestTokenRefresh() {
    tokenRefreshRequested.value += 1
  }

  function setUser(data: { userId: string; nickname?: string; token?: string; easemobToken?: string }) {
    userId.value = data.userId
    localStorage.setItem(STORAGE_KEYS.userId, data.userId)
    if (data.nickname) {
      nickname.value = data.nickname
      localStorage.setItem(STORAGE_KEYS.nickname, data.nickname)
    }
    if (data.token) {
      token.value = data.token
      localStorage.setItem(STORAGE_KEYS.token, data.token)
    }
    if (data.easemobToken) {
      easemobToken.value = data.easemobToken
      localStorage.setItem(STORAGE_KEYS.easemobToken, data.easemobToken)
    }
  }

  async function refreshTokens(channel = 'web') {
    if (refreshPromise) return refreshPromise
    refreshPromise = (async () => {
      const guest = await guestToken({
        userId: userId.value || undefined,
        nickname: nickname.value,
        channel
      })
      if (guest.code !== 0) throw new Error(guest.msg)
      setUser({
        userId: guest.data.userId,
        token: guest.data.token,
        easemobToken: guest.data.easemobToken
      })
    })()
    try {
      await refreshPromise
    } finally {
      refreshPromise = null
    }
  }

  async function ensureCredentials(channel = 'web') {
    if (userId.value && token.value && easemobToken.value) return
    await refreshTokens(channel)
  }

  return {
    userId,
    nickname,
    token,
    easemobToken,
    tokenRefreshRequested,
    setUser,
    requestTokenRefresh,
    refreshTokens,
    ensureCredentials
  }
})
