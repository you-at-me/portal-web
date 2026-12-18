<script setup lang="ts">
/** 列表页：类型 Tab + 地区联动 + 时间区间 + 学历 + 关键词 + 排序 + 分页（方案 6.2） */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Refresh } from '@element-plus/icons-vue'
import InfoCard from '@/components/InfoCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import RegionCascader from '@/components/RegionCascader.vue'
import { portalApi } from '@/api/portal'
import { EDUCATION_OPTIONS } from '@/data/dicts'
import { INFO_TYPES } from '@/utils/infoTypes'
import type { HotCity, InfoQuery, PageResult, RecruitmentInfo } from '@/types/api'

const route = useRoute()
const router = useRouter()
const educationOptions = EDUCATION_OPTIONS

const loading = ref(true)
const loadError = ref('')
const pageData = ref<PageResult<RecruitmentInfo>>({ list: [], total: 0, pageNo: 1, pageSize: 10 })

// 热门城市快捷筛选（自首页迁移至此，单选勾选语义）
const hotCities = ref<HotCity[]>([])

// 筛选状态（与 URL query 双向同步，支持分享/回退）
const SORTS = ['newest', 'hottest', 'deadline']

function queryString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

const initialPublishStart = queryString(route.query.publishStart)
const initialPublishEnd = queryString(route.query.publishEnd)
const initialDeadlineStart = queryString(route.query.deadlineStart)
const initialDeadlineEnd = queryString(route.query.deadlineEnd)
const initialSort = queryString(route.query.sort)

const filters = reactive({
  infoType: queryString(route.query.infoType),
  keyword: queryString(route.query.keyword),
  provinceId: route.query.provinceId ? Number(route.query.provinceId) : null,
  cityId: route.query.cityId ? Number(route.query.cityId) : null,
  education: queryString(route.query.education),
  publishRange: initialPublishStart && initialPublishEnd ? [initialPublishStart, initialPublishEnd] : ([] as string[]),
  deadlineRange: initialDeadlineStart && initialDeadlineEnd ? [initialDeadlineStart, initialDeadlineEnd] : ([] as string[]),
  sort: SORTS.includes(initialSort) ? initialSort : 'newest',
})

const pageNo = ref(Number(route.query.pageNo) || 1)
const pageSize = ref(10)

const regionModel = computed({
  get: () => ({ provinceId: filters.provinceId, cityId: filters.cityId }),
  set: (val) => {
    filters.provinceId = val.provinceId ?? null
    filters.cityId = val.cityId ?? null
  },
})

const sortOptions = [
  { value: 'newest', label: '最新发布' },
  { value: 'hottest', label: '最热浏览' },
  { value: 'deadline', label: '即将截止' },
]

async function fetchList() {
  loading.value = true
  loadError.value = ''
  try {
    const query: InfoQuery = {
      infoType: filters.infoType as InfoQuery['infoType'],
      provinceId: filters.provinceId,
      cityId: filters.cityId,
      education: filters.education || undefined,
      keyword: filters.keyword || undefined,
      publishStart: filters.publishRange[0],
      publishEnd: filters.publishRange[1],
      deadlineStart: filters.deadlineRange[0],
      deadlineEnd: filters.deadlineRange[1],
      sort: filters.sort as InfoQuery['sort'],
      pageNo: pageNo.value,
      pageSize: pageSize.value,
    }
    pageData.value = await portalApi.getInfos(query)
    // 同步 URL（可分享、可回退）
    router.replace({
      query: {
        infoType: filters.infoType || undefined,
        keyword: filters.keyword || undefined,
        provinceId: filters.provinceId || undefined,
        cityId: filters.cityId || undefined,
        education: filters.education || undefined,
        publishStart: filters.publishRange[0] || undefined,
        publishEnd: filters.publishRange[1] || undefined,
        deadlineStart: filters.deadlineRange[0] || undefined,
        deadlineEnd: filters.deadlineRange[1] || undefined,
        sort: filters.sort !== 'newest' ? filters.sort : undefined,
        pageNo: pageNo.value > 1 ? pageNo.value : undefined,
      },
    })
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '列表加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.infoType = ''
  filters.keyword = ''
  filters.education = ''
  filters.publishRange = []
  filters.deadlineRange = []
  filters.sort = 'newest'
  filters.provinceId = null
  filters.cityId = null
  pageNo.value = 1
}

/** 同一 tick 内多个筛选变化只触发一次查询，避免重复请求 */
let fetchScheduled = false
function scheduleFetch() {
  if (fetchScheduled) return
  fetchScheduled = true
  void nextTick(() => {
    fetchScheduled = false
    void fetchList()
  })
}

// 任一筛选变化 → 重置到第一页并重新查询
watch(
  () => [
    filters.infoType,
    filters.keyword,
    filters.education,
    filters.provinceId,
    filters.cityId,
    filters.publishRange,
    filters.deadlineRange,
    filters.sort,
  ],
  () => {
    pageNo.value = 1
    scheduleFetch()
  },
)

watch(pageNo, () => scheduleFetch())
watch(pageSize, () => {
  pageNo.value = 1
  scheduleFetch()
})

// 导航栏搜索 / 外链 / 浏览器前进后退：把 URL 条件映射到筛选面板
watch(
  () => route.query,
  (query) => {
    const infoType = queryString(query.infoType)
    const keyword = queryString(query.keyword)
    const provinceId = query.provinceId ? Number(query.provinceId) : null
    const cityId = query.cityId ? Number(query.cityId) : null
    const education = queryString(query.education)
    const publishStart = queryString(query.publishStart)
    const publishEnd = queryString(query.publishEnd)
    const publishRange = publishStart && publishEnd ? [publishStart, publishEnd] : []
    const deadlineStart = queryString(query.deadlineStart)
    const deadlineEnd = queryString(query.deadlineEnd)
    const deadlineRange = deadlineStart && deadlineEnd ? [deadlineStart, deadlineEnd] : []
    const sortRaw = queryString(query.sort)
    const sort = SORTS.includes(sortRaw) ? sortRaw : 'newest'
    const nextPageNo = Number(query.pageNo) || 1

    let filtersChanged = false
    if (infoType !== filters.infoType) {
      filters.infoType = infoType
      filtersChanged = true
    }
    if (keyword !== filters.keyword) {
      filters.keyword = keyword
      filtersChanged = true
    }
    if (provinceId !== filters.provinceId) {
      filters.provinceId = provinceId
      filtersChanged = true
    }
    if (cityId !== filters.cityId) {
      filters.cityId = cityId
      filtersChanged = true
    }
    if (education !== filters.education) {
      filters.education = education
      filtersChanged = true
    }
    if (publishRange[0] !== filters.publishRange[0] || publishRange[1] !== filters.publishRange[1]) {
      filters.publishRange = publishRange
      filtersChanged = true
    }
    if (deadlineRange[0] !== filters.deadlineRange[0] || deadlineRange[1] !== filters.deadlineRange[1]) {
      filters.deadlineRange = deadlineRange
      filtersChanged = true
    }
    if (sort !== filters.sort) {
      filters.sort = sort
      filtersChanged = true
    }
    // 条件变化由筛选 watcher 回到第一页；仅翻页变化时同步页码
    if (!filtersChanged && nextPageNo !== pageNo.value) pageNo.value = nextPageNo
  },
)

/** 点击热门城市：再次点击同一城市取消勾选 */
function toggleHotCity(cityId: number) {
  filters.cityId = filters.cityId === cityId ? null : cityId
}

onMounted(async () => {
  void fetchList()
  // 热门城市数据复用首页聚合接口
  try {
    const home = await portalApi.getHome()
    hotCities.value = home.hotCities
  } catch {
    /* 热门城市为辅助功能，失败静默 */
  }
})

const activeMobileFilter = ref(false)
</script>

<template>
  <div class="page container">
    <h1 class="page-title">招聘信息列表</h1>

    <!-- 类型 Tab -->
    <el-tabs v-model="filters.infoType" class="list-tabs">
      <el-tab-pane label="全部" name="" />
      <el-tab-pane v-for="t in INFO_TYPES" :key="t.value" :label="t.label" :name="t.value" />
    </el-tabs>

    <div class="list-layout">
      <!-- 筛选侧栏（PC）/ 折叠面板（移动端） -->
      <aside class="list-filter panel" :class="{ 'is-open': activeMobileFilter }" aria-label="筛选条件">
        <h2 class="list-filter__title">筛选条件</h2>

        <fieldset class="list-filter__group">
          <legend>关键词</legend>
          <el-input
            v-model="filters.keyword"
            placeholder="标题/单位/岗位关键词"
            clearable
            aria-label="关键词搜索"
          />
        </fieldset>

        <fieldset class="list-filter__group">
          <legend>地区</legend>
          <RegionCascader v-model="regionModel" />
        </fieldset>

        <fieldset v-if="hotCities.length" class="list-filter__group">
          <legend>热门城市</legend>
          <div class="hot-cities" role="group" aria-label="热门城市快捷筛选">
            <button
              v-for="city in hotCities"
              :key="city.cityId"
              type="button"
              class="hot-cities__chip"
              :class="{ 'is-active': filters.cityId === city.cityId }"
              :aria-pressed="filters.cityId === city.cityId"
              @click="toggleHotCity(city.cityId)"
            >
              {{ city.name.replace(/市$/, '') }}
              <span class="hot-cities__count">{{ city.count }}</span>
            </button>
          </div>
        </fieldset>

        <fieldset class="list-filter__group">
          <legend>发布时间</legend>
          <el-date-picker
            v-model="filters.publishRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            class="list-filter__date"
            aria-label="发布时间区间"
          />
        </fieldset>

        <fieldset class="list-filter__group">
          <legend>报名截止时间</legend>
          <el-date-picker
            v-model="filters.deadlineRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            class="list-filter__date"
            aria-label="报名截止时间区间"
          />
        </fieldset>

        <fieldset class="list-filter__group">
          <legend>学历要求</legend>
          <el-select
            v-model="filters.education"
            placeholder="如：本科、大专、不限"
            clearable
            filterable
            class="list-filter__select"
            aria-label="学历要求，可输入关键字过滤"
          >
            <el-option v-for="item in educationOptions" :key="item.itemValue" :label="item.itemLabel" :value="item.itemValue" />
          </el-select>
        </fieldset>

        <el-button type="primary" plain class="list-filter__reset" :icon="Refresh" @click="resetFilters">重置筛选</el-button>
      </aside>

      <!-- 列表主体 -->
      <div class="list-main">
        <div class="list-main__toolbar">
          <el-radio-group v-model="filters.sort" aria-label="排序方式">
            <el-radio-button v-for="opt in sortOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </el-radio-button>
          </el-radio-group>
          <el-button
            class="list-main__filter-toggle"
            type="primary"
            plain
            @click="activeMobileFilter = !activeMobileFilter"
            :aria-expanded="activeMobileFilter"
          >
            {{ activeMobileFilter ? '收起筛选' : '展开筛选' }}
          </el-button>
        </div>

        <p class="list-main__summary" role="status" aria-live="polite">
          共 <strong>{{ pageData.total }}</strong> 条信息
        </p>

        <div v-if="loadError" role="alert">
          <EmptyState :text="loadError">
            <el-button type="primary" @click="fetchList">重新加载</el-button>
          </EmptyState>
        </div>

        <!-- 首次加载骨架屏，避免空白等待 -->
        <div v-else-if="loading && !pageData.list.length" class="list-skeleton" aria-hidden="true" aria-busy="true">
          <div v-for="n in 4" :key="n" class="list-skeleton__card">
            <span class="skeleton list-skeleton__line list-skeleton__line--title" />
            <span class="skeleton list-skeleton__line" />
            <span class="skeleton list-skeleton__line list-skeleton__line--short" />
          </div>
        </div>

        <div v-else v-loading="loading" class="list-main__cards" :class="{ 'is-loading': loading }">
          <template v-if="pageData.list.length">
            <InfoCard v-for="info in pageData.list" :key="info.id" :info="info" />
            <el-pagination
              v-model:current-page="pageNo"
              v-model:page-size="pageSize"
              :total="pageData.total"
              :page-sizes="[10, 20, 50]"
              layout="total, prev, pager, next, sizes"
              class="list-main__pagination"
              aria-label="分页"
            />
          </template>
          <EmptyState v-else-if="!loading" text="没有符合条件的招聘信息，请调整筛选条件">
            <el-button type="primary" link @click="resetFilters">重置筛选条件</el-button>
          </EmptyState>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.list-tabs {
  margin-bottom: 16px;
}

.list-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  align-items: start;
}

.list-filter__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.list-filter__title::before {
  content: '';
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--fire-400), var(--earth-500));
}

.list-filter__group {
  border: none;
  padding: 0;
  margin: 0 0 18px;
}

.list-filter__group legend {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
  padding: 0;
  margin-bottom: 8px;
}

.list-filter__group legend::before {
  content: '';
  width: 3px;
  height: 11px;
  border-radius: 2px;
  background: var(--fire-400);
}

.list-filter__date,
.list-filter__select {
  width: 100%;
}

/* 修复：日期区间选择器默认固定宽度（350px）超出 280px 侧栏导致错位/溢出 */
.list-filter__group :deep(.el-date-editor--daterange),
.list-filter__group :deep(.el-date-editor--monthrange) {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.list-filter__group :deep(.el-date-editor .el-range-input) {
  width: 38%;
  min-width: 0;
  flex: 1 1 auto;
}

.list-filter__reset {
  width: 100%;
  margin-top: 4px;
}

/* 热门城市快捷勾选（单选语义，与地区联动选择器共享 cityId） */
.hot-cities {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.hot-cities__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  font-size: 12px;
  font-family: inherit;
  color: var(--text-secondary);
  background: var(--sand-100);
  border: 1px solid transparent;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}

.hot-cities__chip:hover {
  color: var(--fire-600);
  background: var(--primary-light);
}

.hot-cities__chip.is-active {
  color: #fff;
  background: var(--fire-500);
  border-color: var(--fire-500);
}

.hot-cities__chip.is-active .hot-cities__count {
  color: rgb(255 244 230 / 0.85);
}

.hot-cities__count {
  font-size: 11px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
}

.list-main__toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 12px;
}

.list-main__filter-toggle {
  display: none;
}

.list-main__summary {
  color: var(--text-secondary);
  font-size: 13px;
  margin: 0 0 12px;
}

.list-main__cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 200px;
}

.list-main__pagination {
  justify-content: flex-end;
  margin-top: 12px;
}

/* 首次加载骨架屏 */
.list-skeleton {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.list-skeleton__card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px;
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.list-skeleton__line {
  height: 13px;
  width: 100%;
}

.list-skeleton__line--title {
  height: 18px;
  width: 62%;
}

.list-skeleton__line--short {
  width: 38%;
}

@media (min-width: 992px) {
  .list-layout {
    grid-template-columns: 280px 1fr;
  }

  /* 桌面端筛选栏随页面滚动固定在视口内 */
  .list-filter {
    position: sticky;
    top: calc(var(--header-height) + 16px);
  }
}

@media (max-width: 991px) {
  .list-filter {
    display: none;
  }

  .list-filter.is-open {
    display: block;
  }

  .list-main__filter-toggle {
    display: inline-flex;
  }
}

@media (max-width: 575px) {
  .list-main__toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .list-main__pagination {
    justify-content: center;
  }
}
</style>
