import { describe, expect, it } from 'vitest'
import { renderAnswer, splitMarkdownBlocks } from '../aiMarkdown'

describe('renderAnswer', () => {
  it('转义 HTML 防止 XSS', () => {
    const html = renderAnswer('<script>alert(1)</script>')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('渲染标题 / 列表 / 加粗 / 代码块', () => {
    const html = renderAnswer('## 标题\n- **重点**内容\n1. 第一项\n```\nconst a = 1\n```')
    expect(html).toContain('<h4>标题</h4>')
    expect(html).toContain('<strong>重点</strong>')
    expect(html).toContain('<ul><li>')
    expect(html).toContain('<ol><li>第一项</li></ol>')
    expect(html).toContain('<pre><code>const a = 1</code></pre>')
  })
})

describe('splitMarkdownBlocks', () => {
  it('按空行拆分并跳过代码块内部空行', () => {
    const blocks = splitMarkdownBlocks('第一段\n\n```ts\nconst a = 1\n\nconst b = 2\n```\n\n第二段')
    expect(blocks).toEqual(['第一段', '```ts\nconst a = 1\n\nconst b = 2\n```', '第二段'])
  })

  it('空字符串返回空数组', () => {
    expect(splitMarkdownBlocks('')).toEqual([])
  })
})
