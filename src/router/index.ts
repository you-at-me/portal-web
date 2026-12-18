/** 路由：页面结构与路由遵循方案 6.2；requiresAuth 路由由守卫拦截 */
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/stores/user'

declare module 'vue-router' {
  interface RouteMeta {
    /** 需要登录（🔐），守卫拦截跳 /login */
    requiresAuth?: boolean
    title?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/DefaultLayout.vue'),
    children: [
      { path: '', name: 'home', component: () => import('@/views/home/Index.vue'), meta: { title: '首页' } },
      { path: 'positions', name: 'positions', component: () => import('@/views/positions/Index.vue'), meta: { title: '全部职位' } },
      { path: 'ai-chat', name: 'ai-chat', component: () => import('@/views/ai/Chat.vue'), meta: { title: 'AI Chat' } },
      // 旧链接兼容：AI 搜索已升级为 AI Chat
      { path: 'ai-search', redirect: (to) => ({ path: '/ai-chat', query: to.query }) },
      { path: 'list', name: 'list', component: () => import('@/views/list/Index.vue'), meta: { title: '招聘信息列表' } },
      { path: 'info/:id', name: 'detail', component: () => import('@/views/detail/Index.vue'), meta: { title: '公告详情' } },
      { path: 'calendar', name: 'calendar', component: () => import('@/views/calendar/Index.vue'), meta: { title: '报名截止日历' } },
      { path: 'feedback', name: 'feedback', component: () => import('@/views/feedback/Index.vue'), meta: { title: '纠错反馈' } },
      { path: 'login', name: 'login', component: () => import('@/views/user/Login.vue'), meta: { title: '登录' } },
      { path: 'register', name: 'register', component: () => import('@/views/user/Register.vue'), meta: { title: '注册' } },
      { path: 'forgot-password', name: 'forgot-password', component: () => import('@/views/user/ForgotPassword.vue'), meta: { title: '找回密码' } },
      { path: 'user/favorites', name: 'favorites', component: () => import('@/views/user/Favorites.vue'), meta: { requiresAuth: true, title: '我的收藏' } },
      { path: 'user/subscription', name: 'subscription', component: () => import('@/views/user/Subscription.vue'), meta: { requiresAuth: true, title: '订阅偏好' } },
      { path: 'user/notifications', name: 'notifications', component: () => import('@/views/user/Notifications.vue'), meta: { requiresAuth: true, title: '站内通知' } },
      { path: ':pathMatch(.*)*', name: 'not-found', component: () => import('@/views/error/NotFound.vue'), meta: { title: '页面不存在' } },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  },
})

/** 全局守卫：登录拦截 + 页面标题 */
router.beforeEach((to) => {
  if (to.meta.requiresAuth && !useUserStore().isLoggedIn) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
})

router.afterEach((to) => {
  const title = to.meta.title ? `${to.meta.title} - 职智通` : '职智通 - 全国招聘信息聚合平台'
  document.title = title
})

export default router
