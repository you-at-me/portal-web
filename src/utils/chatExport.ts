/** AI Chat 记录导出：生成结构化 Markdown 并触发浏览器下载 */
import type { AiChatMessage, AiChatSession } from '@/composables/useAiChat'
import { findRegion } from '@/data/regions'
import { formatDate, formatSalary } from '@/utils/format'

const pad = (value: number) => String(value).padStart(2, '0')

function datetime(value: number): string {
  const date = new Date(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 文件名：标题 + 日期时间，去除非法字符 */
export function chatFileName(title: string): string {
  const safe =
    title
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40) || 'AI-Chat'
  const now = new Date()
  return `${safe}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.md`
}

/** 导出整段会话：元信息 + 全部问答 */
export function buildChatMarkdown(session: AiChatSession, messages: AiChatMessage[]): string {
  const lines: string[] = [
    `# ${session.title}`,
    '',
    `> 创建时间：${datetime(session.createdAt)}  `,
    `> 最后更新：${datetime(session.updatedAt)}  `,
    `> 导出时间：${datetime(Date.now())}  `,
    `> 消息数：${messages.length}`,
    '',
    '---',
    '',
  ]
  appendMessages(lines, messages)
  return lines.join('\n')
}

/** 导出单轮问答：仅当前一次用户问题 + 模型回答 */
export function buildTurnMarkdown(session: AiChatSession, messages: AiChatMessage[]): string {
  const lines: string[] = [
    `# ${session.title} · 本轮问答`,
    '',
    `> 导出时间：${datetime(Date.now())}  `,
    `> 消息数：${messages.length}`,
    '',
    '---',
    '',
  ]
  appendMessages(lines, messages)
  return lines.join('\n')
}

function appendMessages(lines: string[], messages: AiChatMessage[]) {
  for (const message of messages) {
    if (message.role === 'user') {
      lines.push('## 用户', '', message.content || '（图片消息）')
      if (message.images?.length) lines.push('', `> 附图：${message.images.length} 张（base64 内容已省略）`)
      lines.push('', '---', '')
      continue
    }

    const meta = message.meta
    lines.push(meta ? `## 助手 · ${meta.modelName}` : '## 助手', '')
    const tags: string[] = []
    if (meta?.thinking) tags.push('深度思考')
    if (meta?.vision) tags.push('视觉理解')
    if (meta?.mode === 'async') tags.push('异步任务')
    if (meta?.total) tags.push(`平台职位 ${meta.total} 条`)
    if (tags.length) lines.push(`> ${tags.join(' · ')}`, '')

    if (message.reasoning) {
      lines.push('<details>', '<summary>思考过程</summary>', '')
      for (const line of message.reasoning.split('\n')) lines.push(`> ${line}`)
      lines.push('', '</details>', '')
    }

    lines.push(message.content || '（无内容）', '')
    if (meta?.notice) lines.push(`> 提示：${meta.notice}`, '')

    if (message.results?.length) {
      lines.push(`### 平台职位（${meta?.total ?? message.results.length} 条）`, '')
      message.results.forEach((info, index) => {
        const region = findRegion(info.cityId ?? info.provinceId)?.name ?? '不限地区'
        lines.push(`${index + 1}. **${info.title}**`)
        lines.push(`   - 单位：${info.companyName}`)
        if (info.positionName) lines.push(`   - 岗位：${info.positionName}`)
        lines.push(`   - 地区：${region}`)
        lines.push(`   - 学历：${info.education ? `${info.education}及以上` : '不限'}`)
        lines.push(`   - 薪资：${formatSalary(info.salaryMin, info.salaryMax)}`)
        lines.push(`   - 报名截止：${formatDate(info.registerEnd) || '未注明'}`)
        lines.push(`   - 详情：/info/${info.id}`)
        lines.push('')
      })
    }

    lines.push('---', '')
  }
}

/** 触发 Markdown 文件下载 */
export function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // 延迟释放，确保下载已开始
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
