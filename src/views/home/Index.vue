<script setup lang="ts">
/**
 * 首页：平台品牌页 —— 作用介绍 + 覆盖范围 + 平台能力 + 动效展示
 * 参考：字节跳动 / 阿里招聘官网的品牌首页形态
 * 动效：数字滚动计数、区块滚动显现、Hero 逐级入场、光斑漂浮（均尊重 prefers-reduced-motion）
 */
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ArrowRight, Calendar, Bell, ChatDotSquare } from '@element-plus/icons-vue'
import SearchBar from '@/components/SearchBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import { portalApi } from '@/api/portal'
import { INFO_TYPES } from '@/utils/infoTypes'
import { formatCount } from '@/utils/format'
import type { HomeData, PlatformStats } from '@/types/api'

const homeData = ref<HomeData | null>(null)
const loading = ref(true)
const loadError = ref('')

// 统计数字滚动展示（0 → 目标值）
const displayStats = reactive<PlatformStats>({ totalInfos: 0, provinces: 0, cities: 0, totalViews: 0 })
let statsRaf = 0

const scopeCards = [
  ...INFO_TYPES.map((t) => ({ ...t })),
]

const capabilityCards = [
  {
    icon: Calendar,
    title: '截止日历',
    desc: '月历视图直观呈现各地报名截止时间，避免错过重要报名节点',
    link: '/calendar',
    linkText: '查看日历',
  },
  {
    icon: Bell,
    title: '订阅提醒',
    desc: '按关注类型与地区订阅，报名截止前 N 天通过站内通知提醒你',
    link: '/user/subscription',
    linkText: '设置订阅',
  },
  {
    icon: ChatDotSquare,
    title: '纠错反馈',
    desc: '发现信息有误？一键反馈，平台核实后及时修正，保障信息准确',
    link: '/feedback',
    linkText: '提交反馈',
  },
]

function listLink(type: string) {
  return { path: '/list', query: { infoType: type } }
}

/** 数字滚动动画；用户偏好减弱动效时直接呈现最终值 */
function animateStats(target: PlatformStats) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced || !('requestAnimationFrame' in window)) {
    Object.assign(displayStats, target)
    return
  }
  const duration = 1200
  const start = performance.now()
  const keys = Object.keys(target) as (keyof PlatformStats)[]
  cancelAnimationFrame(statsRaf)
  const step = (now: number) => {
    const progress = Math.min((now - start) / duration, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    for (const key of keys) displayStats[key] = Math.round(target[key] * eased)
    if (progress < 1) statsRaf = requestAnimationFrame(step)
  }
  statsRaf = requestAnimationFrame(step)
}

/** 区块滚动显现：进入视口后添加 is-visible */
let revealObserver: IntersectionObserver | undefined

function setupReveal() {
  const els = document.querySelectorAll<HTMLElement>('.reveal')
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'))
    return
  }
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          revealObserver?.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.15 },
  )
  els.forEach((el) => revealObserver?.observe(el))
}

onMounted(async () => {
  try {
    homeData.value = await portalApi.getHome()
    animateStats(homeData.value.stats)
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '首页数据加载失败，请稍后重试'
  } finally {
    loading.value = false
    await nextTick()
    setupReveal()
  }
})

onBeforeUnmount(() => cancelAnimationFrame(statsRaf))
</script>

<template>
  <div class="page page--home">
    <!-- 品牌主视觉：标题 + 搜索 + 平台统计 -->
    <section class="hero" aria-labelledby="hero-title">
      <div class="container hero__inner">
        <h1 id="hero-title" class="hero__title">全国招聘信息聚合平台</h1>
        <p class="hero__subtitle">
          事业单位 · 国央企 · 公务员考试 · 私企 · 外企，五类信息一站式检索
          <br />
          报名截止随时掌握，不错过每一个机会
        </p>
        <div class="hero__search">
          <SearchBar size="large" />
        </div>
        <ul v-if="homeData?.hotKeywords.length" class="hero__keywords" aria-label="热门搜索词">
          <li v-for="kw in homeData.hotKeywords.slice(0, 6)" :key="kw">
            <RouterLink :to="{ path: '/list', query: { keyword: kw } }">{{ kw }}</RouterLink>
          </li>
        </ul>

        <!-- 平台统计（数字滚动） -->
        <dl v-if="homeData" class="hero__stats" aria-label="平台数据统计">
          <div class="hero__stat">
            <dt>信息总量</dt>
            <dd>{{ displayStats.totalInfos.toLocaleString() }}</dd>
          </div>
          <div class="hero__stat">
            <dt>覆盖省份</dt>
            <dd>{{ displayStats.provinces }}</dd>
          </div>
          <div class="hero__stat">
            <dt>覆盖城市</dt>
            <dd>{{ displayStats.cities }}</dd>
          </div>
          <div class="hero__stat">
            <dt>累计浏览</dt>
            <dd>{{ formatCount(displayStats.totalViews) }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <div v-if="loadError" class="container" role="alert">
      <EmptyState :text="loadError" />
    </div>

    <template v-else>
      <!-- 平台覆盖范围 -->
      <section class="container home-section reveal" aria-labelledby="scope-title">
        <header class="home-section__header">
          <h2 id="scope-title" class="home-section__title">覆盖五大信息来源</h2>
          <p class="home-section__desc">汇聚全国公开渠道发布的招聘公告，分类清晰、来源可溯</p>
        </header>
        <div class="scope-grid">
          <RouterLink
            v-for="t in scopeCards"
            :key="t.value"
            :to="listLink(t.value)"
            class="scope-card"
            :style="{ '--card-color': t.color }"
          >
            <span class="scope-card__dot" aria-hidden="true" />
            <div class="scope-card__body">
              <h3 class="scope-card__name">{{ t.label }}</h3>
              <p class="scope-card__desc">{{ t.description }}</p>
            </div>
            <span v-if="homeData" class="scope-card__count">{{ homeData.typeCounts[t.value] }} 条在招</span>
            <el-icon class="scope-card__arrow" aria-hidden="true"><ArrowRight /></el-icon>
          </RouterLink>
        </div>
      </section>

      <!-- 平台能力 -->
      <section class="container home-section home-section--tint reveal" aria-labelledby="ability-title">
        <header class="home-section__header">
          <h2 id="ability-title" class="home-section__title">不止于检索，更懂你的求职节奏</h2>
          <p class="home-section__desc">从查找、跟踪到纠错，覆盖求职信息管理全流程</p>
        </header>
        <div class="ability-grid">
          <article v-for="cap in capabilityCards" :key="cap.title" class="ability-card">
            <span class="ability-card__icon" aria-hidden="true">
              <el-icon :size="26"><component :is="cap.icon" /></el-icon>
            </span>
            <h3 class="ability-card__title">{{ cap.title }}</h3>
            <p class="ability-card__desc">{{ cap.desc }}</p>
            <RouterLink :to="cap.link" class="ability-card__link">
              {{ cap.linkText }}
              <el-icon :size="14" aria-hidden="true"><ArrowRight /></el-icon>
            </RouterLink>
          </article>
        </div>
      </section>

      <!-- 合规声明 -->
      <section class="container home-section reveal">
        <div class="compliance-strip">
          <span class="compliance-strip__badge">信息可信</span>
          <p>
            本平台信息转载自公开渠道并标注原文来源，无审核不发布；当前为演示环境，数据均带「示例：」前缀，请以官方原文为准。
          </p>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, var(--fire-400) 0%, var(--fire-500) 38%, var(--earth-500) 78%, var(--fire-700) 100%);
  color: #fff;
  padding: 72px 0 56px;
}

/* 装饰性光斑：漂浮动画增强「火」的动感（纯装饰，不参与交互） */
.hero::before,
.hero::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  will-change: transform;
}

.hero::before {
  top: -140px;
  right: -100px;
  width: 420px;
  height: 420px;
  background: radial-gradient(circle, rgb(255 244 230 / 0.2) 0%, rgb(255 244 230 / 0) 70%);
  animation: blob-float 9s ease-in-out infinite alternate;
}

.hero::after {
  bottom: -160px;
  left: -80px;
  width: 380px;
  height: 380px;
  background: radial-gradient(circle, rgb(124 45 18 / 0.4) 0%, rgb(124 45 18 / 0) 70%);
  animation: blob-float 12s ease-in-out infinite alternate-reverse;
}

@keyframes blob-float {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(-28px, 20px, 0); }
}

@keyframes hero-in {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: none; }
}

/* Hero 内容逐级入场 */
.hero__inner > * {
  animation: hero-in 0.7s var(--ease-out) backwards;
}

.hero__title { animation-delay: 0.05s; }
.hero__subtitle { animation-delay: 0.18s; }
.hero__search { animation-delay: 0.3s; }
.hero__keywords { animation-delay: 0.42s; }
.hero__stats { animation-delay: 0.54s; }

.hero__inner {
  position: relative;
  z-index: 1;
  text-align: center;
  max-width: 760px;
}

.hero__title {
  font-size: 34px;
  font-weight: 700;
  letter-spacing: 2px;
  text-shadow: 0 2px 8px rgb(64 40 16 / 0.25);
}

.hero__subtitle {
  margin: 14px 0 28px;
  font-size: 15px;
  line-height: 1.8;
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

/* 平台统计条 */
.hero__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  max-width: 640px;
  margin: 32px auto 0;
  padding: 20px 8px;
  background: rgb(255 255 255 / 0.12);
  border: 1px solid rgb(255 255 255 / 0.18);
  border-radius: var(--radius-lg);
  backdrop-filter: blur(4px);
}

.hero__stat {
  text-align: center;
}

.hero__stat dt {
  font-size: 12px;
  color: rgb(255 246 238 / 0.82);
  margin-bottom: 4px;
}

.hero__stat dd {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.5px;
}

/* 通用区块 */
.home-section {
  margin-top: 32px;
}

.home-section--tint {
  background: linear-gradient(180deg, var(--sand-100), transparent);
  border-radius: var(--radius-lg);
  padding: 32px 24px;
}

.home-section__header {
  text-align: center;
  margin-bottom: 24px;
}

.home-section__title {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-primary);
}

.home-section__desc {
  margin-top: 8px;
  color: var(--text-secondary);
  font-size: 14px;
}

/* 滚动显现 */
.reveal {
  opacity: 0;
  transform: translateY(24px);
  transition: opacity 0.6s var(--ease-out), transform 0.6s var(--ease-out);
}

.reveal.is-visible {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .reveal {
    opacity: 1;
    transform: none;
    transition: none;
  }

  .hero__inner > * {
    animation: none;
  }

  .hero::before,
  .hero::after {
    animation: none;
  }
}

/* 覆盖范围卡片 */
.scope-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.scope-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: transform 0.2s, box-shadow 0.2s;
}

.scope-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.scope-card__dot {
  flex-shrink: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--card-color);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--card-color) 15%, transparent);
}

@supports not (background: color-mix(in srgb, red 10%, white)) {
  .scope-card__dot {
    box-shadow: none;
  }
}

.scope-card__body {
  flex: 1;
  min-width: 0;
}

.scope-card__name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.scope-card__desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-tertiary);
}

.scope-card__count {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--fire-600);
  background: var(--primary-light);
  padding: 2px 10px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}

.scope-card__arrow {
  flex-shrink: 0;
  color: var(--text-tertiary);
}

/* 平台能力卡片 */
.ability-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

.ability-card {
  display: flex;
  flex-direction: column;
  padding: 24px;
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: transform 0.2s, box-shadow 0.2s;
}

.ability-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-md);
}

.ability-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-lg);
  background: var(--primary-light);
  color: var(--fire-500);
  margin-bottom: 14px;
}

.ability-card__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.ability-card__desc {
  margin: 8px 0 14px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.7;
  flex: 1;
}

.ability-card__link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 500;
  color: var(--fire-600);
}

.ability-card__link:hover {
  color: var(--fire-500);
}

/* 合规声明条 */
.compliance-strip {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  background: var(--bg-card);
  border: 1px dashed var(--sand-200);
  border-radius: var(--radius-lg);
}

.compliance-strip__badge {
  flex-shrink: 0;
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--fire-600);
  background: var(--primary-light);
  border-radius: 999px;
}

.compliance-strip p {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.7;
}

@media (min-width: 640px) {
  .scope-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .ability-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 992px) {
  .scope-grid {
    grid-template-columns: repeat(5, 1fr);
  }
}

@media (max-width: 575px) {
  .hero {
    padding: 56px 0 44px;
  }

  .hero__title {
    font-size: 26px;
  }

  .hero__stats {
    grid-template-columns: repeat(2, 1fr);
    gap: 16px 8px;
  }
}
</style>
