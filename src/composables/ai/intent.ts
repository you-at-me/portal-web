/** 自然语言意图解析：从提问中抽取类型 / 地区 / 学历 / 关键词（纯函数，便于单测） */
import { ALL_CITIES, REGION_TREE, findRegion } from '@/data/regions'
import { INFO_TYPES } from '@/utils/infoTypes'
import type { InfoType } from '@/types/api'
import type { AiIntent } from './chatTypes'

const TYPE_ALIASES: Array<[RegExp, InfoType]> = [
  [/公务员|公考|国考|省考|选调/, 'civil_exam'],
  [/国(?:企|央企|有企业)|央企|国有企业/, 'state_owned'],
  [/事业单位|事业编|编制/, 'institution'],
  [/私企|民营|社会招聘|社招/, 'private'],
  [/外企|外商|外资/, 'foreign'],
]

const EDU_ALIASES: Array<[RegExp, string]> = [
  [/博士/, '博士'],
  [/硕士|研究生/, '硕士'],
  [/本科/, '本科'],
  [/大专|专科/, '大专'],
]

const STOP_WORDS = [
  '请帮我找',
  '帮我找',
  '帮我查',
  '我想找',
  '我想看',
  '想找',
  '请问',
  '有没有',
  '有哪些',
  '哪些',
  '什么',
  '推荐',
  '一下',
  '最近',
  '近期',
  '最新',
  '即将',
  '截止',
  '报名',
  '岗位',
  '职位',
  '工作',
  '招聘',
  '信息',
  '公告',
  '相关',
  '适合',
  '可以',
  '能够',
  '以及',
  '学历',
  '要求',
  '以上',
  '需要',
  '看看',
  '查询',
  '搜索',
  '在招',
  '招人',
  '可报',
  '机会',
  '企业',
  '公司',
  '单位',
  '城市',
  '地区',
  '行业',
  '我',
  '你',
  '的',
  '吗',
  '呢',
  '吧',
  '和',
  '或',
]

/** 从自然语言中解析类型 / 地区 / 学历 / 关键词 */
export function parseIntent(text: string): AiIntent {
  const intent: AiIntent = {}
  let rest = text

  for (const [pattern, type] of TYPE_ALIASES) {
    if (pattern.test(rest)) {
      intent.infoType = type
      rest = rest.replace(pattern, ' ')
      break
    }
  }

  for (const [pattern, edu] of EDU_ALIASES) {
    if (pattern.test(rest)) {
      intent.education = edu
      rest = rest.replace(pattern, ' ')
      break
    }
  }

  // 城市优先于省份（北京/上海市这类直辖市也能落到城市）
  const city = ALL_CITIES.filter(
    (c) => rest.includes(c.name) || rest.includes(c.name.replace(/(市|地区|盟|自治州)$/, '')),
  ).sort((a, b) => b.name.length - a.name.length)[0]
  if (city) {
    intent.cityId = city.id
    intent.provinceId = city.provinceId
    rest = rest.replace(city.name, ' ').replace(city.name.replace(/(市|地区|盟|自治州)$/, ''), ' ')
  } else {
    const province = REGION_TREE.filter(
      (p) => rest.includes(p.name) || (p.shortName ? rest.includes(p.shortName) : false),
    )[0]
    if (province) {
      intent.provinceId = province.id
      rest = rest.replace(province.name, ' ')
      if (province.shortName) rest = rest.replace(province.shortName, ' ')
    }
  }

  for (const word of STOP_WORDS) rest = rest.split(word).join(' ')

  const tokens = rest
    .split(/[^\u4e00-\u9fa5a-zA-Z0-9+#]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 3)
  if (tokens.length) {
    intent.keywords = tokens
    intent.keyword = tokens.join(' ')
  }

  return intent
}

/** 把识别条件翻译为可读文案 */
export function describeIntent(intent: AiIntent): string {
  const parts: string[] = []
  if (intent.cityId) parts.push(findRegion(intent.cityId)?.name ?? '')
  else if (intent.provinceId) parts.push(findRegion(intent.provinceId)?.name ?? '')
  if (intent.infoType) parts.push(INFO_TYPES.find((t) => t.value === intent.infoType)?.label ?? '')
  if (intent.education) parts.push(`${intent.education}及以上`)
  if (intent.keyword) parts.push(`关键词「${intent.keyword}」`)
  return parts.filter(Boolean).join(' · ')
}

/** 追问型表达（“本科的呢”“还有别的吗”）：继承上一轮的检索条件 */
export const FOLLOW_UP_PATTERN = /^(那|还有|再|换成|其他|别的|本科|硕士|大专|博士|应届|党员|呢|这个|这些|这类)/

export function mergeIntent(base: AiIntent, next: AiIntent): AiIntent {
  return {
    infoType: next.infoType ?? base.infoType,
    provinceId: next.provinceId ?? base.provinceId,
    cityId: next.cityId ?? base.cityId,
    education: next.education ?? base.education,
    keyword: next.keyword ?? base.keyword,
    keywords: next.keywords?.length ? next.keywords : base.keywords,
  }
}

/** 是否与平台职位相关：以明确的找岗表达为准，避免把知识类问题误判为职位检索 */
const JOB_PATTERN =
  /岗位|职位|招聘|在招|招人|求职|找工作|报名|截止|社招|校招|有哪些.{0,16}(单位|岗位|职位|工作)|(事业单位|国央企|央企|国企).{0,8}(招聘|岗位|职位)/

export function looksLikeJobQuery(query: string): boolean {
  return JOB_PATTERN.test(query)
}
