<script setup lang="ts">
/** 全局搜索框：热门关键词建议 + 回车跳列表页（方案 6.2） */
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import { portalApi } from '@/api/portal'

withDefaults(defineProps<{ size?: 'large' | 'default'; placeholder?: string }>(), {
  size: 'default',
  placeholder: '搜索公告标题、单位、岗位关键词',
})

const router = useRouter()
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
</script>

<template>
  <div class="search-bar" :class="`search-bar--${size}`" role="search">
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
    <el-button type="primary" :size="size === 'large' ? 'large' : 'default'" @click="doSearch()">搜索</el-button>
  </div>
</template>

<style scoped>
.search-bar {
  display: flex;
  gap: 10px;
  width: 100%;
}

.search-bar--large .search-bar__inner {
  flex: 1;
}

.search-bar--large .search-bar__inner :deep(.el-input__wrapper),
.search-bar--large .el-button {
  height: 48px;
  font-size: 15px;
}

.search-bar__inner {
  flex: 1;
  min-width: 0;
}

.search-bar__inner :deep(.el-autocomplete) {
  width: 100%;
}

.search-bar__suggestion {
  font-size: 13px;
}
</style>
