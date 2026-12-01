<script setup lang="ts">
/** 页脚：五类快捷入口 + 合规声明（方案 附录C 页脚固定声明） */
import { INFO_TYPES } from '@/utils/infoTypes'
</script>

<template>
  <footer class="app-footer">
    <div class="container app-footer__inner">
      <div class="app-footer__links">
        <h2 class="app-footer__title">快捷入口</h2>
        <ul>
          <li v-for="t in INFO_TYPES" :key="t.value">
            <RouterLink :to="{ path: '/list', query: { infoType: t.value } }">{{ t.label }}</RouterLink>
          </li>
          <li><RouterLink to="/calendar">截止日历</RouterLink></li>
          <li><RouterLink to="/feedback">纠错反馈</RouterLink></li>
        </ul>
      </div>

      <div class="app-footer__divider" aria-hidden="true" />

      <div class="app-footer__compliance">
        <p>本平台信息转载自公开渠道，请以官方原文为准；如信息有误请通过纠错反馈告知。</p>
        <p class="app-footer__copyright">
          演示环境说明：当前数据均为带「示例：」前缀的演示数据，不代表任何真实招聘信息。
        </p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  background: #111827;
  color: #9ca3af;
  padding: 32px 0;
  margin-top: auto;
}

.app-footer__inner {
  display: flex;
  gap: 48px;
  flex-wrap: wrap;
}

.app-footer__title {
  font-size: 14px;
  color: #e5e7eb;
  margin-bottom: 12px;
  font-weight: 500;
}

.app-footer__links ul {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
}

.app-footer__links a {
  color: #9ca3af;
  font-size: 13px;
}

.app-footer__links a:hover {
  color: #fff;
}

.app-footer__divider {
  width: 100%;
  height: 1px;
  background: #374151;
}

.app-footer__compliance p {
  margin: 4px 0;
  font-size: 13px;
}

.app-footer__copyright {
  color: #6b7280;
  font-size: 12px;
}
</style>
