/**
 * AI Chat 本地存储层：会话索引 + 会话消息体分离存储
 * - 每个会话独立键存储，切换 / 重命名 / 删除只读写当前会话
 * - 写入失败（配额超限等）时先省略历史图片再重试，仍失败则返回状态由上层提示
 */
import { AI_MODELS, DEFAULT_MODEL_ID } from '@/config/ai.config'
import type { AiChatMessage, AiChatSession } from './chatTypes'

/** 仅持久化用户选择的模型 id 与异步开关；Key 与 Base URL 由开发者配置文件管理 */
export const MODEL_KEY = 'portal_ai_model'
export const ASYNC_KEY = 'portal_ai_async'

/** 会话：索引 / 当前会话 / 各会话消息体 */
export const SESSIONS_KEY = 'portal_ai_sessions'
export const ACTIVE_KEY = 'portal_ai_active'
export const SESSION_PREFIX = 'portal_ai_session_'
/** 旧版单会话存储键：首次启动时自动迁移为一个会话 */
const LEGACY_MESSAGES_KEY = 'portal_ai_messages'
/** 每个会话保留最近消息条数 */
export const MESSAGES_KEEP = 30
/** 本机会话数量上限：超出后淘汰最久未更新且未置顶的会话 */
export const MAX_SESSIONS = 50

export type PersistStatus = 'ok' | 'trimmed' | 'failed'

export function uid(): string {
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

export function sessionKey(id: string): string {
  return `${SESSION_PREFIX}${id}`
}

export function truncate(text: string, max = 24): string {
  const value = text.replace(/\s+/g, ' ').trim()
  return value.length > max ? `${value.slice(0, max)}…` : value
}

/** 过滤损坏 / 中断产生的空消息 */
export function sanitizeMessages(parsed: unknown): AiChatMessage[] {
  if (!Array.isArray(parsed)) return []
  return (parsed as AiChatMessage[]).filter(
    (m) =>
      m &&
      (m.role === 'user' || m.role === 'assistant') &&
      typeof m.id === 'number' &&
      typeof m.content === 'string' &&
      m.content &&
      !m.pending,
  )
}

/** 旧版固定的开场白消息已不再展示，读取历史会话时自动忽略 */
const LEGACY_GREETING_PREFIX = '你好，我是职智通 AI Chat。'

function isLegacyGreeting(message: AiChatMessage): boolean {
  return (
    message.role === 'assistant' &&
    !message.meta &&
    !message.results?.length &&
    message.content.startsWith(LEGACY_GREETING_PREFIX)
  )
}

export function readSessionMessages(id: string): AiChatMessage[] {
  try {
    const raw = localStorage.getItem(sessionKey(id))
    if (!raw) return []
    return sanitizeMessages(JSON.parse(raw)).filter((m) => !isLegacyGreeting(m))
  } catch {
    return []
  }
}

function writeMessages(id: string, list: AiChatMessage[]): boolean {
  try {
    localStorage.setItem(sessionKey(id), JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

/** 写入会话消息；配额不足时省略历史图片（仅保留最后一条）后重试 */
export function persistSessionMessages(id: string, list: AiChatMessage[]): PersistStatus {
  const data = list.slice(-MESSAGES_KEEP)
  if (writeMessages(id, data)) return 'ok'

  let stripped = false
  const slim = data.map((message, index) => {
    if (index === data.length - 1 || !message.images?.length) return message
    stripped = true
    const { images: _images, ...rest } = message
    return rest
  })
  if (!stripped) return 'failed'
  return writeMessages(id, slim) ? 'trimmed' : 'failed'
}

export function readSessions(): AiChatSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as AiChatSession[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (s) => s && typeof s.id === 'string' && typeof s.title === 'string' && typeof s.updatedAt === 'number',
    )
  } catch {
    return []
  }
}

export function persistSessions(list: AiChatSession[]) {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(list))
  } catch {
    /* 存储不可用时仅内存生效 */
  }
}

export function removeSessionStorage(id: string) {
  try {
    localStorage.removeItem(sessionKey(id))
  } catch {
    /* 存储不可用 */
  }
}

/** 旧版单会话数据迁移：保留原对话记录，不丢失历史 */
export function migrateLegacy(): AiChatSession | null {
  try {
    const raw = localStorage.getItem(LEGACY_MESSAGES_KEY)
    if (!raw) return null
    const messages = sanitizeMessages(JSON.parse(raw)).filter((m) => !isLegacyGreeting(m))
    if (!messages.length) return null
    const id = uid()
    const firstUser = messages.find((m) => m.role === 'user')
    const now = Date.now()
    const session: AiChatSession = {
      id,
      title: firstUser ? truncate(firstUser.content) || '历史对话' : '历史对话',
      createdAt: now,
      updatedAt: now,
    }
    writeMessages(id, messages.slice(-MESSAGES_KEEP))
    localStorage.removeItem(LEGACY_MESSAGES_KEY)
    return session
  } catch {
    return null
  }
}

export function loadModelId(): string {
  try {
    const raw = localStorage.getItem(MODEL_KEY)
    if (raw && AI_MODELS.some((m) => m.id === raw)) return raw
  } catch {
    /* 存储不可用时回退默认值 */
  }
  return DEFAULT_MODEL_ID
}

export function saveModelId(id: string) {
  try {
    localStorage.setItem(MODEL_KEY, id)
  } catch {
    /* 存储不可用时仅内存生效 */
  }
}

export function loadAsyncMode(): boolean {
  try {
    return localStorage.getItem(ASYNC_KEY) === '1'
  } catch {
    return false
  }
}

export function saveAsyncMode(value: boolean) {
  try {
    localStorage.setItem(ASYNC_KEY, value ? '1' : '0')
  } catch {
    /* 存储不可用时仅内存生效 */
  }
}

export function readActiveId(): string {
  try {
    return localStorage.getItem(ACTIVE_KEY) || ''
  } catch {
    return ''
  }
}

export function persistActiveId(id: string) {
  try {
    localStorage.setItem(ACTIVE_KEY, id)
  } catch {
    /* 存储不可用 */
  }
}
