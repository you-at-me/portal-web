<script setup lang="ts">
/** 详情页：公告全文 + 报名信息 + 收藏 + 纠错反馈 + 相关推荐（方案 6.2） */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Star, StarFilled, Link, Document } from '@element-plus/icons-vue'
import TypeTag from '@/components/TypeTag.vue'
import CountdownTag from '@/components/CountdownTag.vue'
import EmptyState from '@/components/EmptyState.vue'
import { portalApi } from '@/api/portal'
import { useDictStore } from '@/stores/dict'
import { useFavorite } from '@/composables/useFavorite'
import { useUserStore } from '@/stores/user'
import { formatSalary, formatDate, formatDateTime, deadlineStatus } from '@/utils/format'
import { typeInfo } from '@/utils/infoTypes'
import type { RecruitmentInfo } from '@/types/api'

const route = useRoute()
const router = useRouter()
const dictStore = useDictStore()
const userStore = useUserStore()

const infoId = Number(route.params.id)
const info = ref<RecruitmentInfo | null>(null)
const related = ref<RecruitmentInfo[]>([])
const loading = ref(true)
const notFound = ref(false)

const { favorited, submitting, toggle } = useFavorite(infoId)

const infoTypeMeta = computed(() => (info.value ? typeInfo(info.value.infoType) : null))

const registerState = computed(() => {
  if (!info.value?.registerEnd) return null
  const status = deadlineStatus(info.value.registerEnd)
  if (status === 'ended') return { label: '已截止', type: 'info' as const }
  if (!info.value.registerStart || new Date() < new Date(info.value.registerStart)) {
    return { label: '未开始', type: 'warning' as const }
  }
  return { label: '报名进行中', type: 'success' as const }
})

const defaultDescription = document.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''

function setMetaDescription(content: string) {
  const meta = document.querySelector('meta[name="description"]')
  if (meta) meta.setAttribute('content', content)
}

/** 详情页动态标题 / 描述：提升分享卡片与搜索收录信息质量 */
function applyPageMeta(item: RecruitmentInfo) {
  document.title = `${item.title} - 职智通`
  const plain = item.content
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110)
  const metaParts = [item.companyName, item.positionName, plain].filter(Boolean)
  setMetaDescription(metaParts.join(' · '))
}

onBeforeUnmount(() => {
  if (defaultDescription) setMetaDescription(defaultDescription)
})

onMounted(async () => {
  try {
    info.value = await portalApi.getInfoById(infoId)
    applyPageMeta(info.value)
    // 地区树可能未预热（直接访问详情页），加载后供右侧栏展示地区
    void dictStore.ensureRegionTree()
    related.value = await portalApi.getRelated(infoId)
  } catch (err) {
    // 仅 PUBLISHED 可见，否则 404（无审核不发布红线的前端兜底提示）
    if (err instanceof Error && (err as Error & { code?: number }).code === 404) {
      notFound.value = true
    } else {
      ElMessage.error(err instanceof Error ? err.message : '详情加载失败')
      notFound.value = true
    }
  } finally {
    loading.value = false
  }
})

async function handleFavorite() {
  if (!info.value) return
  if (!userStore.isLoggedIn) {
    await router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  await toggle(info.value.id)
}
</script>

<template>
  <div class="page container">
    <nav class="detail-breadcrumb" aria-label="面包屑">
      <el-breadcrumb separator="/">
        <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
        <el-breadcrumb-item :to="{ path: '/list' }">招聘信息</el-breadcrumb-item>
        <el-breadcrumb-item>公告详情</el-breadcrumb-item>
      </el-breadcrumb>
    </nav>

    <div v-if="loading" class="detail-loading" v-loading="true" />

    <EmptyState v-else-if="notFound || !info" text="该信息不存在或未发布">
      <el-button type="primary" @click="router.push('/list')">返回信息列表</el-button>
    </EmptyState>

    <div v-else class="detail-layout">
      <!-- 主内容 -->
      <article class="panel detail-article">
        <header class="detail-article__header">
          <h1 class="detail-article__title">{{ info.title }}</h1>
          <div class="detail-article__meta">
            <span class="detail-article__meta-item">
              <el-icon :size="14" aria-hidden="true"><Document /></el-icon>
              {{ formatDateTime(info.publishTime) }} 发布
            </span>
            <span class="detail-article__meta-item">{{ info.viewCount }} 次浏览</span>
            <span class="detail-article__meta-item">{{ info.favoriteCount }} 人收藏</span>
          </div>
        </header>

        <!-- 关键信息栏 -->
        <dl class="detail-facts">
          <div class="detail-facts__item">
            <dt>信息类型</dt>
            <dd><TypeTag :type="info.infoType" /></dd>
          </div>
          <div class="detail-facts__item">
            <dt>招聘单位</dt>
            <dd>{{ info.companyName }}</dd>
          </div>
          <div v-if="info.positionName" class="detail-facts__item">
            <dt>岗位名称</dt>
            <dd>{{ info.positionName }}</dd>
          </div>
          <div class="detail-facts__item">
            <dt>工作地区</dt>
            <dd>{{ dictStore.regionLabel(info.cityId ?? info.provinceId) || '不限' }}</dd>
          </div>
          <div v-if="info.headcount" class="detail-facts__item">
            <dt>招聘人数</dt>
            <dd>{{ info.headcount }} 人</dd>
          </div>
          <div v-if="info.education" class="detail-facts__item">
            <dt>学历要求</dt>
            <dd>{{ info.education }} 及以上</dd>
          </div>
          <div class="detail-facts__item">
            <dt>薪资待遇</dt>
            <dd class="detail-facts__salary">{{ formatSalary(info.salaryMin, info.salaryMax) }}</dd>
          </div>
          <div class="detail-facts__item">
            <dt>报名时间</dt>
            <dd>
              {{ formatDate(info.registerStart) }} 至 {{ formatDate(info.registerEnd) }}
              <el-tag v-if="registerState" :type="registerState.type" size="small" class="detail-facts__state">
                {{ registerState.label }}
              </el-tag>
              <CountdownTag :register-end="info.registerEnd" />
            </dd>
          </div>
          <div v-if="info.examTime" class="detail-facts__item">
            <dt>考试时间</dt>
            <dd>{{ formatDate(info.examTime) }}</dd>
          </div>
        </dl>

        <!-- 公告全文（后端已 HTML 白名单过滤；Mock 数据为受控生成内容） -->
        <section class="article-content" aria-label="公告全文" v-html="info.content" />

        <!-- 报名与来源链接 -->
        <div class="detail-links">
          <el-button v-if="info.applyUrl" type="primary" size="large" tag="a" :href="info.applyUrl" target="_blank" rel="noopener noreferrer">
            <el-icon :size="16" aria-hidden="true"><Link /></el-icon>
            报名入口
          </el-button>
          <span v-if="info.sourceUrl" class="detail-links__source">
            原文来源：
            <a :href="info.sourceUrl" target="_blank" rel="noopener noreferrer">{{ info.sourceUrl }}</a>
          </span>
        </div>
      </article>

      <!-- 右侧栏 -->
      <aside class="detail-aside">
        <div class="panel detail-aside__actions">
          <el-button
            :type="favorited ? 'warning' : 'primary'"
            size="large"
            class="detail-aside__fav-btn"
            :loading="submitting"
            @click="handleFavorite"
          >
            <el-icon :size="16" aria-hidden="true">
              <StarFilled v-if="favorited" />
              <Star v-else />
            </el-icon>
            {{ favorited ? '已收藏' : '收藏' }}
          </el-button>
          <el-button size="large" plain tag="RouterLink" to="/feedback">
            纠错反馈
          </el-button>
          <p v-if="infoTypeMeta" class="detail-aside__type-hint">
            <span class="dot" :style="{ background: infoTypeMeta.color }" aria-hidden="true" />
            {{ infoTypeMeta.label }} · {{ infoTypeMeta.description }}
          </p>
        </div>

        <div class="panel detail-related">
          <h2 class="detail-related__title">相关推荐</h2>
          <ul v-if="related.length" class="detail-related__list">
            <li v-for="item in related" :key="item.id">
              <RouterLink :to="`/info/${item.id}`">{{ item.title }}</RouterLink>
              <CountdownTag :register-end="item.registerEnd" />
            </li>
          </ul>
          <p v-else class="detail-related__empty">暂无同类型同地区信息</p>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.detail-breadcrumb {
  margin-bottom: 16px;
}

.detail-loading {
  min-height: 300px;
}

.detail-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  align-items: start;
}

.detail-article__title {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.5;
}

.detail-article__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 12px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border-color);
}

.detail-article__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-tertiary);
  font-size: 13px;
}

.detail-facts {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px 24px;
  margin: 16px 0;
  padding: 16px;
  background: var(--bg-page);
  border-radius: var(--radius-md);
}

.detail-facts__item dt {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-bottom: 4px;
}

.detail-facts__item dd {
  margin: 0;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.detail-facts__salary {
  color: var(--danger);
  font-weight: 600;
}

.detail-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border-color);
}

.detail-links__source {
  font-size: 13px;
  color: var(--text-secondary);
  word-break: break-all;
}

.detail-related__title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
}

.detail-related__list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px dashed var(--border-color);
}

.detail-related__list li:last-child {
  border-bottom: none;
}

.detail-related__list a {
  color: var(--text-primary);
  font-size: 13px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.detail-related__list a:hover {
  color: var(--primary);
}

.detail-related__empty {
  color: var(--text-tertiary);
  font-size: 13px;
  margin: 0;
}

.detail-aside__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-aside__fav-btn,
.detail-aside__actions .el-button {
  width: 100%;
  /* 覆盖 EP 相邻按钮的 margin-left，保证两枚按钮左右边缘严格对齐 */
  margin-left: 0;
  box-sizing: border-box;
}

.detail-aside__type-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-tertiary);
  margin: 4px 0 0;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.detail-aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (min-width: 992px) {
  .detail-layout {
    grid-template-columns: 1fr 300px;
  }
}

@media (max-width: 575px) {
  .detail-article__title {
    font-size: 19px;
  }

  .detail-facts {
    grid-template-columns: 1fr;
    gap: 10px;
  }
}
</style>
