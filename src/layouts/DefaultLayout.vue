<script setup lang="ts">
/** 默认布局：页头 + 主内容 + 页脚（方案 6.1 layouts/DefaultLayout） */
import AppHeader from '@/components/AppHeader.vue'
import AppFooter from '@/components/AppFooter.vue'
</script>

<template>
  <div class="default-layout">
    <AppHeader />
    <main id="main-content" class="default-layout__main">
      <RouterView />
    </main>
    <AppFooter />
  </div>
</template>

<style scoped>
.default-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.default-layout__main {
  flex: 1;
}
</style>
