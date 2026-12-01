/** 用户 store：Token 持久化 + 登录态 + 未读通知数 */
import { defineStore } from 'pinia'
import { authApi } from '@/api/auth'
import { userApi } from '@/api/user'
import { TOKEN_KEY } from '@/api/request'
import type { User } from '@/types/api'

interface UserState {
  token: string | null
  user: User | null
  unreadCount: number
}

export const useUserStore = defineStore('user', {
  state: (): UserState => ({
    token: localStorage.getItem(TOKEN_KEY),
    user: null,
    unreadCount: 0,
  }),

  getters: {
    isLoggedIn: (state) => !!state.token,
  },

  actions: {
    setSession(token: string, user: User) {
      this.token = token
      this.user = user
      localStorage.setItem(TOKEN_KEY, token)
    },

    /** 应用启动时恢复登录态（Token 失效时静默清除） */
    async restoreSession() {
      if (!this.token) return
      try {
        this.user = await authApi.me()
        await this.refreshUnread()
      } catch {
        // 401 已由拦截器处理；其余错误静默，不打断首屏
        if (this.user === null) {
          this.clearSession()
        }
      }
    },

    async login(account: string, password: string) {
      const result = await authApi.login({ account, password })
      this.setSession(result.token, result.user)
      await this.refreshUnread()
    },

    async logout() {
      try {
        await authApi.logout()
      } finally {
        this.clearSession()
      }
    },

    async refreshUnread() {
      if (!this.token) return
      try {
        this.unreadCount = await userApi.getUnreadCount()
      } catch {
        /* 忽略：角标属非关键信息 */
      }
    },

    clearSession() {
      this.token = null
      this.user = null
      this.unreadCount = 0
      localStorage.removeItem(TOKEN_KEY)
    },
  },
})
