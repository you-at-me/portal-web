<script setup lang="ts">
/** 全局搜索框：热门关键词建议 + 回车跳列表页；导航栏变体支持内嵌 AI Chat 入口（首页仅普通搜索） */
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { MagicStick, Search } from '@element-plus/icons-vue'
import { portalApi } from '@/api/portal'
import { LOCAL_MODEL_ID } from '@/config/ai.config'

withDefaults(
  defineProps<{
    size?: 'large' | 'default'
    placeholder?: string
    /** 是否显示 AI Chat 入口（导航栏开启，首页关闭） */
    ai?: boolean
  }>(),
  {
    size: 'default',
    placeholder: '搜索公告标题、单位、岗位关键词',
    ai: false,
  },
)

const router = useRouter()
const rootRef = ref<HTMLElement>()
const keyword = ref('')
const hotKeywords = ref<string[]>([])

onMounted(async () => {
  try {
    hotKeywords.value = await portalApi.getHotKeywords()
  } catch {
    /* 热门词非关键数据，失败静默 */
  }
})

/** 热门词建议（输入过滤 + 未输入时展示全部） */
function querySearch(queryString: string, cb: (results: { value: string }[]) => void) {
  const kw = queryString.trim().toLowerCase()
  const results = kw
    ? hotKeywords.value.filter((k) => k.toLowerCase().includes(kw)).map((k) => ({ value: k }))
    : hotKeywords.value.map((k) => ({ value: k }))
  cb(results)
}

function doSearch(kw?: string) {
  const value = (kw ?? keyword.value).trim()
  if (!value) return
  router.push({ path: '/list', query: { keyword: value } })
}

function onSelect(item: Record<string, string>) {
  doSearch(item.value)
}

/** 供页头快捷键（Ctrl / ⌘ + K）聚焦搜索输入框 */
function focus() {
  rootRef.value?.querySelector('input')?.focus()
}

defineExpose({ focus })

/** 跳转 AI 搜索：固定本地平台引擎，带入关键词并自动发送，进入后展示最新回答 */
function goAiChat() {
  const value = keyword.value.trim()
  router.push({
    path: '/ai-chat',
    query: value
      ? { q: value, model: LOCAL_MODEL_ID, send: '1' }
      : { model: LOCAL_MODEL_ID },
  })
}
</script>

<template>
  <div ref="rootRef" class="search-bar" :class="`search-bar--${size}`" role="search">
    <div class="search-bar__inner">
      <label for="portal-search-input" class="sr-only">搜索招聘信息</label>
      <el-autocomplete
        id="portal-search-input"
        v-model="keyword"
        :fetch-suggestions="querySearch"
        :placeholder="placeholder"
        :size="size === 'large' ? 'large' : 'default'"
        :trigger-on-focus="true"
        clearable
        value-key="value"
        popper-class="search-bar__popper"
        aria-label="搜索招聘信息，输入可显示热门搜索词建议"
        @select="onSelect"
        @keyup.enter="doSearch()"
      >
        <template #prefix>
          <el-icon aria-hidden="true"><Search /></el-icon>
        </template>
        <template #default="{ item }">
          <span class="search-bar__suggestion">{{ item.value }}</span>
        </template>
      </el-autocomplete>
    </div>
    <button
      type="button"
      class="search-bar__submit"
      :class="{ 'search-bar__submit--text': size === 'large' }"
      aria-label="搜索"
      @click="doSearch()"
    >
      <el-icon :size="15" aria-hidden="true"><Search /></el-icon>
      <span v-if="size === 'large'">搜索</span>
    </button>
    <button
      v-if="ai"
      type="button"
      class="search-bar__ai"
      title="AI 搜索：用本地引擎检索平台职位"
      aria-label="AI 搜索，使用本地平台引擎检索职位"
      @click="goAiChat"
    >
      <el-icon :size="13" aria-hidden="true"><MagicStick /></el-icon>
      <span>AI</span>
    </button>
  </div>
</template>

<style scoped>
/* ---------------- 导航栏变体：一体化胶囊（输入 + 普通搜索 + AI 搜索） ---------------- */

.search-bar--default {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 3px 5px 3px 12px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 999px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.search-bar--default:hover {
  border-color: var(--fire-400);
}

.search-bar--default:focus-within {
  border-color: var(--fire-400);
  box-shadow: 0 0 0 3px rgb(234 129 56 / 0.1);
}

.search-bar--default .search-bar__inner {
  flex: 1;
  min-width: 0;
}

.search-bar--default .search-bar__inner :deep(.el-input__wrapper) {
  padding-left: 0;
  background: transparent;
  box-shadow: none;
}

/* AI 入口：火色胶囊 */
.search-bar--default .search-bar__ai {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 11px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--fire-600);
  background: var(--primary-light);
  border: 1px solid var(--fire-400);
  border-radius: 999px;
  cursor: pointer;
  transition: color 0.15s, background 0.15s, border-color 0.15s;
}

.search-bar--default .search-bar__ai:hover,
.search-bar--default .search-bar__ai:focus-visible {
  color: #fff;
  background: linear-gradient(135deg, var(--fire-400), var(--fire-600));
  border-color: transparent;
}

/* 搜索：圆形主色按钮 */
.search-bar--default .search-bar__submit {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: #fff;
  background: var(--fire-500);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: background 0.15s, transform 0.15s;
}

.search-bar--default .search-bar__submit:hover {
  background: var(--fire-600);
  transform: scale(1.05);
}

/* ---------------- 首页大尺寸变体：输入 + 文字搜索按钮 ---------------- */

.search-bar--large {
  display: flex;
  gap: 10px;
  width: 100%;
}

.search-bar--large .search-bar__inner {
  flex: 1;
}

.search-bar--large .search-bar__inner :deep(.el-input__wrapper),
.search-bar--large .search-bar__submit {
  height: 48px;
}

.search-bar--large .search-bar__submit--text {
  gap: 6px;
  padding: 0 24px;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  background: var(--fire-500);
  border: none;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background 0.15s, transform 0.15s;
}

.search-bar--large .search-bar__submit--text:hover {
  background: var(--fire-600);
  transform: translateY(-1px);
}

.search-bar__inner {
  min-width: 0;
}

.search-bar__inner :deep(.el-autocomplete) {
  width: 100%;
}

.search-bar__suggestion {
  font-size: 13px;
}
</style>
