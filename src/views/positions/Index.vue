<script setup lang="ts">
/**
 * 全部职位：最新公告轮播 + 五大职位类型 Tab（切换查看各类最新列表）
 * 布局：公告区与 Tab 区纵向排布；桌面端公告区单卡放大、Tab 居中胶囊化
 */
import { computed, onMounted, ref } from 'vue'
import { ArrowRight } from '@element-plus/icons-vue'
import InfoCard from '@/components/InfoCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { portalApi } from '@/api/portal'
import { INFO_TYPES, typeInfo } from '@/utils/infoTypes'
import type { HomeData, InfoType } from '@/types/api'

const homeData = ref<HomeData | null>(null)
const loading = ref(true)
const loadError = ref('')

/** 当前选中的职位类型 Tab（默认第一个） */
const activeType = ref<InfoType>('institution')

const activeTypeInfo = computed(() => typeInfo(activeType.value))
const activeList = computed(() => homeData.value?.latest[activeType.value] ?? [])

onMounted(async () => {
  try {
    homeData.value = await portalApi.getHome()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '数据加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
})

function listLink(type: string) {
  return { path: '/list', query: { infoType: type } }
}
</script>

<template>
  <div class="page container positions-page">
    <header class="positions-header">
      <h1 class="page-title">全部职位</h1>
      <p class="positions-header__desc">最新公告与五大类型招聘信息，切换类型直达心仪岗位</p>
    </header>

    <div v-if="loadError" role="alert">
      <EmptyState :text="loadError" />
    </div>

    <template v-else>
      <!-- 最新公告轮播 -->
      <section class="positions-announcements" aria-labelledby="ann-title">
        <h2 id="ann-title" class="section-title">
          <span class="section-title__badge">公告</span>
          最新公告
        </h2>
        <el-carousel
          v-if="homeData?.announcements.length"
          height="176px"
          indicator-position="outside"
          arrow="hover"
          :interval="4500"
        >
          <el-carousel-item v-for="ann in homeData.announcements" :key="ann.id">
            <RouterLink :to="ann.linkUrl" class="announcement-card">
              <span class="announcement-card__tag" aria-hidden="true">平台公告</span>
              <h3 class="announcement-card__title">{{ ann.title }}</h3>
              <p class="announcement-card__summary">{{ ann.summary }}</p>
              <span class="announcement-card__cta">
                查看详情
                <el-icon :size="13" aria-hidden="true"><ArrowRight /></el-icon>
              </span>
            </RouterLink>
          </el-carousel-item>
        </el-carousel>
      </section>

      <!-- 五大职位类型 Tab -->
      <section class="positions-tabs-section" aria-label="按类型浏览职位">
        <el-tabs
          v-model="activeType"
          class="positions-tabs"
          :style="{ '--tab-active-color': activeTypeInfo.color }"
        >
          <el-tab-pane v-for="t in INFO_TYPES" :key="t.value" :name="t.value">
            <template #label>
              <span class="positions-tabs__label">
                {{ t.label }}
                <span v-if="homeData" class="positions-tabs__count">{{ homeData.typeCounts[t.value] }}</span>
              </span>
            </template>

            <div v-if="activeList.length" class="positions-tabs__grid">
              <InfoCard v-for="info in activeList.slice(0, 6)" :key="info.id" :info="info" />
            </div>
            <EmptyState v-else text="该类型暂无已发布信息" />

            <div v-if="activeList.length" class="positions-tabs__footer">
              <RouterLink :to="listLink(activeType)" class="positions-tabs__more">
                查看全部{{ activeTypeInfo.label }}信息
                <el-icon :size="14" aria-hidden="true"><ArrowRight /></el-icon>
              </RouterLink>
            </div>
          </el-tab-pane>
        </el-tabs>
      </section>
    </template>
  </div>
</template>

<style scoped>
.positions-header__desc {
  color: var(--text-secondary);
  font-size: 13px;
  margin: -12px 0 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 14px;
}

.section-title__badge {
  padding: 2px 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--fire-600);
  background: var(--primary-light);
  border-radius: 999px;
}

/* ---------- 最新公告轮播 ---------- */

.announcement-card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100%;
  padding: 18px 28px;
  background: var(--primary-light);
  border-left: 3px solid var(--fire-400);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.announcement-card__tag {
  position: absolute;
  top: 0;
  right: 0;
  padding: 3px 12px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  background: var(--fire-400);
  border-radius: 0 var(--radius-md) 0 var(--radius-md);
}

.announcement-card__title {
  font-size: 16px;
  color: var(--text-primary);
  margin-bottom: 8px;
  padding-right: 64px;
}

.announcement-card__summary {
  color: var(--text-secondary);
  font-size: 13px;
  margin: 0 0 10px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.announcement-card__cta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 500;
  color: var(--fire-600);
}

.announcement-card:hover .announcement-card__cta {
  color: var(--fire-500);
}

/* ---------- 五大职位 Tab ---------- */

.positions-tabs-section {
  margin-top: 28px;
}

.positions-tabs :deep(.el-tabs__nav-wrap)::after {
  display: none; /* 去掉 EP 默认底部分隔线 */
}

.positions-tabs :deep(.el-tabs__nav-scroll) {
  display: flex;
  justify-content: center;
}

.positions-tabs :deep(.el-tabs__header) {
  margin-bottom: 20px;
}

.positions-tabs :deep(.el-tabs__item) {
  font-size: 15px;
  color: var(--text-secondary);
  transition: color 0.2s, background 0.2s;
}

.positions-tabs :deep(.el-tabs__item:hover) {
  color: var(--fire-600);
}

.positions-tabs :deep(.el-tabs__item.is-active) {
  color: var(--tab-active-color, var(--fire-500));
  font-weight: 600;
}

/* 激活下划线跟随当前类型的语义色 */
.positions-tabs :deep(.el-tabs__active-bar) {
  background-color: var(--tab-active-color, var(--fire-500));
}

.positions-tabs__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.positions-tabs__count {
  padding: 0 8px;
  font-size: 11px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  color: var(--text-tertiary);
  background: var(--sand-100);
  border-radius: 999px;
}

.positions-tabs__item.is-active .positions-tabs__count,
.positions-tabs :deep(.el-tabs__item.is-active) .positions-tabs__count {
  color: var(--tab-active-color, var(--fire-500));
  background: var(--primary-light);
}

.positions-tabs__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  min-height: 240px;
}

.positions-tabs__footer {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

.positions-tabs__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 8px 20px;
  font-size: 13px;
  font-weight: 500;
  color: var(--fire-600);
  border: 1px solid var(--border-color);
  border-radius: 999px;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}

.positions-tabs__more:hover {
  color: var(--fire-500);
  background: var(--primary-light);
  border-color: var(--fire-400);
}

@media (min-width: 640px) {
  .positions-tabs__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1200px) {
  .positions-tabs__grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
