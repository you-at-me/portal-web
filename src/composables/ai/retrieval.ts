/** 平台职位检索（RAG 检索层）+ 本地引擎回答 / 云端提示词拼装 */
import { portalApi } from '@/api/portal'
import { findRegion } from '@/data/regions'
import { INFO_TYPES } from '@/utils/infoTypes'
import { formatDate, formatSalary } from '@/utils/format'
import type { RecruitmentInfo } from '@/types/api'
import type { AiIntent } from './chatTypes'
import { describeIntent } from './intent'

const RESULT_SIZE = 8
const SCAN_SIZE = 30

export interface RetrievalResult {
  list: RecruitmentInfo[]
  total: number
  /** 命中放宽策略时的说明，直接透出给用户，避免“结果不准”却无感知 */
  relaxed?: string
}

/** 常见岗位近义词：仅在首轮检索无结果时用于扩展，避免无谓请求 */
const KEYWORD_ALIASES: Record<string, string[]> = {
  教师: ['老师', '教学', '讲师'],
  计算机: ['软件', '开发', '信息'],
  工程师: ['技术', '研发'],
  财务: ['会计', '出纳'],
  会计: ['财务'],
  行政: ['文员', '综合管理'],
  医生: ['医师', '医疗', '临床'],
  护士: ['护理'],
  销售: ['业务', '客户经理'],
}

/** 关键词命中位置加权：标题 > 岗位 > 单位 > 正文 */
function scoreInfo(info: RecruitmentInfo, tokens: string[]): number {
  if (!tokens.length) return info.isTop ? 1 : 0
  const title = info.title.toLowerCase()
  const position = (info.positionName ?? '').toLowerCase()
  const company = info.companyName.toLowerCase()
  let score = 0
  for (const token of tokens) {
    const kw = token.toLowerCase()
    if (title.includes(kw)) score += 6
    else if (position.includes(kw)) score += 4
    else if (company.includes(kw)) score += 3
    else score += 1
  }
  return score + (info.isTop ? 0.5 : 0)
}

/** 报名是否已截止（按本地日期比较 YYYY-MM-DD） */
function isExpired(info: RecruitmentInfo): boolean {
  if (!info.registerEnd) return false
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return info.registerEnd < today
}

/** 多路关键词结果合并去重 + 相关度排序；在招优先于已截止 */
function rankInfos(pages: Array<{ list: RecruitmentInfo[]; total: number }>, tokens: string[]): RetrievalResult {
  const seen = new Set<number>()
  const merged: RecruitmentInfo[] = []
  for (const page of pages) {
    for (const info of page.list) {
      if (seen.has(info.id)) continue
      seen.add(info.id)
      merged.push(info)
    }
  }
  merged.sort(
    (a, b) =>
      Number(isExpired(a)) - Number(isExpired(b)) ||
      scoreInfo(b, tokens) - scoreInfo(a, tokens) ||
      (b.publishTime ?? '').localeCompare(a.publishTime ?? ''),
  )
  const allExpired = merged.length > 0 && merged.every(isExpired)
  return {
    list: merged.slice(0, RESULT_SIZE),
    total: Math.max(...pages.map((p) => p.total), merged.length),
    ...(allExpired ? { relaxed: '匹配职位报名均已截止，建议关注最新公告' } : {}),
  }
}

/** 单次检索（统一收敛，便于后续替换为搜索服务） */
function fetchPage(intent: AiIntent, keyword: string | undefined, pageSize = SCAN_SIZE) {
  return portalApi.getInfos({
    infoType: intent.infoType,
    provinceId: intent.provinceId,
    cityId: intent.cityId,
    education: intent.education,
    keyword,
    pageNo: 1,
    pageSize,
    sort: 'newest',
  })
}

/**
 * 精准优先的检索策略：
 * 1) 完整条件 + 多关键词并行检索，按命中位置加权排序
 * 2) 失败时按近义词扩展
 * 3) 再放宽学历、关键词（保留地区/类型）
 * 4) 明确条件仍无结果时返回空，不再兜底全国最新（避免答案跑偏）
 */
export async function retrieveInfos(intent: AiIntent): Promise<RetrievalResult> {
  const tokens = (intent.keywords?.length ? intent.keywords : intent.keyword ? [intent.keyword] : []).slice(0, 3)

  const pages = tokens.length
    ? await Promise.all(tokens.map((token) => fetchPage(intent, token)))
    : [await fetchPage(intent, undefined)]
  if (pages.some((page) => page.list.length)) {
    return rankInfos(pages, tokens)
  }

  // 近义词扩展（取第一个关键词的候选，最多 3 个）
  const aliases = (KEYWORD_ALIASES[tokens[0] ?? ''] ?? []).filter((alias) => !tokens.includes(alias)).slice(0, 3)
  if (aliases.length) {
    const aliasPages = await Promise.all(aliases.map((alias) => fetchPage(intent, alias)))
    if (aliasPages.some((page) => page.list.length)) {
      return { ...rankInfos(aliasPages, aliases), relaxed: '未找到关键词完全匹配，已按近义词扩展检索' }
    }
  }

  // 放宽学历，保留地区 / 类型 / 关键词
  if (intent.education) {
    const relaxedIntent: AiIntent = { ...intent, education: undefined }
    const relaxedPages = tokens.length
      ? await Promise.all(tokens.map((token) => fetchPage(relaxedIntent, token)))
      : [await fetchPage(relaxedIntent, undefined)]
    if (relaxedPages.some((page) => page.list.length)) {
      return { ...rankInfos(relaxedPages, tokens), relaxed: '已放宽学历要求' }
    }
  }

  // 有明确关键词但无匹配时直接返回空：不再用地区 / 类型兜底，避免展示与问题无关的职位
  return { list: [], total: 0 }
}

/** 本地引擎回答（仅检索平台职位） */
export function localAnswer(intent: AiIntent, list: RecruitmentInfo[], total: number, relaxed?: string): string {
  const scope = describeIntent(intent)
  if (!list.length) {
    return [
      `暂未在平台检索到${scope ? `「${scope}」相关的` : ''}已发布职位。`,
      '可以试试：',
      '- 放宽地区或学历条件，例如只保留“事业单位”或“国央企”',
      '- 换用更通用的关键词，如“计算机”“财务”“教师”',
      '- 查看“全部职位”或“截止日历”，了解近期在招与即将截止的信息',
    ].join('\n')
  }
  const lines = [
    `已为你检索到 **${total}** 条${scope ? `「${scope}」相关的` : ''}职位，以下为最匹配的 ${list.length} 条：`,
  ]
  for (const info of list.slice(0, 4)) {
    const region = findRegion(info.cityId ?? info.provinceId)?.name ?? '不限地区'
    lines.push(
      `- 《${info.title}》：${info.companyName}${info.positionName ? ` · ${info.positionName}` : ''}，${region}，截止 ${formatDate(info.registerEnd) || '长期有效'}，薪资 ${formatSalary(info.salaryMin, info.salaryMax)}`,
    )
  }
  if (total > list.length) lines.push(`还有 ${total - list.length} 条结果，可在下方结果卡片继续浏览。`)
  if (relaxed) lines.push(`检索说明：${relaxed}。`)
  lines.push('提示：点击结果卡片中的星标可收藏，点击标题查看公告详情；报名前请以官方原文为准。')
  return lines.join('\n')
}

/** 云端模型系统提示词 */
export const SYSTEM_PROMPT = `你是「职智通」招聘信息聚合平台的 AI 助手，既能进行通用知识问答，也熟悉招聘求职领域。
规则：
1. 使用简洁、结构化的中文回答，可用 Markdown 的标题、列表、加粗与代码块；
2. 如果用户问题与职位相关且提供了【平台职位参考】，优先采用其中的真实数据，严禁编造单位、岗位、薪资、截止时间；
3. 如果【平台职位参考】为空或不相关，明确说明平台暂无匹配职位，并给出放宽地区 / 学历 / 关键词的具体建议；
4. 与求职无关的通用问题，直接按知识问答方式回答，不要强行联系平台职位，也不要编造数据；
5. 不要输出表格，不要提及“检索结果 JSON”这类实现细节。`

export function buildJobContext(intent: AiIntent, list: RecruitmentInfo[], total: number, relaxed?: string): string {
  const jobs = list.map((info, index) => ({
    rank: index + 1,
    title: info.title,
    company: info.companyName,
    position: info.positionName ?? '',
    type: INFO_TYPES.find((t) => t.value === info.infoType)?.label ?? info.infoType,
    region: findRegion(info.cityId ?? info.provinceId)?.name ?? '不限',
    education: info.education ? `${info.education}及以上` : '不限',
    salary: formatSalary(info.salaryMin, info.salaryMax),
    headcount: info.headcount ?? undefined,
    registerEnd: formatDate(info.registerEnd) || '未注明',
    publishTime: formatDate(info.publishTime) || '未注明',
  }))
  return [
    `【识别条件】${describeIntent(intent) || '无（按最新发布）'}`,
    ...(relaxed ? [`【检索说明】${relaxed}`] : []),
    `【平台职位参考】共 ${total} 条，展示前 ${jobs.length} 条：`,
    JSON.stringify(jobs, null, 2),
  ].join('\n')
}
