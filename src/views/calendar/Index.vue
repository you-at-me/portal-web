<script setup lang="ts">
/** 截止日历：月历视图，截止日打点，点击查看当日信息；支持类型/地区过滤（方案 6.2） */
import { computed, onMounted, ref, watch } from 'vue'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import EmptyState from '@/components/EmptyState.vue'
import TypeTag from '@/components/TypeTag.vue'
import RegionCascader from '@/components/RegionCascader.vue'
import { portalApi } from '@/api/portal'
import { INFO_TYPES } from '@/utils/infoTypes'
import type { CalendarDayGroup, InfoType } from '@/types/api'

dayjs.locale('zh-cn')

const currentMonth = ref(dayjs().format('YYYY-MM'))
const dayGroups = ref<CalendarDayGroup[]>([])
const loading = ref(true)
const error = ref('')
const selectedDate = ref<string | null>(null)

// 过滤条件
const filterType = ref<InfoType | ''>('')
const filterRegion = ref<{ provinceId?: number | null; cityId?: number | null }>({})

const uid = `calendar-${Math.random().toString(36).slice(2, 8)}`

/** 月历网格：周一为一周起始 */
const monthGrid = computed(() => {
  const first = dayjs(`${currentMonth.value}-01`)
  const startOffset = (first.day() + 6) % 7 // 周一=0
  const daysInMonth = first.daysInMonth()
  const cells: { date: string | null; dayOfMonth: number | null }[] = []
  for (let i = 0; i < startOffset; i++) cells.push({ date: null, dayOfMonth: null })
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: first.date(d).format('YYYY-MM-DD'), dayOfMonth: d })
  }
  return cells
})

const weekLabels = ['一', '二', '三', '四', '五', '六', '日']

/** 按过滤条件分组后的日期映射 */
const filteredDayMap = computed(() => {
  const map = new Map<string, CalendarDayGroup['infos']>()
  for (const group of dayGroups.value) {
    const infos = group.infos.filter((info) => {
      if (filterType.value && info.infoType !== filterType.value) return false
      if (filterRegion.value.provinceId && info.provinceId !== filterRegion.value.provinceId) return false
      if (filterRegion.value.cityId && info.cityId !== filterRegion.value.cityId) return false
      return true
    })
    if (infos.length) map.set(group.date, infos)
  }
  return map
})

const monthLabel = computed(() => dayjs(`${currentMonth.value}-01`).format('YYYY年M月'))
const today = dayjs().format('YYYY-MM-DD')

/** 是否为已过期的截止日（昨天及以前） */
function isPastDate(date: string | null): boolean {
  return !!date && date < today
}

const selectedDayInfos = computed(() => (selectedDate.value ? filteredDayMap.value.get(selectedDate.value) ?? [] : []))

async function fetchCalendar() {
  loading.value = true
  error.value = ''
  try {
    dayGroups.value = await portalApi.getCalendar(currentMonth.value)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '日历加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

function prevMonth() {
  currentMonth.value = dayjs(`${currentMonth.value}-01`).subtract(1, 'month').format('YYYY-MM')
}

function nextMonth() {
  currentMonth.value = dayjs(`${currentMonth.value}-01`).add(1, 'month').format('YYYY-MM')
}

function goToday() {
  currentMonth.value = dayjs().format('YYYY-MM')
  selectedDate.value = today
}

watch(currentMonth, () => {
  selectedDate.value = null
  void fetchCalendar()
})

onMounted(() => {
  void fetchCalendar()
  selectedDate.value = today
})
</script>

<template>
  <div class="page container">
    <h1 class="page-title">报名截止日历</h1>

    <!-- 过滤条件 -->
    <div class="calendar-filters panel">
      <div class="calendar-filters__item">
        <label :for="`${uid}-type`">信息类型</label>
        <el-select :id="`${uid}-type`" v-model="filterType" placeholder="全部类型" clearable class="calendar-filters__select">
          <el-option v-for="t in INFO_TYPES" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
      </div>
      <div class="calendar-filters__item calendar-filters__item--region">
        <label>地区</label>
        <RegionCascader v-model="filterRegion" />
      </div>
    </div>

    <div v-if="error" class="panel" role="alert">
      <EmptyState :text="error">
        <el-button type="primary" @click="fetchCalendar">重新加载</el-button>
      </EmptyState>
    </div>

    <div v-else class="calendar-layout">
      <!-- 月历 -->
      <section class="panel calendar" aria-label="月历视图">
        <header class="calendar__toolbar">
          <el-button :icon="ArrowLeft" circle aria-label="上一月" @click="prevMonth" />
          <h2 class="calendar__month" aria-live="polite">{{ monthLabel }}</h2>
          <el-button :icon="ArrowRight" circle aria-label="下一月" @click="nextMonth" />
          <el-button link type="primary" @click="goToday">回到今天</el-button>
        </header>

        <div v-loading="loading" class="calendar__body" :class="{ 'is-loading': loading }">
          <div class="calendar__week-header" role="row">
            <span v-for="w in weekLabels" :key="w" role="columnheader">周{{ w }}</span>
          </div>
          <div class="calendar__grid" role="grid">
            <button
              v-for="(cell, idx) in monthGrid"
              :key="idx"
              type="button"
              class="calendar__cell"
              :class="{
                'is-empty': !cell.date,
                'is-today': cell.date === today,
                'is-past': isPastDate(cell.date),
                'is-selected': cell.date && cell.date === selectedDate,
                'has-events': cell.date && (filteredDayMap.get(cell.date)?.length ?? 0) > 0,
              }"
              :disabled="!cell.date"
              :aria-label="cell.date ? `${cell.date}，${filteredDayMap.get(cell.date)?.length ?? 0} 条截止${isPastDate(cell.date) ? '，报名已截止' : ''}` : undefined"
              :aria-pressed="cell.date === selectedDate"
              @click="cell.date && (selectedDate = cell.date)"
            >
              <span class="calendar__cell-day">{{ cell.dayOfMonth }}</span>
              <span v-if="cell.date && (filteredDayMap.get(cell.date)?.length ?? 0) > 0" class="calendar__cell-badge" aria-hidden="true">
                {{ filteredDayMap.get(cell.date)!.length }}
              </span>
            </button>
          </div>
          <p class="calendar__legend">
            <span class="legend-dot" aria-hidden="true"></span>
            <span class="legend-dot legend-dot--past" aria-hidden="true"></span>
            有报名截止信息的日期会显示打点数量，点击查看当日截止信息；灰色日期表示报名已截止，仍可点击查看
          </p>
        </div>
      </section>

      <!-- 当日截止列表 -->
      <section class="panel calendar-day-panel" aria-live="polite" aria-label="当日截止信息">
        <h2 class="calendar-day-panel__title">
          {{ selectedDate ? `${dayjs(selectedDate).format('M月D日 dddd')} 截止信息` : '请选择日期' }}
          <el-tag v-if="isPastDate(selectedDate)" size="small" type="info" class="calendar-day-panel__tag">报名已截止</el-tag>
        </h2>
        <div v-if="selectedDayInfos.length" class="calendar-day-panel__list">
          <RouterLink v-for="info in selectedDayInfos" :key="info.id" :to="`/info/${info.id}`" class="calendar-day-item">
            <TypeTag :type="info.infoType" />
            <span class="calendar-day-item__title">{{ info.title }}</span>
          </RouterLink>
        </div>
        <EmptyState v-else :text="selectedDate ? '当日无报名截止信息' : '在左侧月历中选择一个日期'" />
      </section>
    </div>
  </div>
</template>

<style scoped>
.calendar-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 24px;
  margin-bottom: 20px;
  align-items: flex-start;
}

.calendar-filters__item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 160px;
}

.calendar-filters__item label {
  font-size: 13px;
  color: var(--text-secondary);
}

.calendar-filters__item--region {
  flex: 1;
  max-width: 420px;
}

.calendar-filters__item--region :deep(.region-cascader) {
  display: flex;
  gap: 10px;
}

.calendar-filters__item--region :deep(.region-cascader__row) {
  margin-bottom: 0;
  flex: 1;
}

.calendar-filters__item--region :deep(.region-cascader__label) {
  display: none;
}

.calendar-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  align-items: start;
}

.calendar__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.calendar__month {
  font-size: 17px;
  font-weight: 600;
  min-width: 110px;
  text-align: center;
}

.calendar__week-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 12px;
  color: var(--text-tertiary);
  margin-bottom: 6px;
}

.calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.calendar__cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 8px 2px;
  min-height: 52px;
  background: var(--bg-page);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  font: inherit;
  transition: background 0.15s, border-color 0.15s;
}

.calendar__cell.is-empty {
  background: transparent;
  cursor: default;
}

.calendar__cell:hover:not(:disabled) {
  background: var(--primary-light);
}

.calendar__cell.is-today .calendar__cell-day {
  color: var(--primary);
  font-weight: 700;
}

.calendar__cell.is-selected {
  border-color: var(--primary);
  background: var(--primary-light);
}

.calendar__cell.has-events .calendar__cell-day {
  font-weight: 600;
}

/* 已截止日期（昨天及以前）：置灰但仍保留数量与点击查看能力 */
.calendar__cell.is-past {
  background: #f5f4f1;
}

.calendar__cell.is-past:hover:not(:disabled) {
  background: var(--sand-100);
}

.calendar__cell.is-past .calendar__cell-day {
  color: var(--text-tertiary);
  font-weight: 400;
}

.calendar__cell.is-past .calendar__cell-badge {
  background: var(--text-tertiary);
  opacity: 0.72;
}

.calendar__cell.is-past.is-selected {
  border-color: var(--text-tertiary);
  background: var(--sand-100);
}

.calendar__cell-day {
  font-size: 14px;
  color: var(--text-primary);
}

.calendar__cell-badge {
  margin-top: 4px;
  padding: 0 8px;
  min-width: 24px;
  line-height: 18px;
  font-size: 11px;
  color: #fff;
  background: var(--primary);
  border-radius: 999px;
}

.calendar__legend {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--text-tertiary);
}

.legend-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--primary);
  flex-shrink: 0;
}

.legend-dot + .legend-dot {
  margin-left: 4px;
}

.legend-dot--past {
  background: var(--text-tertiary);
  opacity: 0.6;
}

.calendar-day-panel__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
}

.calendar-day-panel__tag {
  font-weight: 400;
}

.calendar-day-panel__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.calendar-day-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-page);
  border-radius: var(--radius-md);
  transition: background 0.15s;
}

.calendar-day-item:hover {
  background: var(--primary-light);
}

.calendar-day-item__title {
  color: var(--text-primary);
  font-size: 13px;
  flex: 1;
  min-width: 0;
}

@media (max-width: 575px) {
  .calendar-filters__item {
    min-width: 0;
    width: 100%;
  }

  .calendar-filters__item--region {
    max-width: none;
  }

  .calendar__toolbar {
    flex-wrap: wrap;
    gap: 8px;
  }

  .calendar__month {
    min-width: 88px;
    font-size: 16px;
  }
}

@media (min-width: 992px) {
  .calendar-layout {
    grid-template-columns: 1fr 320px;
  }
}
</style>
