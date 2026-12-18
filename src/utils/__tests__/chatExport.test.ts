import { describe, expect, it } from 'vitest'
import { buildChatMarkdown, buildTurnMarkdown, chatFileName } from '../chatExport'
import type { AiChatMessage, AiChatSession } from '@/composables/useAiChat'

const session: AiChatSession = {
  id: 's1',
  title: '北京 教师岗位',
  createdAt: 1700000000000,
  updatedAt: 1700000100000,
}

const messages: AiChatMessage[] = [
  { id: 1, role: 'user', content: '北京有哪些教师岗位？' },
  {
    id: 2,
    role: 'assistant',
    content: '已为你检索到 1 条职位。',
    reasoning: '先分析地区与关键词',
    reasoningMs: 3200,
    meta: { modelName: 'GLM-4.7-Flash', engine: 'remote', thinking: true, mode: 'sync' },
    results: [
      {
        id: 101,
        title: '示例：北京某中学教师招聘公告',
        infoType: 'institution',
        companyName: '示例单位',
        positionName: '教师',
        content: '',
        sourceChannel: 'manual',
        isTop: false,
        viewCount: 0,
        favoriteCount: 0,
        education: '本科',
        registerEnd: '2026-12-31',
      },
    ],
  },
  { id: 3, role: 'user', content: '那硕士呢？' },
]

describe('buildChatMarkdown', () => {
  it('包含会话元信息与全部问答', () => {
    const md = buildChatMarkdown(session, messages)
    expect(md).toContain('# 北京 教师岗位')
    expect(md).toContain('## 用户')
    expect(md).toContain('北京有哪些教师岗位？')
    expect(md).toContain('## 助手 · GLM-4.7-Flash')
    expect(md).toContain('思考过程')
    expect(md).toContain('先分析地区与关键词')
    expect(md).toContain('平台职位（1 条）')
    expect(md).toContain('那硕士呢？')
  })
})

describe('buildTurnMarkdown', () => {
  it('只包含导出范围内的单轮问答', () => {
    const md = buildTurnMarkdown(session, messages.slice(0, 2))
    expect(md).toContain('本轮问答')
    expect(md).toContain('北京有哪些教师岗位？')
    expect(md).not.toContain('那硕士呢？')
  })
})

describe('chatFileName', () => {
  it('过滤非法字符并生成 md 文件名', () => {
    const name = chatFileName('北京/教师:岗位?*')
    expect(name).toMatch(/^北京-教师-岗位---\d{8}-\d{4}\.md$/)
  })

  it('空标题回退默认名', () => {
    expect(chatFileName('   ')).toMatch(/^AI-Chat-\d{8}-\d{4}\.md$/)
  })
})
