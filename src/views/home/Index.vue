<script setup lang="ts">
/** 首页：全局搜索 + 轮播公告 + 五类入口卡片 + 热门城市/全部省份 + 各类最新列表（方案 6.2） */
import { computed, onMounted, ref } from 'vue'
import { ArrowRight } from '@element-plus/icons-vue'
import SearchBar from '@/components/SearchBar.vue'
import InfoCard from '@/components/InfoCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { portalApi } from '@/api/portal'
import { useDictStore } from '@/stores/dict'
import { INFO_TYPES } from '@/utils/infoTypes'
import type { HomeData } from '@/types/api'

const dictStore = useDictStore()
const homeData = ref<HomeData | null>(null)
const loading = ref(true)
const loadError = ref('')

// 全部省份（地区树由页头预热，此处兜底确保加载）
const provinces = computed(() => dictStore.regionTree)

onMounted(async () => {
  void dictStore.ensureRegionTree()
  try {
    homeData.value = await portalApi.getHome()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '首页数据加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
})

function listLink(type: string) {
  return { path: '/list', query: { infoType: type } }
}
</script>

<template>
  <div class="page page--home">
    <!-- 搜索区（大、居中、热门词下拉） -->
    <section class="hero" aria-labelledby="hero-title">
      <div class="container hero__inner">
        <h1 id="hero-title" class="hero__title">全国招聘信息聚合</h1>
        <p class="hero__subtitle">事业编 · 国央企 · 公考 · 私企 · 外企，一站式检索报名截止提醒</p>
        <div class="hero__search">
          <SearchBar size="large" />
        </div>
        <ul v-if="homeData?.hotKeywords.length" class="hero__keywords" aria-label="热门搜索词">
          <li v-for="kw in homeData.hotKeywords.slice(0, 6)" :key="kw">
            <RouterLink :to="{ path: '/list', query: { keyword: kw } }">{{ kw }}</RouterLink>
          </li>
        </ul>
      </div>
    </section>

    <div v-if="loadError" class="container" role="alert">
      <EmptyState :text="loadError" />
    </div>

    <template v-else>
      <div class="container home-grid">
        <!-- 轮播公告 -->
        <section class="panel home-announcements" aria-labelledby="ann-title">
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
        <section class="home-types" aria-labelledby="types-title">
          <h2 id="types-title" class="sr-only">按类型浏览</h2>
          <div class="home-types__grid">
            <RouterLink v-for="t in INFO_TYPES" :key="t.value" :to="listLink(t.value)" class="type-card" :style="{ '--card-color': t.color }">
              <span class="type-card__name">{{ t.label }}</span>
              <span class="type-card__desc">{{ t.description }}</span>
              <el-icon class="type-card__arrow" aria-hidden="true"><ArrowRight /></el-icon>
            </RouterLink>
          </div>
        </section>

        <!-- 热门城市 + 全部省份 -->
        <section class="panel home-regions" aria-labelledby="regions-title">
          <h2 id="regions-title" class="section-title">热门城市</h2>
          <ul v-if="homeData?.hotCities.length" class="home-regions__list">
            <li v-for="city in homeData.hotCities" :key="city.cityId">
              <RouterLink :to="{ path: '/list', query: { cityId: city.cityId } }">
                {{ city.name.replace(/市$/, '') }}
                <span class="home-regions__count">{{ city.count }}</span>
              </RouterLink>
            </li>
          </ul>
          <p v-else class="home-regions__empty">暂无热门城市数据</p>

          <h2 class="section-title home-regions__sub">全部省份</h2>
          <ul class="home-regions__list home-regions__list--compact" aria-label="全部省份">
            <li v-for="province in provinces" :key="province.id">
              <RouterLink :to="{ path: '/list', query: { provinceId: province.id } }">
                {{ province.name.replace(/[省市]$/, '') }}
              </RouterLink>
            </li>
          </ul>
        </section>
      </div>

      <!-- 各类型最新列表 -->
      <div class="container home-latest">
        <section v-for="t in INFO_TYPES" :key="t.value" class="home-latest__block" :aria-labelledby="`latest-${t.value}`">
          <div class="home-latest__header">
            <h2 :id="`latest-${t.value}`" class="section-title" :style="{ color: t.color }">{{ t.label }}</h2>
            <RouterLink :to="listLink(t.value)" class="home-latest__more">
              查看全部
              <el-icon :size="14" aria-hidden="true"><ArrowRight /></el-icon>
            </RouterLink>
          </div>
          <div v-if="homeData?.latest[t.value]?.length" class="home-latest__grid">
            <InfoCard v-for="info in homeData.latest[t.value].slice(0, 4)" :key="info.id" :info="info" />
          </div>
          <EmptyState v-else text="该类型暂无已发布信息" />
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, var(--fire-400) 0%, var(--fire-500) 38%, var(--earth-500) 78%, var(--fire-700) 100%);
  color: #fff;
  padding: 56px 0 48px;
}

/* 装饰性光斑：右上暖光 + 左下暗色土斑，增强层次（纯装饰，不参与交互） */
.hero::before,
.hero::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.hero::before {
  top: -120px;
  right: -80px;
  width: 360px;
  height: 360px;
  background: radial-gradient(circle, rgb(255 244 230 / 0.18) 0%, rgb(255 244 230 / 0) 70%);
}

.hero::after {
  bottom: -140px;
  left: -60px;
  width: 320px;
  height: 320px;
  background: radial-gradient(circle, rgb(124 45 18 / 0.35) 0%, rgb(124 45 18 / 0) 70%);
}

.hero__inner {
  position: relative;
  z-index: 1;
  text-align: center;
  max-width: 720px;
}

.hero__title {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 2px;
  text-shadow: 0 2px 8px rgb(64 40 16 / 0.25);
}

.hero__subtitle {
  margin: 12px 0 28px;
  font-size: 15px;
  color: rgb(255 246 238 / 0.94);
}

.hero__search {
  max-width: 640px;
  margin: 0 auto;
}

.hero__keywords {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 16px;
  margin-top: 18px;
}

.hero__keywords a {
  color: rgb(255 244 230 / 0.92);
  font-size: 13px;
  padding: 2px 6px;
}

.hero__keywords a:hover {
  color: #fff;
  text-decoration: underline;
}

.home-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  margin-top: 24px;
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

.home-types__grid {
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

.home-regions__list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.home-regions__list a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  background: var(--bg-page);
  border-radius: 999px;
  color: var(--text-primary);
  font-size: 13px;
  transition: background 0.2s, color 0.2s;
}

.home-regions__list a:hover {
  background: var(--primary-light);
  color: var(--primary);
}

.home-regions__count {
  font-size: 12px;
  color: var(--text-tertiary);
}

.home-regions__empty {
  color: var(--text-tertiary);
  font-size: 13px;
  margin: 0;
}

.home-regions__sub {
  font-size: 15px;
  margin: 18px 0 10px;
  padding-top: 14px;
  border-top: 1px dashed var(--border-color);
}

/* 全部省份：更紧凑的弱化样式 */
.home-regions__list--compact {
  gap: 6px 8px;
}

.home-regions__list--compact a {
  padding: 3px 10px;
  font-size: 12px;
  color: var(--text-secondary);
  background: transparent;
  border: 1px solid var(--border-color);
}

.home-regions__list--compact a:hover {
  border-color: var(--fire-400);
}

.home-latest {
  margin-top: 28px;
}

.home-latest__block {
  margin-bottom: 28px;
}

.home-latest__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.home-latest__header .section-title {
  padding-left: 10px;
  border-left: 4px solid currentColor;
  margin-bottom: 12px;
}

.home-latest__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-secondary);
}

.home-latest__more:hover {
  color: var(--primary);
}

.home-latest__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

@media (min-width: 992px) {
  .home-grid {
    grid-template-columns: 2fr 1fr;
  }

  .home-types__grid {
    grid-template-columns: 1fr 1fr;
  }

  .home-announcements {
    order: 0;
  }

  .home-regions {
    grid-column: span 1;
  }
}

@media (max-width: 575px) {
  .home-types__grid,
  .home-latest__grid {
    grid-template-columns: 1fr;
  }

  .hero {
    padding: 40px 0 36px;
  }

  .hero__title {
    font-size: 24px;
  }
}
</style>
