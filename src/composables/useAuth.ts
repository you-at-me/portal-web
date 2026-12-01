/** 登录态 composable：未登录跳转 /login 并记录回跳地址 */
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'

const REDIRECT_KEY = 'portal_redirect'

export function useAuth() {
  const userStore = useUserStore()
  const router = useRouter()
  const route = useRoute()

  /** 要求登录；未登录则跳登录页并携带回跳地址 */
  function requireLogin(): boolean {
    if (userStore.isLoggedIn) return true
    sessionStorage.setItem(REDIRECT_KEY, route.fullPath)
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return false
  }

  return { userStore, requireLogin }
}

export function consumeRedirect(): string | null {
  const key = sessionStorage.getItem(REDIRECT_KEY)
  const queryRedirect = key
  sessionStorage.removeItem(REDIRECT_KEY)
  return queryRedirect
}
