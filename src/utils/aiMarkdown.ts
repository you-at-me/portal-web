/** AI 回答的轻量 Markdown 渲染（先转义再转换，避免 XSS）；支持按块拆分以优化流式渲染 */

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function inline(value: string): string {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}

/** 将 Markdown 文本转换为 HTML 片段 */
export function renderAnswer(text: string): string {
  const html: string[] = []
  let listType: 'ul' | 'ol' | null = null
  let inCode = false
  const codeLines: string[] = []

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`)
      listType = null
    }
  }

  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    if (line.trim().startsWith('```')) {
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
        codeLines.length = 0
        inCode = false
      } else {
        closeList()
        inCode = true
      }
      continue
    }
    if (inCode) {
      codeLines.push(raw)
      continue
    }
    if (!line.trim()) {
      closeList()
      continue
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      closeList()
      html.push(`<h4>${inline(heading[2])}</h4>`)
      continue
    }
    const ordered = /^(\d+)[.、]\s+(.*)$/.exec(line.trim())
    if (ordered) {
      if (listType !== 'ol') {
        closeList()
        html.push('<ol>')
        listType = 'ol'
      }
      html.push(`<li>${inline(ordered[2])}</li>`)
      continue
    }
    const unordered = /^[-•*]\s+(.*)$/.exec(line.trim())
    if (unordered) {
      if (listType !== 'ul') {
        closeList()
        html.push('<ul>')
        listType = 'ul'
      }
      html.push(`<li>${inline(unordered[1])}</li>`)
      continue
    }
    closeList()
    html.push(`<p>${inline(line)}</p>`)
  }
  if (inCode && codeLines.length) html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
  closeList()
  return html.join('')
}

/**
 * 按空行把回答拆分为 Markdown 块（跳过代码块内部空行）
 * 流式输出时已完成块字符串不变，配合 v-memo 只重渲染最后一块
 */
export function splitMarkdownBlocks(text: string): string[] {
  if (!text) return []
  const blocks: string[] = []
  let current: string[] = []
  let inCode = false
  for (const line of text.split('\n')) {
    if (line.trim().startsWith('```')) inCode = !inCode
    if (!inCode && !line.trim()) {
      if (current.length) {
        blocks.push(current.join('\n'))
        current = []
      }
      continue
    }
    current.push(line)
  }
  if (current.length) blocks.push(current.join('\n'))
  return blocks
}
