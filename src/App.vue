<script setup lang="ts">
// 应用根组件：路由视图 + 全局路由切换 loading
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const loading = ref(false)

watch(
  () => route.path,
  () => {
    loading.value = true
    // 微延迟避免闪屏；路由组件挂载后自动结束
    window.setTimeout(() => (loading.value = false), 150)
  },
  { immediate: true },
)
</script>

<template>
  <div class="app-root">
    <a class="skip-link" href="#main-content">跳到主要内容</a>
    <RouterView />
    <div
      v-if="loading"
      class="route-loading"
      role="status"
      aria-live="polite"
    >
      <span class="route-loading__text">加载中…</span>
    </div>
  </div>
</template>
