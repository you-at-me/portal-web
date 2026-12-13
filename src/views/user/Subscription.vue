<script setup lang="ts">
/** 订阅偏好（🔐）：关注类型多选 + 地区多选 + 提醒开关 + 提前天数（方案 6.2） */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { userApi } from '@/api/user'
import { useRegionTree } from '@/composables/useDict'
import { INFO_TYPES } from '@/utils/infoTypes'
import type { Subscription } from '@/types/api'

const router = useRouter()
const { tree } = useRegionTree()

const loading = ref(true)
const saving = ref(false)
const uid = `sub-${Math.random().toString(36).slice(2, 8)}`

const form = reactive<Subscription>({
  infoTypes: [],
  provinceIds: [],
  cityIds: [],
  remindEnabled: true,
  remindDays: 3,
})

const selectedTypes = ref<string[]>([])
const selectedProvinces = ref<number[]>([])

const provinceOptions = computed(() => tree.value)
const remindDaysOptions = [1, 3, 5, 7]

onMounted(async () => {
  try {
    const sub = await userApi.getSubscription()
    Object.assign(form, sub)
    selectedTypes.value = [...sub.infoTypes]
    selectedProvinces.value = [...sub.provinceIds]
  } finally {
    loading.value = false
  }
})

async function handleSave() {
  saving.value = true
  try {
    await userApi.saveSubscription({
      infoTypes: selectedTypes.value,
      provinceIds: selectedProvinces.value,
      cityIds: [],
      remindEnabled: form.remindEnabled,
      remindDays: form.remindDays,
    })
    ElMessage.success('订阅偏好已保存，截止日临近时将通过站内通知提醒您')
    router.push('/')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="page container subscription-page">
    <h1 class="page-title">订阅偏好</h1>
    <p class="page-subtitle">设置关注的信息类型与地区，平台将在报名截止前 N 天生成站内提醒</p>

    <div v-loading="loading" class="subscription-form">
      <section class="panel subscription-section" aria-labelledby="sub-types">
        <h2 id="sub-types" class="subscription-section__title">关注的信息类型</h2>
        <el-checkbox-group v-model="selectedTypes" class="subscription-types" :aria-label="`关注的信息类型`">
          <el-checkbox v-for="t in INFO_TYPES" :key="t.value" :value="t.value" border class="subscription-type-item">
            {{ t.label }}
          </el-checkbox>
        </el-checkbox-group>
      </section>

      <section class="panel subscription-section" aria-labelledby="sub-regions">
        <h2 id="sub-regions" class="subscription-section__title">关注的地区（省份）</h2>
        <el-checkbox-group v-model="selectedProvinces" class="subscription-regions" aria-label="关注的省份">
          <el-checkbox v-for="p in provinceOptions" :key="p.id" :value="p.id" border class="subscription-region-item">
            {{ p.name }}
          </el-checkbox>
        </el-checkbox-group>
      </section>

      <section class="panel subscription-section" aria-labelledby="sub-remind">
        <h2 id="sub-remind" class="subscription-section__title">截止提醒设置</h2>
        <div class="subscription-remind">
          <el-switch v-model="form.remindEnabled" id="remind-switch" />
          <label for="remind-switch">开启截止日提醒</label>
        </div>
        <div v-if="form.remindEnabled" class="subscription-remind-days">
          <label :for="`${uid}-days`">截止前</label>
          <el-select :id="`${uid}-days`" v-model="form.remindDays" class="subscription-remind-days__select">
            <el-option v-for="d in remindDaysOptions" :key="d" :label="d" :value="d" />
          </el-select>
          <span>天提醒</span>
        </div>
      </section>

      <div class="subscription-actions">
        <el-button type="primary" size="large" :loading="saving" @click="handleSave">保存订阅偏好</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.subscription-page {
  max-width: 860px;
}

.page-subtitle {
  color: var(--text-secondary);
  font-size: 13px;
  margin: -12px 0 20px;
}

.subscription-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 200px;
}

.subscription-section__title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 14px;
}

.subscription-types,
.subscription-regions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
}

.subscription-type-item,
.subscription-region-item {
  width: 100%;
  justify-content: center;
}

.subscription-remind {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
}

.subscription-remind-days {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  font-size: 14px;
}

.subscription-remind-days__select {
  width: 90px;
}

.subscription-actions {
  display: flex;
  justify-content: flex-end;
}
</style>
