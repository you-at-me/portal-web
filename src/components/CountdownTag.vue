<script setup lang="ts">
/** 截止倒计时标签：<3 天红色高亮，已截止置灰（方案 附录C） */
import { computed } from 'vue'
import { deadlineLabel, deadlineStatus } from '@/utils/format'

const props = defineProps<{ registerEnd?: string | null }>()

const label = computed(() => deadlineLabel(props.registerEnd))
const status = computed(() => deadlineStatus(props.registerEnd))
</script>

<template>
  <span v-if="status" class="countdown-tag" :class="`countdown-tag--${status}`" :data-status="status">
    {{ label }}
  </span>
  <span v-else class="countdown-tag countdown-tag--plain">不限</span>
</template>

<style scoped>
.countdown-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

.countdown-tag--closing {
  color: var(--danger);
  background: #fef2f2;
  border: 1px solid #fecaca;
  font-weight: 600;
}

.countdown-tag--upcoming {
  color: var(--primary);
  background: var(--primary-light);
  border: 1px solid #bfdbfe;
}

.countdown-tag--ended {
  color: var(--text-tertiary);
  background: #f3f4f6;
  border: 1px solid var(--border-color);
}

.countdown-tag--plain {
  color: var(--text-secondary);
  background: #f3f4f6;
  border: 1px solid var(--border-color);
}
</style>
