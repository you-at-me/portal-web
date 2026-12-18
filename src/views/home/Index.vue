<script setup lang="ts">
/**
 * 首页：平台品牌页 —— 作用介绍 + 覆盖范围 + 平台能力 + 动效展示
 * 主视觉参考阿里 / 字节招聘官网：浅色暖调底 + 柔和光斑 + 浮动信息卡插画
 * 动效：数字滚动计数、区块滚动显现、Hero 逐级入场、卡片漂浮（均尊重 prefers-reduced-motion）
 */
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ArrowRight, Calendar, Bell, ChatDotSquare, MagicStick } from '@element-plus/icons-vue'
import SearchBar from '@/components/SearchBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import { portalApi } from '@/api/portal'
import { INFO_TYPES } from '@/utils/infoTypes'
import { formatCount } from '@/utils/format'
import type { HomeData, PlatformStats } from '@/types/api'

const homeData = ref<HomeData | null>(null)
const loading = ref(true)
const loadError = ref('')

// 统计数字滚动展示（0 → 目标值）；滚动到数据带时才触发
const displayStats = reactive<PlatformStats>({ totalInfos: 0, provinces: 0, cities: 0, totalViews: 0 })
const statsTarget = ref<PlatformStats | null>(null)
let statsRaf = 0
let statsAnimated = false

const scopeCards = [...INFO_TYPES.map((t) => ({ ...t }))]

const capabilityCards = [
  {
    icon: MagicStick,
    title: 'AI Chat',
    desc: '不止找岗位：求职政策、行业趋势、简历面试、职场常识随时聊；还能检索平台在招职位、看图识别公告截图',
    link: '/ai-chat',
    linkText: '开始对话',
  },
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
  if (statsAnimated) return
  statsAnimated = true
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
    // 无观察器时直接呈现统计数据
    if (statsTarget.value) animateStats(statsTarget.value)
    return
  }
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          // 数据带进入视口时触发数字滚动
          if (entry.target.classList.contains('reveal--stats') && statsTarget.value) {
            animateStats(statsTarget.value)
          }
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
    // 仅记录目标值，待数据带滚动进入视口时再触发计数动画
    statsTarget.value = homeData.value.stats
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
    <!-- 品牌主视觉：浅色暖调底 + 柔和光斑 + 浮动信息卡插画 -->
    <section class="hero" aria-labelledby="hero-title">
      <span class="hero__glow hero__glow--a" aria-hidden="true" />
      <span class="hero__glow hero__glow--b" aria-hidden="true" />
      <span class="hero__pattern" aria-hidden="true" />

      <div class="container hero__inner">
        <div class="hero__content">
          <h1 id="hero-title" class="hero__title">
            全国招聘信息，<span class="hero__title-accent">一站聚合</span>
          </h1>
          <p class="hero__subtitle">
            事业单位 · 国央企 · 公务员考试 · 私企 · 外企，信息一站式检索，报名截止随时掌握
          </p>
          <div class="hero__search">
            <SearchBar size="large" />
          </div>
        </div>

        <!-- 装饰性浮动信息卡（纯 CSS 插画，无图片请求，不参与交互） -->
        <div class="hero__visual" aria-hidden="true">
          <div class="float-card float-card--notice">
            <div class="float-card__head">
              <span class="float-card__dot" />
              <span class="float-card__title">最新公告</span>
              <span class="float-card__chip">事业编</span>
            </div>
            <span class="float-card__bar" style="width: 88%" />
            <span class="float-card__bar" style="width: 62%" />
          </div>

          <div class="float-card float-card--calendar">
            <div class="float-card__head">
              <span class="float-card__dot" />
              <span class="float-card__title">报名截止日历</span>
            </div>
            <div class="float-card__grid">
              <span v-for="n in 21" :key="n" class="float-card__cell" :class="{ 'is-hot': [3, 8, 15].includes(n) }" />
            </div>
          </div>

          <div class="float-card float-card--subscribe">
            <div class="float-card__head">
              <span class="float-card__dot" />
              <span class="float-card__title">截止提醒</span>
            </div>
            <span class="float-card__bar" style="width: 74%" />
            <span class="float-card__pill">提前 3 天通知</span>
          </div>
        </div>
      </div>
    </section>

    <div v-if="loadError" class="container" role="alert">
      <EmptyState :text="loadError" />
    </div>

    <template v-else>
      <!-- 平台数据带（滚动到此处触发数字滚动） -->
      <section class="container stats-band reveal reveal--stats" aria-label="平台数据统计">
        <dl class="stats-band__grid">
          <div class="stats-band__item">
            <dt>信息总量</dt>
            <dd>{{ displayStats.totalInfos.toLocaleString() }}</dd>
          </div>
          <div class="stats-band__item">
            <dt>覆盖省份</dt>
            <dd>{{ displayStats.provinces }}</dd>
          </div>
          <div class="stats-band__item">
            <dt>覆盖城市</dt>
            <dd>{{ displayStats.cities }}</dd>
          </div>
          <div class="stats-band__item">
            <dt>累计浏览</dt>
            <dd>{{ formatCount(displayStats.totalViews) }}</dd>
          </div>
        </dl>
      </section>

      <!-- 热门搜索词 -->
      <section v-if="homeData?.hotKeywords.length" class="container keyword-strip reveal" aria-label="热门搜索词">
        <span class="keyword-strip__label">热门搜索</span>
        <ul class="keyword-strip__chips">
          <li v-for="(kw, index) in homeData.hotKeywords.slice(0, 10)" :key="kw"
            :style="{ '--stagger-delay': `${Math.min(index, 9) * 40}ms` }">
            <RouterLink :to="{ path: '/list', query: { keyword: kw } }">{{ kw }}</RouterLink>
          </li>
        </ul>
      </section>

      <!-- 平台覆盖范围 -->
      <section class="container home-section reveal" aria-labelledby="scope-title">
        <header class="home-section__header">
          <h2 id="scope-title" class="home-section__title">覆盖五大信息来源</h2>
          <p class="home-section__desc">汇聚全国公开渠道发布的招聘公告，分类清晰、来源可溯</p>
        </header>
        <div class="scope-grid">
          <RouterLink v-for="t in scopeCards" :key="t.value" :to="listLink(t.value)" class="scope-card"
            :style="{ '--card-color': t.color }">
            <span class="scope-card__dot" aria-hidden="true" />
            <div class="scope-card__body">
              <h3 class="scope-card__name">{{ t.label }}</h3>
              <p class="scope-card__desc">{{ t.description }}</p>
            </div>
            <span v-if="homeData" class="scope-card__count">{{ homeData.typeCounts[t.value] }} 条在招</span>
            <el-icon class="scope-card__arrow" aria-hidden="true">
              <ArrowRight />
            </el-icon>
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
              <el-icon :size="26">
                <component :is="cap.icon" />
              </el-icon>
            </span>
            <h3 class="ability-card__title">{{ cap.title }}</h3>
            <p class="ability-card__desc">{{ cap.desc }}</p>
            <RouterLink :to="cap.link" class="ability-card__link">
              {{ cap.linkText }}
              <el-icon :size="14" aria-hidden="true">
                <ArrowRight />
              </el-icon>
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
/* ---------------- Hero：浅色暖调主视觉 ---------------- */

.hero {
  position: relative;
  overflow: hidden;
  background: linear-gradient(180deg, #fffdf9 0%, #fff4e8 100%);
  padding: 64px 0 72px;
  /* 底部留白供数据带上浮压边 */
  border-bottom: 1px solid var(--sand-200);
}

/* 柔和光斑：右上火色、左下土色，缓慢漂浮 */
.hero__glow {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  will-change: transform;
}

.hero__glow--a {
  top: -180px;
  right: -120px;
  width: 560px;
  height: 560px;
  background: radial-gradient(circle, rgb(232 89 12 / 0.2) 0%, rgb(232 89 12 / 0) 70%);
  animation: blob-float 10s ease-in-out infinite alternate;
}

.hero__glow--b {
  bottom: -220px;
  left: -140px;
  width: 520px;
  height: 520px;
  background: radial-gradient(circle, rgb(161 98 7 / 0.16) 0%, rgb(161 98 7 / 0) 70%);
  animation: blob-float 13s ease-in-out infinite alternate-reverse;
}

/* 点阵纹理：营造产品级质感，底部渐隐 */
.hero__pattern {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgb(194 65 12 / 0.11) 1px, transparent 1px);
  background-size: 24px 24px;
  -webkit-mask-image: linear-gradient(180deg, rgb(0 0 0 / 0.9) 0%, transparent 78%);
  mask-image: linear-gradient(180deg, rgb(0 0 0 / 0.9) 0%, transparent 78%);
  pointer-events: none;
}

@keyframes blob-float {
  from {
    transform: translate3d(0, 0, 0);
  }

  to {
    transform: translate3d(-28px, 20px, 0);
  }
}

@keyframes hero-in {
  from {
    opacity: 0;
    transform: translateY(20px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes card-float {
  from {
    transform: translate3d(0, 0, 0);
  }

  to {
    transform: translate3d(0, -10px, 0);
  }
}

.hero__inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr;
  gap: 40px;
  align-items: center;
}

.hero__content>* {
  animation: hero-in 0.7s var(--ease-out) backwards;
}

.hero__title {
  animation-delay: 0.12s;
}

.hero__subtitle {
  animation-delay: 0.22s;
}

.hero__search {
  animation-delay: 0.32s;
}

.hero__title {
  font-size: 40px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--text-primary);
}

.hero__title-accent {
  background: linear-gradient(120deg, var(--fire-400) 10%, var(--earth-500) 90%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

@supports not ((-webkit-background-clip: text) or (background-clip: text)) {
  .hero__title-accent {
    background: none;
    color: var(--fire-600);
  }
}

.hero__subtitle {
  margin: 16px 0 28px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-secondary);
  max-width: 560px;
}

.hero__search {
  max-width: 620px;
}

.hero__search :deep(.el-input__wrapper) {
  background: #fff;
  box-shadow: 0 6px 20px rgb(64 40 16 / 0.08);
}

/* ---------------- 平台数据带（上浮压住 Hero 底边的悬浮卡） ---------------- */

/* 首页顶部不留白，让数据带与 Hero 无缝层叠 */
.page--home {
  padding-top: 0;
}

.stats-band {
  position: relative;
  z-index: 1;
  margin-top: -44px;
}

.stats-band__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin: 0;
  padding: 28px 16px;
  background: var(--bg-card);
  border: 1px solid var(--sand-200);
  border-radius: var(--radius-lg);
  box-shadow: 0 12px 32px rgb(64 40 16 / 0.1);
}

.stats-band__item {
  text-align: center;
  position: relative;
}

/* 分隔竖线：仅桌面端四列布局显示（移动端两列换行后不适用） */
@media (min-width: 640px) {
  .stats-band__item+.stats-band__item::before {
    content: '';
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    height: 28px;
    width: 1px;
    background: var(--sand-200);
  }
}

.stats-band__item dt {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-bottom: 6px;
}

.stats-band__item dd {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  color: var(--fire-600);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.5px;
}

/* ---------------- 热门搜索词条（轻量行内布局，无外框） ---------------- */

.keyword-strip {
  display: flex;
  align-items: baseline;
  gap: 8px 16px;
  margin-top: 24px;
  padding: 0 4px;
  flex-wrap: wrap;
}

.keyword-strip__label {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.keyword-strip__label::before {
  content: '';
  width: 4px;
  height: 14px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--fire-400), var(--earth-500));
}

.keyword-strip__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
}

.keyword-strip__chips li {
  /* 随区块显现逐个错开入场（reduced-motion 时由全局规则禁用过渡） */
  opacity: 0;
  transform: translateY(8px);
  transition: opacity 0.4s var(--ease-out) var(--stagger-delay), transform 0.4s var(--ease-out) var(--stagger-delay);
}

.keyword-strip.is-visible .keyword-strip__chips li {
  opacity: 1;
  transform: none;
}

.keyword-strip__chips a {
  display: inline-block;
  padding: 5px 16px;
  font-size: 13px;
  color: var(--text-secondary);
  background: var(--bg-card);
  border: 1px solid var(--sand-200);
  border-radius: 999px;
  transition: color 0.2s, background 0.2s, border-color 0.2s, transform 0.2s, box-shadow 0.2s;
}

.keyword-strip__chips a:hover {
  color: var(--fire-600);
  background: var(--primary-light);
  border-color: var(--fire-400);
  transform: translateY(-1px);
  box-shadow: var(--shadow-sm);
}

/* ---------------- 浮动信息卡插画 ---------------- */

.hero__visual {
  position: relative;
  min-height: 300px;
  display: none;
}

.float-card {
  position: absolute;
  width: 240px;
  padding: 16px;
  background: #fff;
  border: 1px solid var(--sand-200);
  border-radius: var(--radius-lg);
  box-shadow: 0 12px 32px rgb(64 40 16 / 0.1);
}

.float-card--notice {
  top: 0;
  left: 8%;
  animation: card-float 6s ease-in-out infinite alternate;
}

.float-card--calendar {
  top: 96px;
  right: 0;
  animation: card-float 7.5s ease-in-out 0.6s infinite alternate;
}

.float-card--subscribe {
  bottom: 0;
  left: 20%;
  animation: card-float 8.5s ease-in-out 1.2s infinite alternate;
}

.float-card__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
}

.float-card__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--fire-400);
}

.float-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.float-card__chip {
  margin-left: auto;
  padding: 1px 8px;
  font-size: 11px;
  color: var(--type-institution);
  background: color-mix(in srgb, var(--type-institution) 10%, #fff);
  border-radius: 999px;
}

.float-card__bar {
  display: block;
  height: 8px;
  margin-top: 8px;
  background: var(--sand-100);
  border-radius: 999px;
}

.float-card__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}

.float-card__cell {
  height: 18px;
  border-radius: 4px;
  background: var(--sand-100);
}

.float-card__cell.is-hot {
  background: linear-gradient(135deg, var(--fire-400), var(--earth-500));
}

.float-card__pill {
  display: inline-block;
  margin-top: 12px;
  padding: 3px 12px;
  font-size: 12px;
  color: var(--fire-600);
  background: var(--primary-light);
  border-radius: 999px;
}

/* ---------------- 通用区块 ---------------- */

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

  .hero__content>*,
  .hero__glow,
  .float-card {
    animation: none;
  }
}

/* ---------------- 覆盖范围卡片 ---------------- */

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

/* ---------------- 平台能力卡片 ---------------- */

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

/* ---------------- 合规声明条 ---------------- */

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

/* ---------------- 响应式 ---------------- */

@media (min-width: 640px) {
  .scope-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .ability-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 992px) {
  .hero__inner {
    grid-template-columns: 1.1fr 0.9fr;
    gap: 48px;
  }

  .hero__visual {
    display: block;
  }

  .scope-grid {
    grid-template-columns: repeat(5, 1fr);
  }

  .ability-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (max-width: 575px) {
  .hero {
    padding: 48px 0 40px;
  }

  .hero__title {
    font-size: 28px;
  }

  .hero__stats {
    grid-template-columns: repeat(2, 1fr);
    gap: 16px 8px;
  }
}
</style>
