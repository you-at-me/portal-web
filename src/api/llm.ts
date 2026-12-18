/**
 * LLM HTTP 客户端：GLM 开放平台 OpenAI 兼容协议
 * - 同步对话补全：POST {baseUrl}/chat/completions
 * - 异步对话补全：POST {baseUrl}/async/chat/completions → 返回任务 id
 * - 查询异步结果：GET  {baseUrl}/async-result/{id} → 轮询直到产出结果
 * Authorization 默认由同源代理注入；直连模式可显式传入 apiKey。
 */

/** 多模态内容片段：视觉模型支持 image_url（可传公网 URL 或 base64 data URL） */
export type LlmContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

export interface LlmChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | LlmContentPart[]
}

export interface LlmRequest {
  baseUrl: string
  /** 直连模式必填；同源代理模式（Key 由代理层注入）可省略 */
  apiKey?: string
  model: string
  messages: LlmChatMessage[]
  /** 深度思考模型（GLM-4.7 等）：请求携带 thinking 开关 */
  thinking?: boolean
  /** 采样温度 (0, 1] */
  temperature?: number
  /** 核采样，与 temperature 二选一调整 */
  topP?: number
  /** 最大输出令牌 */
  maxTokens?: number
  /** 请求唯一标识（6-64 字符，异步接口同样支持） */
  requestId?: string
  /** 终端用户唯一标识（6-128 字符） */
  userId?: string
  /** sync 同步补全（默认）| async 异步任务 + 轮询查询结果 */
  mode?: 'sync' | 'async'
  /** 是否流式（仅同步模式生效）：实时回传思考过程与回答增量 */
  stream?: boolean
  /** 流式增量回调 */
  onDelta?: (delta: LlmDelta) => void
  /** 同步请求超时，默认 45 秒 */
  timeoutMs?: number
  /** 异步任务轮询间隔，默认 1.5 秒 */
  pollIntervalMs?: number
  /** 异步任务整体超时，默认 120 秒 */
  pollTimeoutMs?: number
  /** 异步任务状态回调：PROCESSING / SUCCESS / FAIL */
  onTaskStatus?: (status: string) => void
  signal?: AbortSignal
}

/** 流式增量：reasoning 为思维链，content 为正式回答 */
export interface LlmDelta {
  content?: string
  reasoning?: string
}

export interface LlmResult {
  content: string
  /** 深度思考模型的思维链内容（若返回） */
  reasoning?: string
  /** 异步任务 id（同步调用时为空） */
  taskId?: string
  usage?: unknown
}

interface GlmResponse {
  id?: string
  request_id?: string
  task_status?: string
  model?: string
  choices?: Array<{
    message?: { content?: string; reasoning_content?: string }
    delta?: { content?: string; reasoning_content?: string }
    finish_reason?: string
  }>
  usage?: unknown
  error?: { code?: string | number; message?: string }
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}${path}`
}

function buildHeaders(apiKey?: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    // 代理模式下 Authorization 由代理层注入
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  }
}

/** 提取 GLM 错误信息（业务错误体为 { error: { code, message } }） */
function describeError(status: number, body: string): string {
  try {
    const data = JSON.parse(body) as GlmResponse
    const message = data.error?.message
    if (message) return `模型调用失败（HTTP ${status}）：${message}`
  } catch {
    /* 非 JSON 错误体，走通用文案 */
  }
  return `模型调用失败（HTTP ${status}）${body ? `：${body.slice(0, 160)}` : ''}`
}

function buildBody(request: LlmRequest): Record<string, unknown> {
  const { model, messages, thinking = false, temperature, topP, maxTokens, requestId, userId } = request
  return {
    model,
    messages,
    temperature: temperature ?? (thinking ? 0.6 : 0.7),
    ...(topP !== undefined ? { top_p: topP } : {}),
    max_tokens: maxTokens ?? (thinking ? 2048 : 1200),
    stream: false,
    // 深度思考开关（GLM-4.5 及以上思考模型）
    ...(thinking ? { thinking: { type: 'enabled' } } : {}),
    ...(requestId ? { request_id: requestId } : {}),
    ...(userId ? { user_id: userId } : {}),
  }
}

function extractResult(data: GlmResponse, taskId?: string): LlmResult {
  const choice = data.choices?.[0]
  const content = choice?.message?.content?.trim()
  if (!content) throw new Error('模型未返回有效内容')
  return {
    content,
    reasoning: choice?.message?.reasoning_content?.trim() || undefined,
    taskId,
    usage: data.usage,
  }
}

/** 合并超时与外部取消信号，返回清理函数 */
function withAbort(timeoutMs: number, signal?: AbortSignal) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort)
  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    },
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/** 可被取消的等待 */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/** 同步对话补全 */
async function syncChatCompletion(request: LlmRequest): Promise<LlmResult> {
  const { baseUrl, apiKey, timeoutMs = 45000, signal } = request
  const abort = withAbort(timeoutMs, signal)
  try {
    const response = await fetch(joinUrl(baseUrl, '/chat/completions'), {
      method: 'POST',
      headers: buildHeaders(apiKey),
      body: JSON.stringify(buildBody(request)),
      signal: abort.signal,
    })
    const text = await response.text()
    if (!response.ok) throw new Error(describeError(response.status, text))
    return extractResult(JSON.parse(text) as GlmResponse)
  } catch (error) {
    if (isAbortError(error)) {
      // 外部 signal 触发视为用户主动停止，保留 AbortError 供上层区分
      if (signal?.aborted) throw new DOMException('用户已停止生成', 'AbortError')
      throw new Error('模型响应超时，请重试或切换模型')
    }
    if (error instanceof SyntaxError) throw new Error('模型返回内容解析失败，请稍后重试')
    throw error
  } finally {
    abort.dispose()
  }
}

/** 流式对话补全：解析 SSE，实时回调思考过程与回答增量（深度思考展示） */
async function streamChatCompletion(request: LlmRequest): Promise<LlmResult> {
  const { baseUrl, apiKey, timeoutMs = 90000, signal, onDelta } = request
  const abort = withAbort(timeoutMs, signal)
  try {
    const response = await fetch(joinUrl(baseUrl, '/chat/completions'), {
      method: 'POST',
      headers: { ...buildHeaders(apiKey), Accept: 'text/event-stream' },
      body: JSON.stringify({ ...buildBody(request), stream: true }),
      signal: abort.signal,
    })
    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      throw new Error(describeError(response.status, detail))
    }
    if (!response.body) throw new Error('当前浏览器不支持流式响应')

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let content = ''
    let reasoning = ''

    // SSE 逐行解析：数据形如 "data: {json}"，以 "data: [DONE]" 结束
    const consume = (line: string) => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) return
      const payload = trimmed.slice(5).trim()
      if (!payload || payload === '[DONE]') return
      let data: GlmResponse
      try {
        data = JSON.parse(payload) as GlmResponse
      } catch {
        return
      }
      if (data.error?.message) throw new Error(`模型调用失败：${data.error.message}`)
      const delta = data.choices?.[0]?.delta
      if (delta?.reasoning_content) {
        reasoning += delta.reasoning_content
        onDelta?.({ reasoning: delta.reasoning_content })
      }
      if (delta?.content) {
        content += delta.content
        onDelta?.({ content: delta.content })
      }
    }

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let index = buffer.indexOf('\n')
      while (index >= 0) {
        consume(buffer.slice(0, index))
        buffer = buffer.slice(index + 1)
        index = buffer.indexOf('\n')
      }
    }
    if (buffer) consume(buffer)

    const finalContent = content.trim()
    if (!finalContent) throw new Error('模型未返回有效内容')
    return { content: finalContent, reasoning: reasoning.trim() || undefined }
  } catch (error) {
    if (isAbortError(error)) {
      if (signal?.aborted) throw new DOMException('用户已停止生成', 'AbortError')
      throw new Error('模型响应超时，请重试或切换模型')
    }
    throw error
  } finally {
    abort.dispose()
  }
}

/** 异步对话补全：创建任务后轮询异步结果接口，直到返回 choices 或失败 */
async function asyncChatCompletion(request: LlmRequest): Promise<LlmResult> {
  const {
    baseUrl,
    apiKey,
    pollIntervalMs = 1500,
    pollTimeoutMs = 120000,
    onTaskStatus,
    signal,
  } = request
  const abort = withAbort(pollTimeoutMs, signal)
  try {
    const created = await fetch(joinUrl(baseUrl, '/async/chat/completions'), {
      method: 'POST',
      headers: buildHeaders(apiKey),
      body: JSON.stringify(buildBody(request)),
      signal: abort.signal,
    })
    const createdText = await created.text()
    if (!created.ok) throw new Error(describeError(created.status, createdText))
    const task = JSON.parse(createdText) as GlmResponse
    const taskId = task.id
    if (!taskId) throw new Error('异步任务创建失败：未返回任务 ID')
    onTaskStatus?.(task.task_status ?? 'PROCESSING')

    const deadline = Date.now() + pollTimeoutMs
    while (true) {
      await sleep(pollIntervalMs, abort.signal)
      const response = await fetch(joinUrl(baseUrl, `/async-result/${encodeURIComponent(taskId)}`), {
        method: 'GET',
        headers: buildHeaders(apiKey),
        signal: abort.signal,
      })
      const text = await response.text()
      if (!response.ok) throw new Error(describeError(response.status, text))
      const data = JSON.parse(text) as GlmResponse
      if (data.error?.message) throw new Error(`模型调用失败：${data.error.message}`)
      onTaskStatus?.(data.task_status ?? 'PROCESSING')
      if (data.choices?.length) return extractResult(data, taskId)
      if (data.task_status === 'FAIL') throw new Error('异步任务执行失败，请重试或切换模型')
      if (Date.now() > deadline) throw new Error('异步任务处理超时，请稍后重试或切换同步模式')
    }
  } catch (error) {
    if (isAbortError(error)) {
      if (signal?.aborted) throw new DOMException('用户已停止生成', 'AbortError')
      throw new Error('异步任务等待超时，请稍后重试')
    }
    if (error instanceof SyntaxError) throw new Error('模型返回内容解析失败，请稍后重试')
    throw error
  } finally {
    abort.dispose()
  }
}

/** 统一入口：按 mode 选择同步 / 异步，同步模式可开启流式 */
export async function requestChat(request: LlmRequest): Promise<LlmResult> {
  if (!request.baseUrl) throw new Error('缺少 Base URL')
  if (!request.model) throw new Error('缺少模型名称')
  if (request.mode === 'async') return asyncChatCompletion(request)
  if (request.stream) return streamChatCompletion(request)
  return syncChatCompletion(request)
}
