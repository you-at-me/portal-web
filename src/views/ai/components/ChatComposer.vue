<script setup lang="ts">
/** 输入区：DeepSeek 风格内嵌模型切换 + 异步/图片开关 + 发送/停止；图片压缩上传 */
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { CaretBottom, Check, Close, Picture, Promotion, Timer } from '@element-plus/icons-vue'
import { AI_MODELS, type AiModelOption } from '@/config/ai.config'

const props = defineProps<{
  loading: boolean
  currentOption: AiModelOption
  asyncMode: boolean
}>()

const emit = defineEmits<{
  (e: 'send', payload: { text: string; image: string }): void
  (e: 'stop'): void
  (e: 'set-model', id: string): void
  (e: 'set-async', value: boolean): void
}>()

const rootRef = ref<HTMLElement>()
const imageInput = ref<HTMLInputElement>()
const draftQuery = ref('')
const attachedImage = ref('')

// 切换到非视觉模型时丢弃已选图片
watch(
  () => props.currentOption.vision,
  (vision) => {
    if (!vision) attachedImage.value = ''
  },
)

function handleSend() {
  const text = draftQuery.value.trim()
  if (props.loading || (!text && !attachedImage.value)) return
  emit('send', { text, image: attachedImage.value })
  draftQuery.value = ''
  attachedImage.value = ''
}

function pickImage() {
  imageInput.value?.click()
}

/** 压缩到最长边 1280px 的 JPEG，并限制体积（base64 约 500KB 内）避免占满 localStorage */
function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('图片解析失败'))
      image.onload = () => {
        const context = document.createElement('canvas').getContext('2d')
        if (!context) {
          resolve(String(reader.result))
          return
        }
        let maxSide = 1280
        let quality = 0.82
        let dataUrl = ''
        const MAX_LENGTH = 500 * 1024
        for (let attempt = 0; attempt < 4; attempt++) {
          const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
          const canvas = document.createElement('canvas')
          canvas.width = Math.round(image.width * scale)
          canvas.height = Math.round(image.height * scale)
          context.drawImage(image, 0, 0, canvas.width, canvas.height)
          dataUrl = canvas.toDataURL('image/jpeg', quality)
          if (dataUrl.length <= MAX_LENGTH) break
          maxSide = Math.round(maxSide * 0.8)
          quality = Math.max(0.55, quality - 0.1)
        }
        resolve(dataUrl)
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

async function onImageChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    ElMessage.error('请选择图片文件')
    return
  }
  if (file.size > 8 * 1024 * 1024) {
    ElMessage.error('图片请不要超过 8MB')
    return
  }
  try {
    attachedImage.value = await compressImage(file)
  } catch {
    ElMessage.error('图片读取失败，请重试')
  }
}

/** 供页面快捷键（/）聚焦输入框 */
function focus() {
  rootRef.value?.querySelector('textarea')?.focus()
}

/** 供路由入口把查询词带入草稿 */
function setDraft(value: string) {
  draftQuery.value = value
}

defineExpose({ focus, setDraft })
</script>

<template>
  <footer ref="rootRef" class="ai-composer">
    <div class="ai-composer__box">
      <div v-if="attachedImage" class="ai-composer__attachment">
        <img :src="attachedImage" alt="待发送图片预览" />
        <button type="button" class="ai-composer__attachment-remove" aria-label="移除图片" @click="attachedImage = ''">
          <el-icon :size="12">
            <Close />
          </el-icon>
        </button>
      </div>

      <el-input
        v-model="draftQuery"
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 6 }"
        :placeholder="
          currentOption.vision
            ? '输入问题，或上传公告 / 简历截图让我识别…'
            : '问点什么：求职政策、简历面试、行业趋势，或直接找岗位…'
        "
        aria-label="输入 AI Chat 内容"
        resize="none"
        @keydown.enter.exact.prevent="handleSend"
      />

      <div class="ai-composer__bar">
        <el-dropdown trigger="click" popper-class="ai-model-popper" @command="(id: string) => emit('set-model', id)">
          <button
            type="button"
            class="ai-composer__model-btn"
            :aria-label="`当前模型 ${currentOption.name}，点击切换模型`"
          >
            <span class="ai-composer__model-dot" aria-hidden="true" />
            {{ currentOption.name }}
            <el-icon :size="12" aria-hidden="true">
              <CaretBottom />
            </el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="model in AI_MODELS"
                :key="model.id"
                :command="model.id"
                :class="{ 'is-active': model.id === currentOption.id }"
              >
                <div class="ai-model-item">
                  <div class="ai-model-item__head">
                    <span class="ai-model-item__name">{{ model.name }}</span>
                    <span v-if="model.thinking" class="ai-model-item__badge">深度思考</span>
                    <span v-if="model.vision" class="ai-model-item__badge ai-model-item__badge--vision">视觉</span>
                    <span v-if="model.local" class="ai-model-item__badge ai-model-item__badge--local">本地</span>
                    <el-icon v-if="model.id === currentOption.id" class="ai-model-item__check" :size="14">
                      <Check />
                    </el-icon>
                  </div>
                  <p class="ai-model-item__desc">{{ model.description }}</p>
                </div>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <div class="ai-composer__actions">
          <button
            v-if="!currentOption.local && currentOption.async"
            type="button"
            class="ai-composer__toggle"
            :class="{ 'is-active': asyncMode }"
            :aria-pressed="asyncMode"
            title="异步任务：长文本生成更稳，提交后自动轮询获取结果"
            @click="emit('set-async', !asyncMode)"
          >
            <el-icon :size="14" aria-hidden="true">
              <Timer />
            </el-icon>
            异步
          </button>
          <button
            v-if="currentOption.vision"
            type="button"
            class="ai-composer__toggle"
            :class="{ 'is-active': Boolean(attachedImage) }"
            aria-label="上传图片"
            title="上传图片（仅视觉模型）"
            @click="pickImage"
          >
            <el-icon :size="15" aria-hidden="true">
              <Picture />
            </el-icon>
            图片
          </button>
          <button
            v-if="loading"
            type="button"
            class="ai-composer__send ai-composer__send--stop"
            aria-label="停止生成"
            title="停止生成"
            @click="emit('stop')"
          >
            <span class="ai-composer__stop-icon" aria-hidden="true" />
          </button>
          <button
            v-else
            type="button"
            class="ai-composer__send"
            :disabled="!draftQuery.trim() && !attachedImage"
            aria-label="发送"
            @click="handleSend"
          >
            <el-icon :size="18" aria-hidden="true">
              <Promotion />
            </el-icon>
          </button>
        </div>
      </div>
    </div>

    <p v-if="currentOption.local" class="ai-composer__local-hint">
      当前为本地引擎 Jas-1.0-flash：仅检索平台已发布职位，不支持通用问答；聊天与知识问答请切换 GLM 模型。
    </p>
    <p class="ai-composer__hint">
      <template v-if="asyncMode && currentOption.async && !currentOption.local">
        异步模式：长任务更稳，不展示实时思考过程，完成后可展开查看 ·
      </template>
      Enter 发送 · Shift + Enter 换行 · 内容由 AI 生成，重要信息请核实
    </p>
  </footer>

  <input ref="imageInput" type="file" accept="image/*" class="ai-file" @change="onImageChange" />
</template>
