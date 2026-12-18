<script setup lang="ts">
/** AI Chat 职位结果条目：紧凑展示关键信息 + 快速收藏 */
import { computed } from 'vue'
import { Star, StarFilled } from '@element-plus/icons-vue'
import TypeTag from './TypeTag.vue'
import CountdownTag from './CountdownTag.vue'
import { useDictStore } from '@/stores/dict'
import { useFavorite } from '@/composables/useFavorite'
import { formatSalary } from '@/utils/format'
import type { RecruitmentInfo } from '@/types/api'

const props = defineProps<{ info: RecruitmentInfo }>()

const dictStore = useDictStore()
const { favorited, submitting, toggle } = useFavorite(props.info.id)

const regionText = computed(() => dictStore.regionLabel(props.info.cityId ?? props.info.provinceId) || '不限地区')
</script>

<template>
  <article class="ai-result">
    <div class="ai-result__main">
      <RouterLink :to="`/info/${info.id}`" class="ai-result__title">{{ info.title }}</RouterLink>
      <p class="ai-result__company">
        {{ info.companyName }}
        <template v-if="info.positionName"> · {{ info.positionName }}</template>
      </p>
      <div class="ai-result__meta">
        <TypeTag :type="info.infoType" />
        <span>{{ regionText }}</span>
        <span v-if="info.education">{{ info.education }}及以上</span>
        <CountdownTag :register-end="info.registerEnd" />
      </div>
    </div>
    <div class="ai-result__side">
      <span class="ai-result__salary">{{ formatSalary(info.salaryMin, info.salaryMax) }}</span>
      <el-button
        text
        size="small"
        class="ai-result__fav"
        :class="{ 'is-active': favorited }"
        :loading="submitting"
        :aria-pressed="favorited"
        @click="toggle(info.id)"
      >
        <el-icon :size="14" aria-hidden="true">
          <StarFilled v-if="favorited" />
          <Star v-else />
        </el-icon>
        {{ favorited ? '已收藏' : '收藏' }}
      </el-button>
    </div>
  </article>
</template>

<style scoped>
.ai-result {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  padding: 12px 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.ai-result:hover {
  border-color: var(--fire-400);
  box-shadow: var(--shadow-sm);
}

.ai-result__main {
  flex: 1;
  min-width: 0;
}

.ai-result__title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-result__title:hover {
  color: var(--fire-600);
}

.ai-result__company {
  margin: 4px 0 6px;
  font-size: 12px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-result__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  font-size: 12px;
  color: var(--text-tertiary);
}

.ai-result__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  gap: 6px;
  flex-shrink: 0;
}

.ai-result__salary {
  color: var(--danger);
  font-size: 13px;
  font-weight: 600;
}

.ai-result__fav {
  color: var(--text-tertiary);
  padding: 2px 4px;
}

.ai-result__fav:hover,
.ai-result__fav.is-active {
  color: var(--fire-500);
}

.ai-result__fav .el-icon {
  margin-right: 2px;
}
</style>
