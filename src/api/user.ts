/** C 端用户域 API：收藏 / 订阅 / 站内通知（方案 5.3.2 🔐 部分） */
import { http } from './request'
import type { FavoriteItem, Notification, PageResult, RecruitmentInfo, Subscription } from '@/types/api'

export const userApi = {
  // ---- 收藏 ----
  addFavorite(infoId: number): Promise<boolean> {
    return http.post(`/portal/favorites/${infoId}`)
  },
  removeFavorite(infoId: number): Promise<boolean> {
    return http.delete(`/portal/favorites/${infoId}`)
  },
  /** 一键清空全部收藏 */
  clearFavorites(): Promise<boolean> {
    return http.delete('/portal/favorites')
  },
  getFavorites(pageNo = 1, pageSize = 10): Promise<PageResult<FavoriteItem>> {
    return http.get('/portal/favorites', { pageNo, pageSize })
  },
  /** 详情页收藏态查询：复用收藏列表接口在小分页下探测（仅 Mock 演示用，真实后端可直接传 infoIds） */
  getFavoriteIds(pageSize = 100): Promise<Set<number>> {
    return http.get<PageResult<FavoriteItem>>('/portal/favorites', { pageNo: 1, pageSize }).then((page) => new Set(page.list.map((f) => f.infoId)))
  },

  // ---- 订阅偏好 ----
  getSubscription(): Promise<Subscription> {
    return http.get('/portal/subscription')
  },
  saveSubscription(sub: Subscription): Promise<boolean> {
    return http.put('/portal/subscription', sub)
  },

  // ---- 站内通知 ----
  getNotifications(): Promise<Notification[]> {
    return http.get('/portal/notifications')
  },
  markRead(id: number): Promise<boolean> {
    return http.put('/portal/notifications/read', { id })
  },
  markAllRead(): Promise<boolean> {
    return http.put('/portal/notifications/read', { all: true })
  },
  getUnreadCount(): Promise<number> {
    return http.get('/portal/notifications/unread-count')
  },
}

/** 列表卡片所需的最小信息类型（收藏列表里内嵌） */
export type FavoriteInfo = RecruitmentInfo
