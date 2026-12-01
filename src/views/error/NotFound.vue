<script setup lang="ts">
/** 404 页面 */
</script>

<template>
  <div class="page container not-found">
    <div class="not-found__card panel">
      <p class="not-found__code" aria-hidden="true">404</p>
      <h1 class="not-found__title">页面不存在</h1>
      <p class="not-found__desc">您访问的页面可能已被移除、下架，或地址有误。</p>
      <div class="not-found__actions">
        <el-button type="primary" tag="RouterLink" to="/">返回首页</el-button>
        <el-button tag="RouterLink" to="/list">浏览招聘信息</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.not-found {
  display: flex;
  justify-content: center;
  padding-top: 64px;
}

.not-found__card {
  text-align: center;
  padding: 48px 32px;
  max-width: 460px;
}

.not-found__code {
  font-size: 64px;
  font-weight: 700;
  color: var(--primary-light);
  margin: 0;
  line-height: 1;
}

.not-found__title {
  font-size: 20px;
  margin-top: 8px;
}

.not-found__desc {
  color: var(--text-secondary);
  font-size: 14px;
  margin: 12px 0 24px;
}

.not-found__actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}
</style>
