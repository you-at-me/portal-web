<script setup lang="ts">
/**
 * AI Chat 页面：通用对话 + 求职知识问答 + 平台职位检索（RAG）+ 图片理解 + 异步任务
 * 子组件：ChatSidebar（会话栏）/ ChatMessage（消息）/ ChatComposer（输入区）；样式见 ai-chat.scss
 * 模型目录 / API Key / Base URL 均由开发者配置文件 src/config/ai.config.ts 维护，不向用户展示
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Download, FullScreen, MagicStick } from '@element-plus/icons-vue'
import ChatSidebar from './components/ChatSidebar.vue'
import ChatMessage from './components/ChatMessage.vue'
import ChatComposer from './components/ChatComposer.vue'
import { useAiChat } from '@/composables/useAiChat'
import '@/assets/styles/ai-chat.scss'

const route = useRoute()
const router = useRouter()

const {
  messages,
  loading,
  taskStatus,
  currentOption,
  asyncMode,
  sortedSessions,
  activeSessionId,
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
} = useAiChat()

const pageRef = ref<HTMLElement>()
const chatRef = ref<HTMLElement>()
const composerRef = ref<InstanceType<typeof ChatComposer>>()
const fullscreen = ref(false)
let lastFocused: HTMLElement | null = null

/** 当前会话是否已有对话记录：无记录时展示居中欢迎页，有记录后隐藏推荐问题 */
const hasConversation = computed(() => messages.value.some((m) => m.role === 'user'))
const displayMessages = computed(() => (hasConversation.value ? messages.value : []))
/** 最新一条用户消息 id：仅最新一轮支持编辑重答 */
const lastUserId = computed(() => {
  for (let i = messages.value.length - 1; i >= 0; i--) {
    if (messages.value[i].role === 'user') return messages.value[i].id
  }
  return 0
})

const baseQuestions = [
  '事业单位和国央企有什么区别？',
  '简历里的项目经历怎么写更出彩？',
  '面试官常问的 5 个问题怎么回答？',
  '北京有哪些本科可报的事业单位岗位？',
]

const suggestedQuestions = computed(() =>
  currentOption.value.vision ? [...baseQuestions, '帮我看看这张公告截图里有哪些岗位'] : baseQuestions,
)

/** 等待提示文案：本地引擎 / 异步任务 / 深度思考分别展示 */
const pendingText = computed(() => {
  if (currentOption.value.local) return '正在检索平台职位并组织回答…'
  const asyncActive = asyncMode.value && currentOption.value.async
  if (asyncActive && taskStatus.value) {
    return taskStatus.value === 'SUCCESS'
      ? '异步任务已完成，正在整理回答…'
      : `异步任务处理中（${taskStatus.value}），请稍候…`
  }
  if (asyncActive) return '正在提交异步任务…'
  return currentOption.value.thinking ? '正在深度思考并组织回答…' : '正在思考并组织回答…'
})

// ---------------- 对话事件 ----------------

function handleSend(payload: { text: string; image: string }) {
  if (loading.value) return
  if (!payload.text && !payload.image) return
  void ask(payload.text, payload.image ? [payload.image] : [])
}

function handleSuggestion(question: string) {
  if (loading.value) return
  void ask(question)
}

function handleRetry(id: number) {
  if (loading.value) return
  void regenerate(id)
}

function handleEditSubmit(id: number, text: string) {
  if (loading.value) return
  if (!updateUserMessage(id, text)) {
    ElMessage.warning('消息内容不能为空')
    return
  }
  scrollToBottom(true)
  void regenerate(id)
}

function handleFeedback(id: number, value: 'up' | 'down', reason?: string) {
  setFeedback(id, value, reason)
}

function handleExportTurn(id: number) {
  if (exportTurn(id)) ElMessage.success('本轮问答已导出为 Markdown')
}

function handleExport(id?: string) {
  if (exportSession(id)) ElMessage.success('对话记录已导出为 Markdown')
}

function openFeedback() {
  void router.push('/feedback')
}

function handleClear() {
  clearMessages()
  ElMessage.success('对话已清空')
}

// ---------------- 会话侧栏事件 ----------------

function handleNewSession() {
  if (loading.value) return
  newSession()
  scrollToBottom(true)
}

function handleSwitchSession(id: string) {
  if (loading.value) return
  if (id === activeSessionId.value) {
    scrollToBottom(true)
    return
  }
  switchSession(id)
  scrollToBottom(true)
}

function handleRename(id: string, title: string) {
  renameSession(id, title)
}

function handlePin(id: string) {
  togglePin(id)
}

function handleDelete(id: string) {
  deleteSession(id)
  ElMessage.success('对话已删除')
}

/** 删除本轮回答：仅移除模型回答，保留用户提问 */
async function handleDeleteAnswer(id: number) {
  if (loading.value) return
  try {
    await ElMessageBox.confirm('删除后本轮模型回答不可恢复，确认删除？', '删除本轮回答', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
    if (deleteAnswer(id)) ElMessage.success('本轮回答已删除')
  } catch {
    /* 用户取消删除 */
  }
}

/** 删除本轮对话：用户显式删除自己的提问时，连同该轮提问与对应回答一并移除 */
async function handleDeleteTurn(id: number) {
  if (loading.value) return
  try {
    await ElMessageBox.confirm('删除后本轮提问及对应回答不可恢复，确认删除？', '删除本轮对话', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
    if (deleteTurn(id)) ElMessage.success('本轮对话已删除')
  } catch {
    /* 用户取消删除 */
  }
}

// ---------------- 全屏（含焦点陷阱，Esc 退出） ----------------

function focusableList(): HTMLElement[] {
  if (!pageRef.value) return []
  return Array.from(
    pageRef.value.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null)
}

function applyFullscreen(value: boolean) {
  if (fullscreen.value === value) return
  fullscreen.value = value
  // 全屏时锁定页面滚动，仅聊天区内部滚动
  document.body.style.overflow = value ? 'hidden' : ''
  if (value) {
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    void nextTick(() => pageRef.value?.focus())
  } else {
    lastFocused?.focus()
    lastFocused = null
  }
  scrollToBottom(true)
}

function toggleFullscreen() {
  applyFullscreen(!fullscreen.value)
}

// ---------------- 全局快捷键：Esc 退出全屏 / Tab 焦点陷阱 / “/” 聚焦输入框 ----------------

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

function onGlobalKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && fullscreen.value) {
    applyFullscreen(false)
    return
  }
  if (fullscreen.value && event.key === 'Tab') {
    const list = focusableList()
    if (!list.length) return
    const first = list[0]
    const last = list[list.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === pageRef.value)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
    return
  }
  if (
    event.key === '/' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !isEditable(event.target) &&
    !document.querySelector('.el-dropdown__popper:not([style*="display: none"])')
  ) {
    event.preventDefault()
    composerRef.value?.focus()
  }
}

// ---------------- 滚动与路由入口 ----------------

/** 滚动到底部：默认仅在用户停留在底部附近时跟随，避免打断向上翻阅 */
function scrollToBottom(force = false) {
  void nextTick(() => {
    const el = chatRef.value
    if (!el) return
    if (!force && el.scrollHeight - el.scrollTop - el.clientHeight > 140) return
    el.scrollTop = el.scrollHeight
  })
}

watch(
  () => messages.value.reduce((sum, m) => sum + m.content.length + (m.reasoning?.length ?? 0), 0),
  () => scrollToBottom(),
)

/** 路由入口：AI 搜索直达（本地引擎 + 自动发送 + 滚动到最新回答） */
function handleRouteQuery() {
  const model = typeof route.query.model === 'string' ? route.query.model : ''
  if (model) setModel(model)
  const query = route.query.q
  if (typeof query !== 'string' || !query.trim()) {
    if (model) void router.replace({ path: '/ai-chat' })
    return
  }
  if (route.query.send === '1') {
    void ask(query.trim())
    void router.replace({ path: '/ai-chat' })
    scrollToBottom(true)
    return
  }
  // 普通入口：仅带入草稿，便于继续编辑
  composerRef.value?.setDraft(query.trim())
  void router.replace({ path: '/ai-chat' })
}

// 回答完成 / 切换会话：强制定位到最新记录底部
watch(loading, (value, previous) => {
  if (previous && !value) scrollToBottom(true)
})
watch(activeSessionId, () => scrollToBottom(true))

/** 导航栏再次点击 AI Chat（同一路由不会触发跳转）→ 滚动到最新记录 */
function handleExternalScroll() {
  scrollToBottom(true)
}

onMounted(() => {
  scrollToBottom(true)
  // 历史消息含图片 / 结果卡片，渲染尺寸变化后再校正一次
  window.setTimeout(() => scrollToBottom(true), 80)
  handleRouteQuery()
  window.addEventListener('portal:ai-chat-bottom', handleExternalScroll)
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('portal:ai-chat-bottom', handleExternalScroll)
  window.removeEventListener('keydown', onGlobalKeydown)
  document.body.style.overflow = ''
})

watch(
  () => route.fullPath,
  () => handleRouteQuery(),
)
</script>

<template>
  <div ref="pageRef" class="page container ai-page" :class="{ 'is-fullscreen': fullscreen }" tabindex="-1">
    <header class="ai-hero">
      <span class="ai-hero__badge">
        <el-icon :size="14" aria-hidden="true">
          <MagicStick />
        </el-icon>
        AI Chat · 免费问答
      </span>
      <h1 class="ai-hero__title">把求职难题，<em>聊明白</em></h1>
      <p class="ai-hero__desc">
        不止找岗位：政策解读、行业趋势、简历面试、职场常识都能问，还能检索平台在招职位。模型使用按需切换。
      </p>
      <ul class="ai-hero__points">
        <li>通用对话</li>
        <li>平台职位检索</li>
        <li>图片 / 公告截图理解</li>
        <li>深度思考过程</li>
        <li>多会话管理</li>
      </ul>
    </header>

    <div class="ai-layout">
      <ChatSidebar
        :sessions="sortedSessions"
        :active-session-id="activeSessionId"
        :loading="loading"
        @new="handleNewSession"
        @switch="handleSwitchSession"
        @rename="handleRename"
        @pin="handlePin"
        @export="handleExport"
        @delete="handleDelete"
      />

      <section class="panel ai-chat" aria-label="AI 对话">
        <header class="ai-chat__toolbar">
          <div class="ai-chat__brand">
            <strong>职智通 AI Chat</strong>
            <span>对话、知识问答与平台职位检索一体</span>
          </div>
          <div class="ai-chat__tools">
            <el-button text size="small" :icon="Download" @click="handleExport()">导出</el-button>
            <el-button text size="small" :icon="FullScreen" @click="toggleFullscreen">
              {{ fullscreen ? '退出全屏' : '全屏' }}
            </el-button>
            <el-button text size="small" :icon="Delete" @click="handleClear">清空对话</el-button>
          </div>
        </header>

        <p v-if="storageWarning" class="ai-chat__warning" role="status">{{ storageWarning }}</p>

        <div ref="chatRef" class="ai-chat__body" :class="{ 'is-empty': !hasConversation }">
          <!-- 新会话空状态：居中欢迎语 + 推荐问题（有记录后自动隐藏） -->
          <div v-if="!hasConversation" class="ai-empty">
            <h2 class="ai-empty__title">Hi，我是<em>职智通 AI</em></h2>
            <p class="ai-empty__desc">聊天、求职知识、职位检索都在行，助你拿到心仪 offer</p>
            <div class="ai-empty__chips">
              <button
                v-for="question in suggestedQuestions"
                :key="question"
                type="button"
                class="ai-empty__chip"
                :disabled="loading"
                @click="handleSuggestion(question)"
              >
                {{ question }}
              </button>
            </div>
          </div>

          <ChatMessage
            v-for="message in displayMessages"
            :key="message.id"
            :message="message"
            :loading="loading"
            :can-edit="message.role === 'user' && message.id === lastUserId"
            :current-model-name="currentOption.name"
            :pending-text="pendingText"
            @retry="handleRetry"
            @edit-submit="handleEditSubmit"
            @feedback="handleFeedback"
            @export-turn="handleExportTurn"
            @open-feedback="openFeedback"
            @delete-answer="handleDeleteAnswer"
            @delete-turn="handleDeleteTurn"
          />
        </div>

        <ChatComposer
          ref="composerRef"
          :loading="loading"
          :current-option="currentOption"
          :async-mode="asyncMode"
          @send="handleSend"
          @stop="stop"
          @set-model="setModel"
          @set-async="setAsyncMode"
        />
      </section>
    </div>
  </div>
</template>
