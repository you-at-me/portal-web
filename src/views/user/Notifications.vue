<script setup lang="ts">
/** 站内通知（🔐）：通知列表、未读角标、全部已读（方案 6.2） */
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import EmptyState from '@/components/EmptyState.vue'
import { userApi } from '@/api/user'
import { useUserStore } from '@/stores/user'
import type { Notification } from '@/types/api'

const userStore = useUserStore()
const notifications = ref<Notification[]>([])
const loading = ref(true)

const typeLabels: Record<Notification['type'], string> = {
  SYSTEM: '系统',
  DEADLINE_REMIND: '截止提醒',
  RESULT: '结果',
}

async function fetchNotifications() {
  loading.value = true
  try {
    notifications.value = await userApi.getNotifications()
    await userStore.refreshUnread()
  } finally {
    loading.value = false 
  }
}

async function markRead(item: Notification) {
  if (item.isRead) return
  try {
    await userApi.markRead(item.id)
    item.isRead = true
    await userStore.refreshUnread()
  } catch {
    /* 拦截器已提示 */
  }
}

async function markAllRead() {
  try {
    await userApi.markAllRead()
    notifications.value = notifications.value.map((n) => ({ ...n, isRead: true }))
    await userStore.refreshUnread()
    ElMessage.success('已全部标记为已读')
  } catch {
    /* 拦截器已提示 */
  }
}

function jumpRef(item: Notification) {
  void markRead(item)
  if (item.refId) return `/info/${item.refId}`
  return undefined
}

onMounted(fetchNotifications)
</script>

<template>
  <div class="page container notifications-page">
    <div class="notifications-header">
      <h1 class="page-title">站内通知</h1>
      <el-button type="primary" plain size="small" @click="markAllRead">全部已读</el-button>
    </div>

    <div v-loading="loading" class="notifications-list" :class="{ 'is-loading': loading }">
      <template v-if="notifications.length">
        <article
          v-for="item in notifications"
          :key="item.id"
          class="notification panel"
          :class="{ 'is-unread': !item.isRead }"
        >
          <span v-if="!item.isRead" class="notification__unread-dot" aria-label="未读" />
          <div class="notification__body">
            <header class="notification__head">
              <el-tag size="small" :type="item.type === 'DEADLINE_REMIND' ? 'danger' : item.type === 'RESULT' ? 'success' : 'info'">
                {{ typeLabels[item.type] }}
              </el-tag>
              <h2 class="notification__title">{{ item.title }}</h2>
            </header>
            <p v-if="item.content" class="notification__content">{{ item.content }}</p>
            <footer class="notification__foot">
              <time class="notification__time">{{ item.createTime }}</time>
              <RouterLink v-if="jumpRef(item)" :to="jumpRef(item)!" class="notification__link" @click="markRead(item)">
                查看相关公告 →
              </RouterLink>
            </footer>
          </div>
        </article>
      </template>
      <EmptyState v-else-if="!loading" text="暂无通知" />
    </div>
  </div>
</template>

<style scoped>
.notifications-page {
  max-width: 860px;
}

.notifications-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.notifications-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 200px;
}

.notification {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
}

.notification__unread-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  margin-top: 8px;
  border-radius: 50%;
  background: var(--danger);
}

.notification__unread-dot ~ .notification__body {
  margin-left: -20px;
  padding-left: 20px;
}

.notification__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.notification__title {
  font-size: 14px;
  font-weight: 600;
}

.notification__content {
  margin: 8px 0;
  color: var(--text-secondary);
  font-size: 13px;
}

.notification__foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.notification__time {
  font-size: 12px;
  color: var(--text-tertiary);
}

.notification__link {
  font-size: 13px;
}
</style>
