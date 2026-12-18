import { afterEach, describe, expect, it } from 'vitest'
import { MESSAGES_KEEP, persistSessionMessages, sanitizeMessages, sessionKey, truncate } from '../storage'
import type { AiChatMessage } from '../chatTypes'

function createStorage(limit = Infinity): Storage {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (value.length > limit) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
  } as unknown as Storage
}

afterEach(() => {
  delete (globalThis as { localStorage?: Storage }).localStorage
})

describe('sanitizeMessages', () => {
  it('过滤空内容、pending 与非法角色', () => {
    const raw = [
      { id: 1, role: 'user', content: '问题' },
      { id: 2, role: 'assistant', content: '', pending: true },
      { id: 3, role: 'assistant', content: '回答', pending: true },
      { id: 4, role: 'system', content: '非法角色' },
      { id: 5, role: 'assistant', content: '正常回答' },
    ]
    const result = sanitizeMessages(raw)
    expect(result.map((m) => m.id)).toEqual([1, 5])
  })

  it('非数组输入返回空数组', () => {
    expect(sanitizeMessages(null)).toEqual([])
    expect(sanitizeMessages('x')).toEqual([])
  })
})

describe('truncate', () => {
  it('压缩空白并截断超长文本', () => {
    expect(truncate('a  b\n c', 10)).toBe('a b c')
    expect(truncate('123456', 3)).toBe('123…')
  })
})

describe('persistSessionMessages', () => {
  const messages: AiChatMessage[] = [
    { id: 1, role: 'user', content: '旧问题', images: ['data:image/jpeg;base64,AAAA'] },
    { id: 2, role: 'assistant', content: '旧回答' },
    { id: 3, role: 'user', content: '新问题', images: ['data:image/jpeg;base64,BBBB'] },
  ]

  it('正常写入返回 ok', () => {
    ;(globalThis as { localStorage?: Storage }).localStorage = createStorage()
    expect(persistSessionMessages('s1', messages)).toBe('ok')
    const raw = localStorage.getItem(sessionKey('s1'))
    expect(raw).toContain('新问题')
  })

  it('仅保留最近 MESSAGES_KEEP 条消息', () => {
    ;(globalThis as { localStorage?: Storage }).localStorage = createStorage()
    const many: AiChatMessage[] = Array.from({ length: MESSAGES_KEEP + 5 }, (_, index) => ({
      id: index + 1,
      role: 'user',
      content: `消息 ${index + 1}`,
    }))
    expect(persistSessionMessages('s2', many)).toBe('ok')
    const stored = JSON.parse(localStorage.getItem(sessionKey('s2')) ?? '[]') as AiChatMessage[]
    expect(stored).toHaveLength(MESSAGES_KEEP)
    expect(stored[0].content).toBe('消息 6')
  })

  it('配额不足时省略历史图片后重试成功', () => {
    ;(globalThis as { localStorage?: Storage }).localStorage = createStorage(180)
    expect(persistSessionMessages('s3', messages)).toBe('trimmed')
    const stored = JSON.parse(localStorage.getItem(sessionKey('s3')) ?? '[]') as AiChatMessage[]
    expect(stored[0].images).toBeUndefined()
    expect(stored[2].images).toHaveLength(1)
  })

  it('配额极小无法写入时返回 failed', () => {
    ;(globalThis as { localStorage?: Storage }).localStorage = createStorage(10)
    expect(persistSessionMessages('s4', messages)).toBe('failed')
  })
})
