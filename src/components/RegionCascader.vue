<script setup lang="ts">
/**
 * 省市两级联动（共享组件，供列表筛选与截止日历使用）
 * 数据源为前端固定行政区划（src/data/regions.ts，覆盖全国 34 个省级行政区），零请求、下拉秒开
 * 支持：
 * - 点击展开下拉选择 + 输入关键字过滤（filterable）
 * - 未选省份时可直接选择全国任一城市（自动补齐所属省份）
 * - 外部（URL 参数、热门城市快捷勾选、重置筛选）变更可同步回显
 */
import { computed, ref, watch } from 'vue'
import { ALL_CITIES, REGION_TREE, findRegion } from '@/data/regions'
import type { RegionNode } from '@/types/api'

type RegionSelection = {
  provinceId?: number | null
  cityId?: number | null
}

const model = defineModel<RegionSelection>({ default: () => ({ provinceId: null, cityId: null }) })

const uid = `region-${Math.random().toString(36).slice(2, 8)}`

const provinceId = ref<number | null>(model.value.provinceId ?? null)
const cityId = ref<number | null>(model.value.cityId ?? null)

const provinces = REGION_TREE

/** 城市选项：已选省份 → 该省城市；未选省份 → 全国城市扁平列表 */
const cities = computed<Array<RegionNode & { provinceName?: string }>>(() => {
  if (!provinceId.value) return ALL_CITIES
  return findRegion(provinceId.value)?.children ?? []
})

function cityLabel(city: RegionNode & { provinceName?: string }): string {
  return provinceId.value || !city.provinceName ? city.name : `${city.name}（${city.provinceName}）`
}

function emitChange() {
  model.value = { provinceId: provinceId.value, cityId: cityId.value }
}

function onProvinceChange(val: number | null) {
  provinceId.value = val
  cityId.value = null
  emitChange()
}

function onCityChange(val: number | null) {
  cityId.value = val
  // 未选省份直接选城市：自动补齐所属省份，保证筛选语义完整
  if (val && !provinceId.value) {
    const found = ALL_CITIES.find((c) => c.id === val)
    if (found) provinceId.value = found.provinceId
  }
  emitChange()
}

// 外部状态变更同步回显（值一致时跳过，避免循环）
watch(
  () => [model.value.provinceId, model.value.cityId],
  ([nextProvince, nextCity]) => {
    if ((nextProvince ?? null) !== provinceId.value) provinceId.value = nextProvince ?? null
    if ((nextCity ?? null) !== cityId.value) cityId.value = nextCity ?? null
  },
  { deep: true },
)

function clear() {
  provinceId.value = null
  cityId.value = null
  emitChange()
}

defineExpose({ clear })
</script>

<template>
  <div class="region-cascader">
    <div class="region-cascader__row">
      <label :for="`${uid}-province`" class="region-cascader__label">省份</label>
      <el-select
        :id="`${uid}-province`"
        v-model="provinceId"
        placeholder="如：广东省、北京市"
        clearable
        filterable
        class="region-cascader__select"
        @change="onProvinceChange"
      >
        <el-option v-for="p in provinces" :key="p.id" :label="p.name" :value="p.id" />
      </el-select>
    </div>

    <div class="region-cascader__row">
      <label :for="`${uid}-city`" class="region-cascader__label">城市</label>
      <el-select
        :id="`${uid}-city`"
        v-model="cityId"
        placeholder="如：广州市、深圳市"
        clearable
        filterable
        class="region-cascader__select"
        @change="onCityChange"
      >
        <el-option v-for="c in cities" :key="c.id" :label="cityLabel(c)" :value="c.id" />
      </el-select>
    </div>
  </div>
</template>

<style scoped>
.region-cascader__row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.region-cascader__label {
  flex-shrink: 0;
  width: 34px;
  font-size: 13px;
  color: var(--text-secondary);
}

.region-cascader__select {
  flex: 1;
  min-width: 0;
}
</style>
