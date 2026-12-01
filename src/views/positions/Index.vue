<script setup lang="ts">
/** 全部职位：轮播公告 + 五类入口卡片 + 各类最新列表（自首页迁移） */
import { onMounted, ref } from 'vue'
import { ArrowRight } from '@element-plus/icons-vue'
import InfoCard from '@/components/InfoCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { portalApi } from '@/api/portal'
import { INFO_TYPES } from '@/utils/infoTypes'
import type { HomeData } from '@/types/api'

const homeData = ref<HomeData | null>(null)
const loading = ref(true)
const loadError = ref('')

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
      <p class="positions-header__desc">按信息类型浏览最新招聘公告，点击类型卡片可直达对应筛选列表</p>
    </header>

    <div v-if="loadError" role="alert">
      <EmptyState :text="loadError" />
    </div>

    <template v-else>
      <!-- 轮播公告 -->
      <section class="panel positions-announcements" aria-labelledby="ann-title">
        <h2 id="ann-title" class="section-title">最新公告</h2>
        <el-carousel v-if="homeData?.announcements.length" height="150px" indicator-position="outside" arrow="hover">
          <el-carousel-item v-for="ann in homeData.announcements" :key="ann.id">
            <RouterLink :to="ann.linkUrl" class="announcement-card">
              <h3 class="announcement-card__title">{{ ann.title }}</h3>
              <p class="announcement-card__summary">{{ ann.summary }}</p>
            </RouterLink>
          </el-carousel-item>
        </el-carousel>
      </section>

      <!-- 五类入口卡片 -->
      <section class="positions-types" aria-labelledby="types-title">
        <h2 id="types-title" class="sr-only">按类型浏览</h2>
        <div class="positions-types__grid">
          <RouterLink v-for="t in INFO_TYPES" :key="t.value" :to="listLink(t.value)" class="type-card" :style="{ '--card-color': t.color }">
            <span class="type-card__name">{{ t.label }}</span>
            <span class="type-card__desc">{{ t.description }}</span>
            <el-icon class="type-card__arrow" aria-hidden="true"><ArrowRight /></el-icon>
          </RouterLink>
        </div>
      </section>

      <!-- 各类型最新列表 -->
      <div class="positions-latest">
        <section v-for="t in INFO_TYPES" :key="t.value" class="positions-latest__block" :aria-labelledby="`latest-${t.value}`">
          <div class="positions-latest__header">
            <h2 :id="`latest-${t.value}`" class="section-title" :style="{ color: t.color }">{{ t.label }}</h2>
            <RouterLink :to="listLink(t.value)" class="positions-latest__more">
              查看全部
              <el-icon :size="14" aria-hidden="true"><ArrowRight /></el-icon>
            </RouterLink>
          </div>
          <div v-if="homeData?.latest[t.value]?.length" class="positions-latest__grid">
            <InfoCard v-for="info in homeData.latest[t.value].slice(0, 4)" :key="info.id" :info="info" />
          </div>
          <EmptyState v-else text="该类型暂无已发布信息" />
        </section>
      </div>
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
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 14px;
}

.announcement-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100%;
  padding: 16px 24px;
  background: var(--primary-light);
  border-left: 3px solid var(--fire-400);
  border-radius: var(--radius-md);
}

.announcement-card__title {
  font-size: 16px;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.announcement-card__summary {
  color: var(--text-secondary);
  font-size: 13px;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.positions-types__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.type-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 18px;
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  border-left: 4px solid var(--card-color);
  transition: transform 0.2s, box-shadow 0.2s;
}

.type-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.type-card__name {
  font-size: 16px;
  font-weight: 600;
  color: var(--card-color);
}

.type-card__desc {
  font-size: 12px;
  color: var(--text-tertiary);
}

.type-card__arrow {
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-tertiary);
}

.positions-latest {
  margin-top: 28px;
}

.positions-latest__block {
  margin-bottom: 28px;
}

.positions-latest__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.positions-latest__header .section-title {
  padding-left: 10px;
  border-left: 4px solid currentColor;
  margin-bottom: 12px;
}

.positions-latest__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-secondary);
}

.positions-latest__more:hover {
  color: var(--primary);
}

.positions-latest__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

@media (min-width: 768px) {
  .positions-types__grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 992px) {
  .positions-types__grid {
    grid-template-columns: repeat(5, 1fr);
  }

  .positions-latest__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 575px) {
  .positions-types__grid,
  .positions-latest__grid {
    grid-template-columns: 1fr;
  }
}
</style>
