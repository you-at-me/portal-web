/**
 * API 类型契约 —— 与《招聘聚合平台技术架构方案》第 4/5 节表结构与接口定义保持一致。
 */

/** 统一响应 Result<T> */
export interface ApiResult<T> {
  code: number
  message: string
  data: T
}

/** 分页统一结构 */
export interface PageResult<T> {
  list: T[]
  total: number
  pageNo: number
  pageSize: number
}

/** 信息类型编码 */
export type InfoType = 'institution' | 'state_owned' | 'civil_exam' | 'private' | 'foreign'

/** 信息来源渠道 */
export type SourceChannel = 'manual' | 'crawler' | 'import'

/** 招聘信息（C 端仅可见 PUBLISHED） */
export interface RecruitmentInfo {
  id: number
  title: string
  infoType: InfoType
  companyName: string
  companyNature?: string
  industry?: string
  provinceId?: number
  cityId?: number
  districtId?: number
  workAddress?: string
  positionName?: string
  headcount?: number
  salaryMin?: number
  salaryMax?: number
  education?: string
  /** 公告全文（富文本 HTML，后端已做白名单过滤） */
  content: string
  registerStart?: string
  registerEnd?: string
  examTime?: string
  applyUrl?: string
  sourceUrl?: string
  sourceChannel: SourceChannel
  isTop: boolean
  viewCount: number
  favoriteCount: number
  publishTime?: string
}

/** 列表查询参数（GET /portal/infos） */
export interface InfoQuery {
  infoType?: InfoType | ''
  provinceId?: number | null
  cityId?: number | null
  districtId?: number | null
  publishStart?: string
  publishEnd?: string
  deadlineStart?: string
  deadlineEnd?: string
  education?: string
  keyword?: string
  sort?: 'newest' | 'hottest' | 'deadline'
  pageNo?: number
  pageSize?: number
}

/** 地区树节点（省→市→区县） */
export interface RegionNode {
  id: number
  parentId: number
  level: 1 | 2 | 3
  name: string
  shortName?: string
  children?: RegionNode[]
}

/** 字典项 */
export interface DictItem {
  id: number
  typeCode: string
  itemValue: string
  itemLabel: string
  sortNo: number
}

/** 轮播公告 */
export interface Announcement {
  id: number
  title: string
  summary: string
  linkUrl: string
}

/** 平台统计数据（首页展示用） */
export interface PlatformStats {
  /** 信息总量 */
  totalInfos: number
  /** 覆盖省份数 */
  provinces: number
  /** 覆盖城市数 */
  cities: number
  /** 累计浏览量 */
  totalViews: number
}

/** 首页聚合（GET /portal/home） */
export interface HomeData {
  announcements: Announcement[]
  /** 最新 N 条（按类型） */
  latest: Record<InfoType, RecruitmentInfo[]>
  /** 各类型信息总数 */
  typeCounts: Record<InfoType, number>
  /** 热门城市（按信息量排序） */
  hotCities: HotCity[]
  hotKeywords: string[]
  /** 平台统计 */
  stats: PlatformStats
}

export interface HotCity {
  cityId: number
  provinceId: number
  name: string
  count: number
}

/** 截止日历（GET /portal/calendar?month=YYYY-MM） */
export interface CalendarDayGroup {
  date: string
  infos: RecruitmentInfo[]
}

/** C 端用户 */
export interface User {
  id: number
  nickname: string
  phone?: string
  email?: string
  avatar?: string
}

/** 站内通知 */
export interface Notification {
  id: number
  title: string
  content?: string
  type: 'SYSTEM' | 'DEADLINE_REMIND' | 'RESULT'
  refId?: number
  isRead: boolean
  createTime: string
}

/** 订阅偏好 */
export interface Subscription {
  infoTypes: string[]
  provinceIds: number[]
  cityIds: number[]
  remindEnabled: boolean
  remindDays: number
}

export interface FavoriteItem {
  id: number
  infoId: number
  createTime: string
  info: RecruitmentInfo
}
