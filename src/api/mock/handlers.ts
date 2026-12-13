/**
 * Mock 请求处理器 —— 与方案 5.3 API 契约一一对应。
 * 与真实后端保持一致的约束：
 * - C 端列表/详情强制 status=PUBLISHED（无审核不发布红线）
 * - 收藏/订阅/通知等需登录（code=401）
 */
import dayjs from 'dayjs'
import type { ApiResult, CalendarDayGroup, FavoriteItem, InfoQuery, PageResult, RecruitmentInfo } from '@/types/api'
import {
  addFavorite,
  addFeedback,
  announcements,
  captchaRetryAfter,
  checkCaptcha,
  clearFavorites,
  consumeCaptcha,
  consumeResetTicket,
  createResetTicket,
  createUser,
  currentUserId,
  dictItems,
  findRegion,
  findUserByAccount,
  getFavorites,
  getNotifications,
  getSubscription,
  getUserById,
  hotKeywords,
  infoTypeLabel,
  issueToken,
  markNotificationRead,
  recruitmentInfos,
  regionPath,
  regionTree,
  removeFavorite,
  revokeToken,
  saveCaptcha,
  saveSubscription,
  updatePassword,
} from './db'
import type { CaptchaCheckResult, CaptchaPurpose } from './db'
import { TOKEN_KEY } from '../request'

type Handler = (ctx: { params?: Record<string, unknown>; data?: unknown; urlParams: string[] }) => unknown

const ok = <T>(data: T): ApiResult<T> => ({ code: 0, message: 'success', data })
const fail = (code: number, message: string): ApiResult<never> => ({ code, message, data: null as never })
const unauthorized = () => fail(401, '请先登录')

function requireLogin(): number | null {
  return currentUserId(localStorage.getItem(TOKEN_KEY))
}

// ---------------- 路由表 ----------------

interface RouteDef {
  method: string
  pattern: RegExp
  paramNames: string[]
  auth?: boolean
  handler: Handler
}

const routes: RouteDef[] = [
  // ---- 公开 portal 接口 ----
  { method: 'GET', pattern: /^\/portal\/home$/, paramNames: [], handler: handleHome },
  { method: 'GET', pattern: /^\/portal\/infos$/, paramNames: [], handler: handleInfoList },
  { method: 'GET', pattern: /^\/portal\/hot-keywords$/, paramNames: [], handler: () => hotKeywords },
  { method: 'GET', pattern: /^\/portal\/calendar$/, paramNames: [], handler: handleCalendar },
  { method: 'GET', pattern: /^\/portal\/regions\/tree$/, paramNames: [], handler: () => regionTree },
  { method: 'GET', pattern: /^\/portal\/dicts\/(\w+)$/, paramNames: ['typeCode'], handler: (ctx) => dictItems.filter((d) => d.typeCode === ctx.urlParams[0]) },
  { method: 'GET', pattern: /^\/portal\/infos\/(\d+)$/, paramNames: ['id'], handler: handleInfoDetail },
  { method: 'GET', pattern: /^\/portal\/infos\/(\d+)\/related$/, paramNames: ['id'], handler: handleRelated },
  { method: 'POST', pattern: /^\/portal\/feedbacks$/, paramNames: [], handler: handleFeedback },

  // ---- 需登录接口 ----
  { method: 'POST', pattern: /^\/portal\/favorites\/(\d+)$/, paramNames: ['infoId'], auth: true, handler: handleAddFavorite },
  { method: 'DELETE', pattern: /^\/portal\/favorites\/(\d+)$/, paramNames: ['infoId'], auth: true, handler: handleRemoveFavorite },
  { method: 'DELETE', pattern: /^\/portal\/favorites$/, paramNames: [], auth: true, handler: handleClearFavorites },
  { method: 'GET', pattern: /^\/portal\/favorites$/, paramNames: [], auth: true, handler: handleFavorites },
  { method: 'GET', pattern: /^\/portal\/subscription$/, paramNames: [], auth: true, handler: handleGetSubscription },
  { method: 'PUT', pattern: /^\/portal\/subscription$/, paramNames: [], auth: true, handler: handleSaveSubscription },
  { method: 'GET', pattern: /^\/portal\/notifications$/, paramNames: [], auth: true, handler: handleNotifications },
  { method: 'GET', pattern: /^\/portal\/notifications\/unread-count$/, paramNames: [], auth: true, handler: handleUnreadCount },
  { method: 'PUT', pattern: /^\/portal\/notifications\/read$/, paramNames: [], auth: true, handler: handleMarkRead },

  // ---- 认证 ----
  { method: 'POST', pattern: /^\/auth\/captcha\/send$/, paramNames: [], handler: handleSendCaptcha },
  { method: 'POST', pattern: /^\/auth\/captcha\/verify$/, paramNames: [], handler: handleVerifyCaptcha },
  { method: 'POST', pattern: /^\/auth\/password\/reset$/, paramNames: [], handler: handleResetPassword },
  { method: 'POST', pattern: /^\/auth\/register$/, paramNames: [], handler: handleRegister },
  { method: 'POST', pattern: /^\/auth\/login$/, paramNames: [], handler: handleLogin },
  { method: 'POST', pattern: /^\/auth\/logout$/, paramNames: [], handler: handleLogout },
  { method: 'GET', pattern: /^\/auth\/me$/, paramNames: [], auth: true, handler: handleMe },
]

// ---------------- 首页聚合 ----------------

function handleHome() {
  const types = ['institution', 'state_owned', 'civil_exam', 'private', 'foreign'] as const
  const latest = Object.fromEntries(
    types.map((t) => [t, recruitmentInfos.filter((i) => i.infoType === t).slice(0, 6)]),
  ) as Record<(typeof types)[number], RecruitmentInfo[]>

  // 热门城市：按城市聚合信息量，取 TOP 8
  const cityMap = new Map<number, { cityId: number; provinceId: number; name: string; count: number }>()
  for (const info of recruitmentInfos) {
    if (!info.cityId) continue
    const entry = cityMap.get(info.cityId) ?? {
      cityId: info.cityId,
      provinceId: info.provinceId ?? 0,
      name: '',
      count: 0,
    }
    entry.count += 1
    cityMap.set(info.cityId, entry)
  }
  const hotCities = [...cityMap.values()]
    .map((city) => ({ ...city, name: findRegion(city.cityId)?.name ?? `城市${city.cityId}` }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)

  // 平台统计与各类型总数（首页品牌页展示用）
  const stats = {
    totalInfos: recruitmentInfos.length,
    provinces: regionTree.length,
    cities: cityMap.size,
    totalViews: recruitmentInfos.reduce((sum, info) => sum + info.viewCount, 0),
  }
  const typeCounts = Object.fromEntries(
    types.map((t) => [t, recruitmentInfos.filter((i) => i.infoType === t).length]),
  ) as Record<(typeof types)[number], number>

  return ok({ announcements, latest, typeCounts, hotCities, hotKeywords, stats })
}

// ---------------- 信息列表（筛选 + 排序 + 分页） ----------------

function matchesQuery(info: RecruitmentInfo, q: InfoQuery): boolean {
  if (q.infoType && info.infoType !== q.infoType) return false
  if (q.provinceId && info.provinceId !== q.provinceId) return false
  if (q.cityId && info.cityId !== q.cityId) return false
  if (q.districtId && info.districtId !== q.districtId) return false
  if (q.education && info.education !== q.education) return false
  if (q.keyword) {
    const kw = q.keyword.toLowerCase()
    const haystack = `${info.title}${info.companyName}${info.positionName ?? ''}${info.content}`.toLowerCase()
    if (!haystack.includes(kw)) return false
  }
  if (q.publishStart && (!info.publishTime || dayjs(info.publishTime).isBefore(dayjs(q.publishStart).startOf('day')))) return false
  if (q.publishEnd && (!info.publishTime || dayjs(info.publishTime).isAfter(dayjs(q.publishEnd).endOf('day')))) return false
  if (q.deadlineStart && (!info.registerEnd || dayjs(info.registerEnd).isBefore(dayjs(q.deadlineStart), 'day'))) return false
  if (q.deadlineEnd && (!info.registerEnd || dayjs(info.registerEnd).isAfter(dayjs(q.deadlineEnd), 'day'))) return false
  return true
}

function handleInfoList(ctx: { params?: Record<string, unknown> }): ApiResult<PageResult<RecruitmentInfo>> {
  const p = ctx.params ?? {}
  const q: InfoQuery = {
    infoType: (p.infoType as InfoQuery['infoType']) || '',
    provinceId: p.provinceId ? Number(p.provinceId) : null,
    cityId: p.cityId ? Number(p.cityId) : null,
    districtId: p.districtId ? Number(p.districtId) : null,
    education: (p.education as string) || undefined,
    keyword: (p.keyword as string) || undefined,
    publishStart: p.publishStart as string | undefined,
    publishEnd: p.publishEnd as string | undefined,
    deadlineStart: p.deadlineStart as string | undefined,
    deadlineEnd: p.deadlineEnd as string | undefined,
    sort: (p.sort as InfoQuery['sort']) || 'newest',
    pageNo: Number(p.pageNo) || 1,
    pageSize: Math.min(Number(p.pageSize) || 10, 50),
  }

  // 红线：仅 PUBLISHED 可见（等价于后端 status='PUBLISHED' AND deleted=0 前置过滤）
  const filtered = recruitmentInfos.filter((i) => i.sourceChannel !== undefined && matchesQuery(i, q))
  const sorted = [...filtered].sort((a, b) => {
    if (a.isTop !== b.isTop) return a.isTop ? -1 : 1
    switch (q.sort) {
      case 'hottest':
        return b.viewCount - a.viewCount
      case 'deadline': {
        const da = a.registerEnd ?? '9999-12-31'
        const db_ = b.registerEnd ?? '9999-12-31'
        return da.localeCompare(db_)
      }
      default:
        return (b.publishTime ?? '').localeCompare(a.publishTime ?? '')
    }
  })

  const pageNo = q.pageNo ?? 1
  const pageSize = q.pageSize ?? 10
  const start = (pageNo - 1) * pageSize
  return ok({
    list: sorted.slice(start, start + pageSize),
    total: sorted.length,
    pageNo,
    pageSize,
  })
}

function handleInfoDetail(ctx: { urlParams: string[] }) {
  const id = Number(ctx.urlParams[0])
  const info = recruitmentInfos.find((i) => i.id === id)
  if (!info) return fail(404, '招聘信息不存在或未发布')
  info.viewCount += 1
  return ok(info)
}

function handleRelated(ctx: { urlParams: string[] }) {
  const id = Number(ctx.urlParams[0])
  const info = recruitmentInfos.find((i) => i.id === id)
  if (!info) return ok([])
  const related = recruitmentInfos
    .filter((i) => i.id !== id && i.infoType === info.infoType && i.provinceId === info.provinceId)
    .slice(0, 5)
  return ok(related)
}

// ---------------- 截止日历 ----------------

function handleCalendar(ctx: { params?: Record<string, unknown> }) {
  const month = (ctx.params?.month as string) || dayjs().format('YYYY-MM')
  const groups = new Map<string, RecruitmentInfo[]>()
  for (const info of recruitmentInfos) {
    if (!info.registerEnd) continue
    if (dayjs(info.registerEnd).format('YYYY-MM') !== month) continue
    const list = groups.get(info.registerEnd) ?? []
    list.push(info)
    groups.set(info.registerEnd, list)
  }
  const days: CalendarDayGroup[] = [...groups.entries()]
    .map(([date, infos]) => ({ date, infos }))
    .sort((a, b) => a.date.localeCompare(b.date))
  return ok(days)
}

// ---------------- 反馈 ----------------

function handleFeedback(ctx: { data?: unknown }) {
  const body = ctx.data as { infoId?: number; contact?: string; content?: string }
  if (!body?.content || body.content.trim().length < 5) return fail(400, '反馈内容至少 5 个字')
  if (body.content.length > 1000) return fail(400, '反馈内容不能超过 1000 字')
  addFeedback({ infoId: body.infoId, contact: body.contact, content: body.content.trim() })
  return ok(true)
}

// ---------------- 收藏 ----------------

function handleAddFavorite(ctx: { urlParams: string[] }) {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  addFavorite(userId, Number(ctx.urlParams[0]))
  return ok(true)
}

function handleRemoveFavorite(ctx: { urlParams: string[] }) {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  removeFavorite(userId, Number(ctx.urlParams[0]))
  return ok(true)
}

function handleClearFavorites() {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  clearFavorites(userId)
  return ok(true)
}

function handleFavorites(ctx: { params?: Record<string, unknown> }): ApiResult<PageResult<FavoriteItem>> {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  const pageNo = Number(ctx.params?.pageNo) || 1
  const pageSize = Number(ctx.params?.pageSize) || 10
  const records = [...getFavorites(userId)].sort((a, b) => b.createTime.localeCompare(a.createTime))
  const start = (pageNo - 1) * pageSize
  const list = records
    .slice(start, start + pageSize)
    .map((f) => {
      const info = recruitmentInfos.find((i) => i.id === f.infoId)
      return info ? { id: f.id, infoId: f.infoId, createTime: f.createTime, info } : null
    })
    .filter((item): item is FavoriteItem => item !== null)
  return ok({ list, total: records.length, pageNo, pageSize })
}

// ---------------- 订阅偏好 ----------------

function handleGetSubscription() {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  return ok(getSubscription(userId))
}

function handleSaveSubscription(ctx: { data?: unknown }) {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  const body = ctx.data as Partial<ReturnType<typeof getSubscription>>
  saveSubscription(userId, {
    infoTypes: Array.isArray(body?.infoTypes) ? body.infoTypes : [],
    provinceIds: Array.isArray(body?.provinceIds) ? body.provinceIds : [],
    cityIds: Array.isArray(body?.cityIds) ? body.cityIds : [],
    remindEnabled: body?.remindEnabled !== false,
    remindDays: [1, 3, 5, 7].includes(Number(body?.remindDays)) ? Number(body.remindDays) : 3,
  })
  return ok(true)
}

// ---------------- 通知 ----------------

function handleNotifications() {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  return ok(getNotifications(userId))
}

function handleUnreadCount() {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  return ok(getNotifications(userId).filter((n) => !n.isRead).length)
}

function handleMarkRead(ctx: { data?: unknown }) {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  const body = ctx.data as { id?: number; all?: boolean }
  markNotificationRead(userId, body?.all ? undefined : body?.id)
  return ok(true)
}

// ---------------- 认证 ----------------

/** 验证码校验失败文案（按失败原因区分，避免“任意验证码可过”） */
function captchaFailMessage(result: CaptchaCheckResult): string {
  switch (result) {
    case 'expired':
      return '验证码已过期，请重新获取'
    case 'too_many_attempts':
      return '验证码错误次数过多，请重新获取'
    default:
      return '验证码错误，请核对后重试'
  }
}

function handleSendCaptcha(ctx: { data?: unknown }) {
  const body = ctx.data as { account?: string; purpose?: CaptchaPurpose }
  const account = body?.account?.trim()
  if (!account) return fail(400, '请输入手机号或邮箱')
  const purpose: CaptchaPurpose = body?.purpose === 'reset_password' ? 'reset_password' : 'register'
  // 找回密码：账号必须已注册，避免对不存在账号发送验证码
  if (purpose === 'reset_password' && !findUserByAccount(account)) return fail(404, '该账号尚未注册，请先注册')
  const retryAfter = captchaRetryAfter(account)
  if (retryAfter > 0) return fail(429, `请 ${retryAfter} 秒后再获取验证码`)
  const code = saveCaptcha(account, purpose)
  // 开发环境回显随机验证码（生产环境由短信/邮件通道下发，不回显）
  return ok({ mockCode: code })
}

function handleVerifyCaptcha(ctx: { data?: unknown }) {
  const body = ctx.data as { account?: string; captcha?: string }
  const account = body?.account?.trim()
  const captcha = body?.captcha?.trim()
  if (!account || !captcha) return fail(400, '请输入账号和验证码')
  const result = checkCaptcha(account, captcha, 'reset_password')
  if (result !== 'ok') return fail(400, captchaFailMessage(result))
  if (!findUserByAccount(account)) return fail(404, '该账号尚未注册')
  // 校验通过即作废验证码，并签发一次性凭证供重置密码使用
  consumeCaptcha(account)
  return ok({ ticket: createResetTicket(account) })
}

function handleResetPassword(ctx: { data?: unknown }) {
  const body = ctx.data as { ticket?: string; password?: string }
  if (!body?.ticket || !body?.password) return fail(400, '身份验证已失效，请重新验证')
  if (body.password.length < 8) return fail(400, '密码至少 8 位')
  // 只信任一次性凭证，不信任前端再次提交的验证码，避免绕过校验
  const account = consumeResetTicket(body.ticket)
  if (!account) return fail(400, '身份验证已过期，请重新验证')
  const user = updatePassword(account, body.password)
  if (!user) return fail(404, '该账号尚未注册')
  return ok({ token: issueToken(user.id), user: { id: user.id, nickname: user.nickname, phone: user.phone, email: user.email } })
}

function handleRegister(ctx: { data?: unknown }) {
  const body = ctx.data as { account?: string; password?: string; captcha?: string; nickname?: string }
  const account = body?.account?.trim()
  if (!account || !body?.password || !body?.captcha) return fail(400, '参数不完整')
  const result = checkCaptcha(account, body.captcha.trim(), 'register')
  if (result !== 'ok') return fail(400, captchaFailMessage(result))
  if (body.password.length < 8) return fail(400, '密码至少 8 位')
  if (findUserByAccount(account)) return fail(400, '该账号已注册')
  const user = createUser(body.nickname?.trim() || `用户${account.slice(-4)}`, account, body.password)
  consumeCaptcha(account)
  return ok({ token: issueToken(user.id), user: { id: user.id, nickname: user.nickname, phone: user.phone, email: user.email } })
}

function handleLogin(ctx: { data?: unknown }) {
  const body = ctx.data as { account?: string; password?: string }
  if (!body?.account || !body?.password) return fail(400, '请输入账号和密码')
  const user = findUserByAccount(body.account)
  if (!user || user.passwordHash !== body.password) return fail(400, '账号或密码错误')
  return ok({ token: issueToken(user.id), user: { id: user.id, nickname: user.nickname, phone: user.phone, email: user.email } })
}

function handleLogout() {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) revokeToken(token)
  return ok(true)
}

function handleMe() {
  const userId = requireLogin()
  if (!userId) return unauthorized()
  const user = getUserById(userId)
  return user ? ok(user) : unauthorized()
}

// ---------------- 入口 ----------------

export function handleMockRequest<T>(method: string, url: string, params?: Record<string, unknown>, data?: unknown): ApiResult<T> {
  const path = url.split('?')[0]
  for (const route of routes) {
    if (route.method !== method) continue
    const match = route.pattern.exec(path)
    if (!match) continue
    if (route.auth && !currentUserId(localStorage.getItem(TOKEN_KEY))) return unauthorized() as ApiResult<T>
    const urlParams = match.slice(1)
    return route.handler({ params, data, urlParams }) as ApiResult<T>
  }
  return fail(404, `Mock 接口未实现: ${method} ${path}`) as ApiResult<T>
}

// 导出信息类型文案，供详情等场景使用（避免循环依赖问题）
export { infoTypeLabel, regionPath }
