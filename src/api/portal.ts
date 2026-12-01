/** C 端 portal 模块 API（方案 5.3.2） */
import { http } from './request'
import type {
  CalendarDayGroup,
  DictItem,
  HomeData,
  InfoQuery,
  PageResult,
  RecruitmentInfo,
  RegionNode,
} from '@/types/api'

export const portalApi = {
  /** 首页聚合：轮播公告、最新 N 条(每类)、热门地区、热门搜索词 */
  getHome(): Promise<HomeData> {
    return http.get('/portal/home')
  },

  /** 列表查询（筛选/排序/分页） */
  getInfos(query: InfoQuery): Promise<PageResult<RecruitmentInfo>> {
    const params: Record<string, unknown> = { ...query }
    Object.keys(params).forEach((k) => {
      const v = params[k]
      if (v === '' || v === null || v === undefined) delete params[k]
    })
    return http.get('/portal/infos', params)
  },

  /** 详情（仅 PUBLISHED 可见，否则 404） */
  getInfoById(id: number | string): Promise<RecruitmentInfo> {
    return http.get(`/portal/infos/${id}`)
  },

  /** 相关推荐（同类型同省） */
  getRelated(id: number | string): Promise<RecruitmentInfo[]> {
    return http.get(`/portal/infos/${id}/related`)
  },

  /** 截止日历：month=YYYY-MM */
  getCalendar(month: string): Promise<CalendarDayGroup[]> {
    return http.get('/portal/calendar', { month })
  },

  /** 热门搜索词 TOP10 */
  getHotKeywords(): Promise<string[]> {
    return http.get('/portal/hot-keywords')
  },

  /** 省市区树（缓存） */
  getRegionTree(): Promise<RegionNode[]> {
    return http.get('/portal/regions/tree')
  },

  /** 字典项（缓存） */
  getDict(typeCode: string): Promise<DictItem[]> {
    return http.get(`/portal/dicts/${typeCode}`)
  },

  /** 提交纠错反馈 */
  submitFeedback(body: { infoId?: number; contact?: string; content: string }): Promise<boolean> {
    return http.post('/portal/feedbacks', body)
  },
}
