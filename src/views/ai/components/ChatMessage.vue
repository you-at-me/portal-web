<script setup lang="ts">
/** 单条消息：助手回答（思考过程 / Markdown / 结果卡片 / 操作栏）与用户提问（复制 / 编辑重答） */
import { computed, nextTick, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { CopyDocument, Delete, EditPen, MagicStick, MoreFilled, Refresh, Share } from '@element-plus/icons-vue'
import AiResultItem from '@/components/AiResultItem.vue'
import { describeIntent, type AiChatMessage } from '@/composables/useAiChat'
import { renderAnswer, splitMarkdownBlocks } from '@/utils/aiMarkdown'

const props = defineProps<{
  message: AiChatMessage
  loading: boolean
  /** 仅最新一条用户消息可编辑 */
  canEdit: boolean
  currentModelName: string
  pendingText: string
}>()

const emit = defineEmits<{
  (e: 'retry', id: number): void
  (e: 'edit-submit', id: number, text: string): void
  (e: 'feedback', id: number, value: 'up' | 'down', reason?: string): void
  (e: 'export-turn', id: number): void
  (e: 'open-feedback'): void
  (e: 'delete-answer', id: number): void
  (e: 'delete-turn', id: number): void
}>()

const FEEDBACK_REASONS = ['没有帮助', '答非所问', '内容有误', '其他']

/** 流式渲染：按 Markdown 块拆分 + v-memo，已完成块不重复渲染 */
const blocks = computed(() => splitMarkdownBlocks(props.message.content))
const reasoningSeconds = computed(() =>
  props.message.reasoningMs ? Math.max(1, Math.round(props.message.reasoningMs / 1000)) : 0,
)

function intentText(intent?: Parameters<typeof describeIntent>[0]): string {
  return intent ? describeIntent(intent) || '按最新发布' : '按最新发布'
}

async function copyText(content: string, label: string) {
  try {
    await navigator.clipboard.writeText(content)
    ElMessage.success(`${label}已复制`)
  } catch {
    ElMessage.error('复制失败，请手动选择文本复制')
  }
}

/** 分享回答：优先系统分享，不支持时复制到剪贴板 */
async function shareAnswer() {
  const text = `${props.message.content}\n\n—— 来自职智通 AI Chat`
  if (navigator.share) {
    try {
      await navigator.share({ title: '职智通 AI Chat', text })
    } catch {
      /* 用户取消分享 */
    }
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('内容已复制，可直接粘贴分享')
  } catch {
    ElMessage.error('分享失败，请手动复制')
  }
}

// ---------------- 反馈 ----------------

const reasonOpen = ref(false)

function handleUp() {
  reasonOpen.value = false
  emit('feedback', props.message.id, 'up')
}

function handleDown() {
  emit('feedback', props.message.id, 'down')
}

watch(
  () => props.message.feedback,
  (value) => {
    reasonOpen.value = value === 'down'
  },
)

function pickReason(reason: string) {
  emit('feedback', props.message.id, 'down', reason)
  reasonOpen.value = false
}

function handleMore(command: string) {
  if (command === 'export-turn') emit('export-turn', props.message.id)
  else if (command === 'feedback') emit('open-feedback')
}

// ---------------- 用户消息编辑 ----------------

const editing = ref(false)
const editText = ref('')

function startEdit() {
  if (!props.canEdit || props.loading) return
  editing.value = true
  editText.value = props.message.content
  void nextTick(() => {
    const input = document.getElementById(`ai-edit-input-${props.message.id}`) as HTMLTextAreaElement | null
    input?.focus()
    input?.select()
  })
}

function cancelEdit() {
  editing.value = false
  editText.value = ''
}

function submitEdit() {
  if (props.loading) return
  editing.value = false
  emit('edit-submit', props.message.id, editText.value)
}
</script>

<template>
  <div class="ai-msg" :class="`ai-msg--${message.role}`">
    <!-- 助手回答 -->
    <template v-if="message.role === 'assistant'">
      <div class="ai-msg__avatar" aria-hidden="true">
        <el-icon :size="16">
          <MagicStick />
        </el-icon>
      </div>
      <div class="ai-msg__main">
        <div class="ai-msg__bubble">
          <div v-if="message.pending && !message.content && !message.reasoning" class="ai-msg__pending">
            <span class="ai-msg__dots" aria-hidden="true"><i /><i /><i /></span>
            {{ pendingText }}
          </div>

          <!-- 深度思考过程：流式实时展示，完成后折叠但记录保留 -->
          <details v-if="message.reasoning" class="ai-msg__reasoning" :open="message.pending">
            <summary>
              {{ message.pending ? '深度思考中…' : `已深度思考${reasoningSeconds ? ` · ${reasoningSeconds}s` : ''}` }}
            </summary>
            <p>{{ message.reasoning }}</p>
          </details>

          <div v-if="message.content" class="ai-msg__content">
            <div
              v-for="(block, index) in blocks"
              :key="index"
              v-memo="[block]"
              class="ai-msg__block"
              v-html="renderAnswer(block)"
            />
          </div>
          <span v-if="message.pending && message.content" class="ai-msg__cursor" aria-hidden="true" />

          <template v-if="!message.pending">
            <el-alert
              v-if="message.meta?.notice"
              :title="message.meta.notice"
              type="warning"
              :closable="false"
              show-icon
              class="ai-msg__notice"
            />
            <div v-if="message.meta" class="ai-msg__meta">
              <span v-if="message.meta.thinking" class="ai-msg__chip ai-msg__chip--think">深度思考</span>
              <span v-if="message.meta.vision" class="ai-msg__chip ai-msg__chip--vision">视觉理解</span>
              <span v-if="message.meta.mode === 'async'" class="ai-msg__chip">异步任务</span>
              <span v-if="message.meta.total" class="ai-msg__chip">平台职位 {{ message.meta.total }} 条</span>
              <span v-if="message.meta.intent && message.meta.total" class="ai-msg__chip">
                {{ intentText(message.meta.intent) }}
              </span>
            </div>
            <div v-if="message.results?.length" class="ai-msg__results">
              <AiResultItem v-for="info in message.results" :key="info.id" :info="info" />
            </div>
            <p v-else-if="message.meta?.total" class="ai-msg__empty">
              也可以前往
              <RouterLink to="/list">招聘信息列表</RouterLink>
              或
              <RouterLink to="/positions">全部职位</RouterLink>
              继续浏览。
            </p>

            <!-- 点踩原因收集（本地记录） -->
            <div
              v-if="reasonOpen || (message.feedback === 'down' && message.feedbackReason)"
              class="ai-msg__feedback-reasons"
              role="group"
              aria-label="回答反馈原因"
            >
              <template v-if="reasonOpen">
                <span class="ai-msg__feedback-label">哪里不满意？</span>
                <button
                  v-for="reason in FEEDBACK_REASONS"
                  :key="reason"
                  type="button"
                  class="ai-msg__reason-chip"
                  :class="{ 'is-active': message.feedbackReason === reason }"
                  @click="pickReason(reason)"
                >
                  {{ reason }}
                </button>
              </template>
              <span v-else class="ai-msg__feedback-done">已反馈：{{ message.feedbackReason }}</span>
            </div>

            <!-- 回答操作栏（框内最后一行）：复制 / 重新生成 / 分享 / 点赞 / 点踩 / 更多 -->
            <div class="ai-msg__footer">
              <button
                type="button"
                class="ai-msg__action"
                title="复制"
                aria-label="复制回答"
                @click="copyText(message.content, '回答')"
              >
                <el-icon :size="15">
                  <CopyDocument />
                </el-icon>
              </button>
              <button
                type="button"
                class="ai-msg__action"
                title="重新生成"
                aria-label="重新生成回答"
                :disabled="loading"
                @click="emit('retry', message.id)"
              >
                <el-icon :size="15">
                  <Refresh />
                </el-icon>
              </button>
              <button type="button" class="ai-msg__action" title="分享" aria-label="分享回答" @click="shareAnswer">
                <el-icon :size="15">
                  <Share />
                </el-icon>
              </button>
              <button
                type="button"
                class="ai-msg__action ai-msg__action--up"
                :class="{ 'is-active': message.feedback === 'up' }"
                title="有帮助"
                aria-label="回答有帮助"
                :aria-pressed="message.feedback === 'up'"
                @click="handleUp"
              >
                <svg
                  class="ai-msg__thumb"
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 10v10H4a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h3Z" />
                  <path d="M7 10l4.2-7.4A2 2 0 0 1 15 3.7V9h4.4a2 2 0 0 1 1.9 2.6l-1.5 6A2 2 0 0 1 18 19H7" />
                </svg>
              </button>
              <button
                type="button"
                class="ai-msg__action ai-msg__action--down"
                :class="{ 'is-active': message.feedback === 'down' }"
                title="没帮助"
                aria-label="回答没帮助"
                :aria-pressed="message.feedback === 'down'"
                @click="handleDown"
              >
                <svg
                  class="ai-msg__thumb ai-msg__thumb--down"
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 10v10H4a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h3Z" />
                  <path d="M7 10l4.2-7.4A2 2 0 0 1 15 3.7V9h4.4a2 2 0 0 1 1.9 2.6l-1.5 6A2 2 0 0 1 18 19H7" />
                </svg>
              </button>
              <button
                type="button"
                class="ai-msg__action"
                title="删除本轮回答"
                aria-label="删除本轮回答"
                :disabled="loading"
                @click="emit('delete-answer', message.id)"
              >
                <el-icon :size="15">
                  <Delete />
                </el-icon>
              </button>
              <el-dropdown trigger="click" popper-class="ai-msg-popper" @command="handleMore">
                <button type="button" class="ai-msg__action" title="更多" aria-label="更多操作">
                  <el-icon :size="15">
                    <MoreFilled />
                  </el-icon>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="export-turn">导出本轮问答</el-dropdown-item>
                    <el-dropdown-item command="feedback">反馈问题</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </template>
        </div>
      </div>
    </template>

    <!-- 用户提问 -->
    <template v-else>
      <div v-if="editing" class="ai-msg__editor">
        <textarea
          :id="`ai-edit-input-${message.id}`"
          v-model="editText"
          class="ai-msg__editor-input"
          rows="3"
          aria-label="编辑消息内容"
          @keydown.enter.exact.prevent="submitEdit"
        />
        <div class="ai-msg__editor-bar">
          <span>将使用当前模型 {{ currentModelName }} 重新回答（Enter 提交 · Shift + Enter 换行）</span>
          <div>
            <el-button text size="small" @click="cancelEdit">取消</el-button>
            <el-button size="small" type="primary" :loading="loading" @click="submitEdit">重新回答</el-button>
          </div>
        </div>
      </div>
      <div v-else class="ai-msg__user-wrap">
        <div class="ai-msg__bubble ai-msg__bubble--user">
          <img
            v-for="(image, index) in message.images"
            :key="index"
            :src="image"
            class="ai-msg__image"
            loading="lazy"
            decoding="async"
            alt="用户上传的图片"
          />
          <p v-if="message.content" class="ai-msg__user-text">{{ message.content }}</p>
        </div>
        <!-- 用户消息操作栏：气泡外侧，避免撑高输入气泡 -->
        <div class="ai-msg__actions ai-msg__actions--user">
          <button
            type="button"
            class="ai-msg__action"
            title="复制"
            aria-label="复制问题"
            @click="copyText(message.content, '问题')"
          >
            <el-icon :size="15">
              <CopyDocument />
            </el-icon>
          </button>
          <button
            v-if="canEdit"
            type="button"
            class="ai-msg__action"
            title="编辑"
            aria-label="编辑问题"
            :disabled="loading"
            @click="startEdit"
          >
            <el-icon :size="15">
              <EditPen />
            </el-icon>
          </button>
          <button
            type="button"
            class="ai-msg__action"
            title="删除本轮对话"
            aria-label="删除本轮对话"
            :disabled="loading"
            @click="emit('delete-turn', message.id)"
          >
            <el-icon :size="15">
              <Delete />
            </el-icon>
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
