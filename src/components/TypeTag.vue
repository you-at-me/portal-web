<script setup lang="ts">
/** 信息类型标签：胶囊样式，五类各有专属辅助色（方案 附录C） */
import { computed } from 'vue'
import { typeInfo } from '@/utils/infoTypes'

const props = defineProps<{ type: string }>()
const info = computed(() => typeInfo(props.type))
</script>

<template>
  <span class="type-tag" :style="{ '--tag-color': info.color }">{{ info.label }}</span>
</template>

<style scoped>
.type-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--tag-color);
  background: color-mix(in srgb, var(--tag-color) 10%, #ffffff);
  border: 1px solid color-mix(in srgb, var(--tag-color) 30%, transparent);
  white-space: nowrap;
}

/* color-mix 降级：不支持时使用半透明背景 */
@supports not (background: color-mix(in srgb, red 10%, white)) {
  .type-tag {
    background: #fff;
  }
}
</style>
