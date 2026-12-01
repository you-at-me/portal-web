<script setup lang="ts">
/** 省市区三级联动（共享组件，供列表筛选与订阅偏好使用） */
import { computed, ref, watch } from 'vue'
import { useRegionTree } from '@/composables/useDict'
import type { RegionNode } from '@/types/api'

const model = defineModel<{
  provinceId?: number | null
  cityId?: number | null
  districtId?: number | null
}>({ default: () => ({ provinceId: null, cityId: null, districtId: null }) })

const { tree, loading } = useRegionTree()

const uid = `region-${Math.random().toString(36).slice(2, 8)}`

const provinces = computed<RegionNode[]>(() => tree.value)
const cities = computed<RegionNode[]>(() => {
  const province = provinces.value.find((p) => p.id === model.value.provinceId)
  return province?.children ?? []
})
const districts = computed<RegionNode[]>(() => {
  const city = cities.value.find((c) => c.id === model.value.cityId)
  return city?.children ?? []
})

const provinceId = ref<number | null>(model.value.provinceId ?? null)
const cityId = ref<number | null>(model.value.cityId ?? null)
const districtId = ref<number | null>(model.value.districtId ?? null)

watch(provinceId, (val) => {
  cityId.value = null
  districtId.value = null
  emitChange(val, null, null)
})

watch(cityId, (val) => {
  districtId.value = null
  emitChange(provinceId.value, val, null)
})

watch(districtId, (val) => emitChange(provinceId.value, cityId.value, val))

function emitChange(province: number | null, city: number | null, district: number | null) {
  model.value = { provinceId: province, cityId: city, districtId: district }
}

function clear() {
  provinceId.value = null
  cityId.value = null
  districtId.value = null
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
        :loading="loading"
        class="region-cascader__select"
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
        :disabled="!cities.length"
        class="region-cascader__select"
      >
        <el-option v-for="c in cities" :key="c.id" :label="c.name" :value="c.id" />
      </el-select>
    </div>

    <div v-if="districts.length || districtId" class="region-cascader__row">
      <label :for="`${uid}-district`" class="region-cascader__label">区县</label>
      <el-select
        :id="`${uid}-district`"
        v-model="districtId"
        placeholder="如：天河区"
        clearable
        filterable
        :disabled="!districts.length"
        class="region-cascader__select"
      >
        <el-option v-for="d in districts" :key="d.id" :label="d.name" :value="d.id" />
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
