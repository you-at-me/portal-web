/**
 * AI Chat 组合式主体：会话编排 + 对话流程（检索 / 调用模型 / 流式 / 取消 / 反馈 / 导出）
 * - 存储见 ./ai/storage，意图解析见 ./ai/intent，职位检索与提示词见 ./ai/retrieval
 * - 本地引擎 Jas-1.0-flash 仅检索平台职位；云端 GLM 支持通用问答、深度思考、视觉理解与异步任务
 * - 生成任务按会话隔离（runs），思考/回答期间可自由切换或新建会话，互不干扰
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { requestChat, type LlmChatMessage } from '@/api/llm'
import { findAiModel, PROVIDERS } from '@/config/ai.config'
import { buildChatMarkdown, buildTurnMarkdown, chatFileName, downloadMarkdown } from '@/utils/chatExport'
import type { RecruitmentInfo } from '@/types/api'
import type { AiChatMessage, AiChatSession, AiIntent, AiResultMeta } from './ai/chatTypes'
import { FOLLOW_UP_PATTERN, describeIntent, looksLikeJobQuery, mergeIntent, parseIntent } from './ai/intent'
import { SYSTEM_PROMPT, buildJobContext, localAnswer, retrieveInfos } from './ai/retrieval'
import {
  MAX_SESSIONS,
  loadAsyncMode,
  loadModelId,
  migrateLegacy,
  persistActiveId,
  persistSessionMessages,
  persistSessions,
  readActiveId,
  readSessionMessages,
  readSessions,
  removeSessionStorage,
  saveAsyncMode,
  saveModelId,
  truncate,
  uid,
} from './ai/storage'

export type { AiChatMessage, AiChatSession, AiIntent, AiResultMeta } from './ai/chatTypes'
export { describeIntent, parseIntent }

/** 单个会话的进行中生成任务 */
interface ChatRun {
  sessionId: string
  controller: AbortController
  /** 该会话的消息数组引用：切换会话后仍持续写入，切回时可直接看到实时内容 */
  messages: AiChatMessage[]
  cancelled: boolean
}

export function useAiChat() {
  const modelId = ref<string>(loadModelId())
  const asyncMode = ref<boolean>(loadAsyncMode())
  /** 本机存储受限提示（配额超限时省略历史图片或无法落盘） */
  const storageWarning = ref('')

  // 会话初始化：索引 → 当前会话 → 消息体；首次启动自动迁移旧版单会话数据
  const initialSessions = readSessions()
  if (!initialSessions.length) {
    const migrated = migrateLegacy()
    if (migrated) initialSessions.push(migrated)
  }
  const sessions = ref<AiChatSession[]>(
    initialSessions.length
      ? initialSessions
      : [{ id: uid(), title: '新对话', createdAt: Date.now(), updatedAt: Date.now() }],
  )
  const storedActiveId = readActiveId()
  const activeSessionId = ref(
    sessions.value.some((s) => s.id === storedActiveId) ? storedActiveId : sessions.value[0].id,
  )

  let messageSeed = 0
  const initialMessages = readSessionMessages(activeSessionId.value)
  const messages = ref<AiChatMessage[]>([])

  // 进行中的生成任务（按会话隔离）：支持思考期间切换/新建会话继续对话
  const runs = new Map<string, ChatRun>()
  const runningIds = ref<string[]>([])
  const taskStatusMap = ref<Record<string, string>>({})
  /** 当前会话是否正在生成回答（其他会话生成中不影响当前会话） */
  const loading = computed(() => runningIds.value.includes(activeSessionId.value))
  /** 当前会话的异步任务状态 */
  const taskStatus = computed(() => taskStatusMap.value[activeSessionId.value] ?? '')

  const currentOption = computed(() => findAiModel(modelId.value))
  /** 云端模型对应的厂商配置（本地引擎为 undefined）；Key 由同源代理层注入，前端不持有 */
  const currentProvider = computed(() =>
    currentOption.value.local ? undefined : PROVIDERS[currentOption.value.providerId],
  )
  /** 会话列表：置顶优先，其次按最近更新排序（不改变存储顺序） */
  const sortedSessions = computed(() =>
    [...sessions.value].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt),
  )

  messages.value = initialMessages
  messageSeed = messages.value.length ? Math.max(...messages.value.map((m) => m.id)) : 0

  function setRunning(id: string, running: boolean) {
    if (running) {
      if (!runningIds.value.includes(id)) runningIds.value = [...runningIds.value, id]
    } else {
      runningIds.value = runningIds.value.filter((item) => item !== id)
    }
  }

  function setTaskStatus(id: string, status: string) {
    taskStatusMap.value = { ...taskStatusMap.value, [id]: status }
  }

  function clearSessionTask(id: string) {
    if (!(id in taskStatusMap.value)) return
    const next = { ...taskStatusMap.value }
    delete next[id]
    taskStatusMap.value = next
  }

  // ---------------- 持久化 ----------------

  let persistTimer: ReturnType<typeof setTimeout> | undefined

  /** 写入指定会话消息；仅当前会话的写入结果反映到界面提示 */
  function persistMessages(id = activeSessionId.value, list = messages.value, report = id === activeSessionId.value) {
    const status = persistSessionMessages(id, list)
    if (!report) return
    storageWarning.value =
      status === 'trimmed'
        ? '本机存储空间紧张，已省略较早消息中的图片'
        : status === 'failed'
          ? '本机存储空间不足，本次对话可能无法持久保存'
          : ''
  }

  function flushMessages() {
    if (persistTimer) {
      clearTimeout(persistTimer)
      persistTimer = undefined
    }
    persistMessages(activeSessionId.value, messages.value)
  }

  // 流式回答期间按 400ms 节流落盘，避免每个 token 都写 localStorage
  watch(
    messages,
    (list) => {
      const targetId = activeSessionId.value
      if (persistTimer) return
      persistTimer = setTimeout(() => {
        persistTimer = undefined
        persistMessages(targetId, list)
      }, 400)
    },
    { deep: true },
  )

  onBeforeUnmount(() => {
    flushMessages()
  })

  function touchSession(id = activeSessionId.value) {
    sessions.value = sessions.value.map((s) => (s.id === id ? { ...s, updatedAt: Date.now() } : s))
    persistSessions(sessions.value)
  }

  function setModel(id: string) {
    modelId.value = findAiModel(id).id
    saveModelId(modelId.value)
  }

  function setAsyncMode(value: boolean) {
    asyncMode.value = value
    saveAsyncMode(value)
  }

  // ---------------- 会话管理 ----------------

  /** 取消指定会话的进行中生成（删除/清空会话时调用） */
  function cancelRun(id: string) {
    const run = runs.get(id)
    if (!run) return
    run.cancelled = true
    run.controller.abort()
    runs.delete(id)
    setRunning(id, false)
    clearSessionTask(id)
  }

  /** 超量时淘汰最久未更新且未置顶的会话，控制本机占用 */
  function trimSessions(list: AiChatSession[], keepActiveId: string): AiChatSession[] {
    if (list.length <= MAX_SESSIONS) return list
    const evictable = list.filter((s) => s.id !== keepActiveId && !s.pinned).sort((a, b) => a.updatedAt - b.updatedAt)
    const drop = new Set(evictable.slice(0, list.length - MAX_SESSIONS).map((s) => s.id))
    drop.forEach((id) => {
      cancelRun(id)
      removeSessionStorage(id)
    })
    return list.filter((s) => !drop.has(s.id))
  }

  function startNewSession() {
    const session: AiChatSession = {
      id: uid(),
      title: '新对话',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    sessions.value = trimSessions([session, ...sessions.value], session.id)
    activeSessionId.value = session.id
    messages.value = []
    messageSeed = 0
    persistSessions(sessions.value)
    persistActiveId(session.id)
    persistMessages(session.id, [])
  }

  function newSession() {
    flushMessages()
    startNewSession()
  }

  function switchSession(id: string) {
    if (id === activeSessionId.value || !sessions.value.some((s) => s.id === id)) return
    flushMessages()
    activeSessionId.value = id
    persistActiveId(id)
    // 若目标会话正在生成，直接接上内存中的消息数组，继续展示实时输出
    const run = runs.get(id)
    const stored = run ? run.messages : readSessionMessages(id)
    messages.value = stored
    messageSeed = stored.length ? Math.max(...stored.map((m) => m.id)) : 0
    if (!stored.length) persistMessages(id, stored)
  }

  function renameSession(id: string, title: string) {
    const name = truncate(title, 30)
    if (!name) return
    sessions.value = sessions.value.map((s) => (s.id === id ? { ...s, title: name } : s))
    persistSessions(sessions.value)
  }

  function togglePin(id: string) {
    sessions.value = sessions.value.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s))
    persistSessions(sessions.value)
  }

  function deleteSession(id: string) {
    cancelRun(id)
    if (id === activeSessionId.value) flushMessages()
    removeSessionStorage(id)
    sessions.value = sessions.value.filter((s) => s.id !== id)
    if (!sessions.value.length) {
      startNewSession()
      return
    }
    if (id === activeSessionId.value) {
      const next = [...sessions.value].sort((a, b) => b.updatedAt - a.updatedAt)[0]
      activeSessionId.value = next.id
      persistActiveId(next.id)
      const run = runs.get(next.id)
      const stored = run ? run.messages : readSessionMessages(next.id)
      messages.value = stored
      messageSeed = stored.length ? Math.max(...stored.map((m) => m.id)) : 0
      if (!stored.length) persistMessages(next.id, stored)
    }
    persistSessions(sessions.value)
  }

  function clearMessages() {
    const id = activeSessionId.value
    cancelRun(id)
    messages.value = []
    clearSessionTask(id)
    touchSession(id)
    flushMessages()
  }

  /** 首条消息自动命名会话，后续不再覆盖用户自定义标题 */
  function autoTitle(query: string) {
    const active = sessions.value.find((s) => s.id === activeSessionId.value)
    if (active && active.title === '新对话' && query) renameSession(active.id, query)
  }

  // ---------------- 对话 ----------------

  /** 停止当前会话的生成：保留已输出的部分内容 */
  function stop() {
    runs.get(activeSessionId.value)?.controller.abort()
  }

  /** 组装多轮上下文：仅保留文本，过滤空消息 */
  function buildHistory(): LlmChatMessage[] {
    return messages.value
      .filter((m) => !m.pending && m.content)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }))
  }

  /** 最近一轮的检索条件（用于追问继承） */
  function lastIntentOf(list: AiChatMessage[]): AiIntent | undefined {
    for (let i = list.length - 1; i >= 0; i--) {
      const meta = list[i].meta
      if (meta?.intent) return meta.intent
    }
    return undefined
  }

  /** 核心回答流程：生成占位消息 → 检索 / 调用模型 → 回填内容；按会话隔离执行 */
  async function generateAnswer(
    query: string,
    images: string[],
    history: LlmChatMessage[],
    options: { assistantIndex?: number } = {},
  ) {
    const sessionId = activeSessionId.value
    const targetMessages = messages.value
    const pendingId = ++messageSeed
    const pendingMessage: AiChatMessage = { id: pendingId, role: 'assistant', content: '', pending: true }
    if (options.assistantIndex != null) targetMessages.splice(options.assistantIndex, 0, pendingMessage)
    else targetMessages.push(pendingMessage)

    const controller = new AbortController()
    const run: ChatRun = { sessionId, controller, messages: targetMessages, cancelled: false }
    runs.set(sessionId, run)
    setRunning(sessionId, true)
    clearSessionTask(sessionId)

    // 模型与调用方式在发起时快照，避免生成期间切换模型影响本次请求
    const option = currentOption.value
    const provider = currentProvider.value
    const useLocal = option.local || !provider
    const asyncSnapshot = asyncMode.value
    let flushTimer: ReturnType<typeof setTimeout> | undefined

    try {
      // 追问（“本科的呢”“那深圳呢”）：继承上一轮地区 / 类型 / 关键词
      const followUp = FOLLOW_UP_PATTERN.test(query)
      const previousIntent = followUp ? lastIntentOf(targetMessages) : undefined
      const jobRelated = useLocal || looksLikeJobQuery(query) || Boolean(previousIntent)
      let intent = parseIntent(query)
      if (previousIntent) intent = mergeIntent(previousIntent, intent)

      // 平台职位检索：本地引擎必查；云端模型仅在求职相关问题时作为参考上下文
      let list: RecruitmentInfo[] = []
      let total = 0
      let relaxed: string | undefined
      if (jobRelated) {
        const result = await retrieveInfos(intent)
        if (run.cancelled) return
        list = result.list
        total = result.total
        relaxed = result.relaxed
      }

      const meta: AiResultMeta = {
        modelName: option.name,
        engine: 'local',
        total,
        intent: jobRelated ? intent : undefined,
        thinking: option.thinking,
        vision: option.vision,
      }
      let content: string

      if (useLocal) {
        content = localAnswer(intent, list, total, relaxed)
        // 能力说明常驻在输入框下方，不在每条回答里重复提示；仅图片被忽略时说明一次
        if (images.length) meta.notice = '本地引擎不支持图片理解，图片已忽略。'
      } else {
        const attachImages = option.vision ? images : []
        // 仅标记 async 的模型支持异步任务，其余强制走同步流式，避免无效请求
        meta.mode = asyncSnapshot && option.async ? 'async' : 'sync'
        // 流式增量缓冲：按 60ms 合批写入消息，兼顾实时感与渲染性能
        let streamContent = ''
        let streamReasoning = ''
        const flushStream = () => {
          flushTimer = undefined
          if (run.cancelled) return
          const message = targetMessages.find((m) => m.id === pendingId)
          if (!message) return
          message.content = streamContent
          if (streamReasoning) message.reasoning = streamReasoning
        }
        const scheduleFlush = () => {
          if (flushTimer) return
          flushTimer = setTimeout(flushStream, 60)
        }
        const startedAt = Date.now()
        try {
          const prompt = query + (jobRelated ? `\n\n${buildJobContext(intent, list, total, relaxed)}` : '')
          const userContent = attachImages.length
            ? [
                { type: 'text' as const, text: prompt },
                ...attachImages.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
              ]
            : prompt
          const result = await requestChat({
            baseUrl: provider.baseUrl,
            model: option.model,
            messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...history, { role: 'user', content: userContent }],
            thinking: option.thinking,
            mode: meta.mode,
            // 同步模式流式返回：深度思考过程与回答实时展示；异步模式不支持流式
            stream: meta.mode === 'sync',
            signal: controller.signal,
            onDelta: (delta) => {
              if (run.cancelled) return
              if (delta.reasoning) streamReasoning += delta.reasoning
              if (delta.content) streamContent += delta.content
              scheduleFlush()
            },
            // 深度思考推理耗时更长，放宽超时；异步模式轮询上限更高
            timeoutMs: option.thinking ? 90000 : 45000,
            pollTimeoutMs: option.thinking ? 180000 : 120000,
            onTaskStatus: (status) => {
              if (!run.cancelled) setTaskStatus(sessionId, status)
            },
          })
          if (run.cancelled) return
          content = result.content
          meta.engine = 'remote'
          if (!option.vision && images.length)
            meta.notice = '当前模型不支持图片理解，图片已忽略；可切换 GLM-4.6V-Flash 重试。'
          const message = targetMessages.find((m) => m.id === pendingId)
          if (message) {
            message.reasoning = result.reasoning ?? (streamReasoning || undefined)
            // 仅同步流式记录真实思考耗时；异步含排队时间，不展示时长
            if (message.reasoning && meta.mode === 'sync') message.reasoningMs = Date.now() - startedAt
          }
        } catch (error) {
          if (run.cancelled) return
          const aborted = error instanceof DOMException && error.name === 'AbortError'
          const message = targetMessages.find((m) => m.id === pendingId)
          if (aborted) {
            // 用户主动停止：保留已生成内容，标记结束
            content = streamContent.trim() ? `${streamContent.trim()}\n\n（已停止生成）` : '已停止生成。'
            meta.engine = 'remote'
            if (message) {
              message.reasoning = streamReasoning || undefined
              message.reasoningMs = undefined
            }
          } else {
            if (message) {
              message.reasoning = undefined
              message.reasoningMs = undefined
            }
            content = `抱歉，本次回答失败：${error instanceof Error ? error.message : '未知错误'}`
            meta.notice = '可以切换其他模型重试；本地引擎 Jas-1.0-flash 仅支持平台职位检索。'
          }
        }
      }

      if (run.cancelled) return
      const message = targetMessages.find((m) => m.id === pendingId)
      if (message) {
        message.pending = false
        message.content = content
        message.results = list
        message.meta = meta
      }
      touchSession(sessionId)
      // 后台生成完成时立即落盘该会话（即使当前停留在其他会话）
      persistMessages(sessionId, targetMessages, sessionId === activeSessionId.value)
    } catch (error) {
      if (run.cancelled) return
      const message = targetMessages.find((m) => m.id === pendingId)
      if (message) {
        message.pending = false
        message.content = `检索失败：${error instanceof Error ? error.message : '请稍后重试'}`
      }
      touchSession(sessionId)
      persistMessages(sessionId, targetMessages, sessionId === activeSessionId.value)
    } finally {
      if (flushTimer) {
        clearTimeout(flushTimer)
        flushTimer = undefined
      }
      if (runs.get(sessionId) === run) runs.delete(sessionId)
      setRunning(sessionId, false)
      clearSessionTask(sessionId)
    }
  }

  async function ask(question: string, images: string[] = []) {
    const query = question.trim()
    if ((!query && !images.length) || loading.value) return

    const history = buildHistory()
    messages.value.push({
      id: ++messageSeed,
      role: 'user',
      content: query || '请描述这张图片的内容。',
      images: images.length ? [...images] : undefined,
    })
    autoTitle(query)
    touchSession()
    await generateAnswer(query, images, history)
  }

  /** 重新回答：对指定轮次重新生成，仅替换该轮的回答，保留同一会话的其他轮次 */
  async function regenerate(messageId: number) {
    if (loading.value) return
    const targetIndex = messages.value.findIndex((m) => m.id === messageId)
    if (targetIndex < 0) return
    let userIndex = targetIndex
    while (userIndex >= 0 && messages.value[userIndex].role !== 'user') userIndex--
    if (userIndex < 0) return
    const target = messages.value[userIndex]
    const query = target.content.trim()
    if (!query && !target.images?.length) return

    // 历史上下文仅取本轮问题之前的内容，避免把要重答的问题重复带入
    const history = messages.value
      .slice(0, userIndex)
      .filter((m) => !m.pending && m.content)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }))

    // 仅移除本轮已有的回答，保留本轮问题与后续轮次；新回答插入本轮问题之后
    let end = userIndex + 1
    while (end < messages.value.length && messages.value[end].role !== 'user') end++
    messages.value.splice(userIndex + 1, end - userIndex - 1)
    touchSession()
    await generateAnswer(query, target.images ?? [], history, { assistantIndex: userIndex + 1 })
  }

  /** 编辑用户消息内容（任意轮次；仅改文本，随后由 regenerate 重新回答该轮） */
  function updateUserMessage(messageId: number, content: string): boolean {
    const message = messages.value.find((m) => m.id === messageId && m.role === 'user')
    const value = content.trim()
    if (!message || !value) return false
    message.content = value
    return true
  }

  /** 删除模型回答：仅移除该条模型回答，保留用户提问 */
  function deleteAnswer(messageId: number): boolean {
    if (loading.value) return false
    const index = messages.value.findIndex((m) => m.id === messageId && m.role === 'assistant')
    if (index < 0) return false
    messages.value.splice(index, 1)
    flushMessages()
    touchSession()
    return true
  }

  /** 删除本轮对话：用户显式删除自己的提问时，连同该轮提问与对应回答一并移除 */
  function deleteTurn(messageId: number): boolean {
    if (loading.value) return false
    const index = messages.value.findIndex((m) => m.id === messageId)
    if (index < 0) return false
    let userIndex = index
    while (userIndex >= 0 && messages.value[userIndex].role !== 'user') userIndex--
    if (userIndex < 0) return false
    let end = userIndex + 1
    while (end < messages.value.length && messages.value[end].role !== 'user') end++
    messages.value.splice(userIndex, end - userIndex)
    flushMessages()
    touchSession()
    return true
  }

  /** 回答满意度反馈（再次点击同一项取消；点踩可附带原因，后续可上报后端） */
  function setFeedback(messageId: number, value: 'up' | 'down', reason?: string) {
    const message = messages.value.find((m) => m.id === messageId && m.role === 'assistant')
    if (!message) return
    if (message.feedback === value && !reason) {
      message.feedback = undefined
      message.feedbackReason = undefined
      return
    }
    message.feedback = value
    if (value === 'down' && reason) message.feedbackReason = reason
    if (value === 'up') message.feedbackReason = undefined
  }

  /** 导出指定会话为 Markdown（默认当前会话） */
  function exportSession(id = activeSessionId.value): boolean {
    const session = sessions.value.find((s) => s.id === id)
    if (!session) return false
    const run = runs.get(id)
    const list = id === activeSessionId.value ? messages.value : run ? run.messages : readSessionMessages(id)
    downloadMarkdown(chatFileName(session.title), buildChatMarkdown(session, list))
    return true
  }

  /** 导出单轮问答：仅当前回答及其对应的用户问题 */
  function exportTurn(assistantMessageId: number): boolean {
    const index = messages.value.findIndex((m) => m.id === assistantMessageId)
    if (index < 0) return false
    let userIndex = index
    while (userIndex >= 0 && messages.value[userIndex].role !== 'user') userIndex--
    if (userIndex < 0) return false
    const session = sessions.value.find((s) => s.id === activeSessionId.value)
    if (!session) return false
    const turn = messages.value.slice(userIndex, index + 1)
    downloadMarkdown(chatFileName(`${session.title}-本轮`), buildTurnMarkdown(session, turn))
    return true
  }

  return {
    messages,
    loading,
    taskStatus,
    currentOption,
    asyncMode,
    sessions,
    sortedSessions,
    activeSessionId,
    runningIds,
    storageWarning,
    setModel,
    setAsyncMode,
    newSession,
    switchSession,
    renameSession,
    togglePin,
    deleteSession,
    ask,
    stop,
    regenerate,
    updateUserMessage,
    deleteAnswer,
    deleteTurn,
    setFeedback,
    exportSession,
    exportTurn,
    clearMessages,
  }
}
