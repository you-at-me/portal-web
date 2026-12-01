<script setup lang="ts">
/** 空态占位组件 */
withDefaults(defineProps<{ text?: string }>(), { text: '暂无数据' })
</script>

<template>
  <div class="empty-state" role="status">
    <svg
      class="empty-state__icon"
      viewBox="0 0 64 41"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="32" cy="36" rx="26" ry="4" fill="#e5e7eb" />
      <path d="M12 14a4 4 0 0 1 4-4h14l6 6h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V14z" fill="#eef1f6" stroke="#d1d5db" />
      <path d="M24 24h16M28 28h8" stroke="#c7ccd6" stroke-width="2" stroke-linecap="round" />
    </svg>
    <p class="empty-state__text">{{ text }}</p>
    <div class="empty-state__extra">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
  text-align: center;
}

.empty-state__icon {
  width: 96px;
  opacity: 0.8;
}

.empty-state__text {
  margin-top: 12px;
  color: var(--text-tertiary);
  font-size: 14px;
}
</style>
