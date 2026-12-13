<script setup lang="ts">
/** 品牌 Logo：火（火焰）+ 土（大地基座）意象，火土渐变底色 */
withDefaults(defineProps<{ size?: number }>(), { size: 32 })

// 渐变 id 需页面内唯一，避免多实例时 SVG defs 冲突
const gradientId = `logo-grad-${Math.random().toString(36).slice(2, 8)}`
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <linearGradient :id="gradientId" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#E8590C" />
        <stop offset="0.55" stop-color="#C2410C" />
        <stop offset="1" stop-color="#92400E" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="28" height="28" rx="7" :fill="`url(#${gradientId})`" />
    <!-- 火焰 -->
    <path
      d="M16 4.6c2.6 3.4 4.6 5.9 4.6 8.8 0 2.9-2.1 5.1-4.6 5.1s-4.6-2.2-4.6-5.1c0-1.2.4-2.4 1.2-3.5.4 1 1 1.7 1.8 2-.4-2.2.2-4.7 1.6-7.3z"
      fill="#ffffff"
    />
    <!-- 大地基座 -->
    <rect x="9.5" y="21.8" width="13" height="2.8" rx="1.4" fill="#ffffff" opacity="0.92" />
  </svg>
</template>
