<script setup lang="ts">
/** 站内通知（🔐）：未读数量角标、单条点击已读、全部已读（方案 6.2） */
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import EmptyState from '@/components/EmptyState.vue'
import { userApi } from '@/api/user'
import { useUserStore } from '@/stores/user'
import type { Notification } from '@/types/api'

const userStore = useUserStore()
const notifications = ref<Notification[]>([])
const loading = ref(true)

const unreadCount = computed(() => notifications.value.filter((n) => !n.isRead).length)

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
  if (!unreadCount.value) return
  try {
    await userApi.markAllRead()
    notifications.value = notifications.value.map((n) => ({ ...n, isRead: true }))
    await userStore.refreshUnread()
    ElMessage.success('已全部标记为已读')
  } catch {
    /* 拦截器已提示 */
  }
}

onMounted(fetchNotifications)
</script>

<template>
  <div class="page container notifications-page">
    <div class="notifications-header">
      <div class="notifications-header__main">
        <h1 class="page-title notifications-header__title">站内通知</h1>
        <span v-if="unreadCount" class="notifications-header__unread" role="status">
          <span class="notifications-header__dot" aria-hidden="true" />
          {{ unreadCount }} 条未读
        </span>
      </div>
      <el-button type="primary" plain size="small" :disabled="!unreadCount" @click="markAllRead">全部已读</el-button>
    </div>

    <div v-loading="loading" class="notifications-list" :class="{ 'is-loading': loading }">
      <template v-if="notifications.length">
        <article
          v-for="item in notifications"
          :key="item.id"
          class="notification panel"
          :class="{ 'is-unread': !item.isRead }"
          :tabindex="item.isRead ? undefined : 0"
          @click="markRead(item)"
          @keydown.enter.prevent="markRead(item)"
          @keydown.space.prevent="markRead(item)"
        >
          <span v-if="!item.isRead" class="notification__unread-dot" aria-label="未读" />
          <div class="notification__body">
            <header class="notification__head">
              <el-tag
                size="small"
                :type="item.type === 'DEADLINE_REMIND' ? 'danger' : item.type === 'RESULT' ? 'success' : 'info'"
              >
                {{ typeLabels[item.type] }}
              </el-tag>
              <h2 class="notification__title">{{ item.title }}</h2>
              <RouterLink
                v-if="item.refId"
                :to="`/info/${item.refId}`"
                class="notification__link"
                @click.stop="markRead(item)"
              >
                查看相关公告 →
              </RouterLink>
            </header>
            <p v-if="item.content" class="notification__content">{{ item.content }}</p>
            <footer class="notification__foot">
              <time class="notification__time">{{ item.createTime }}</time>
              <span v-if="!item.isRead" class="notification__hint">点击卡片标记为已读</span>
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
  gap: 12px;
  margin-bottom: 20px;
}

.notifications-header__main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.notifications-header__title {
  margin-bottom: 0;
}

.notifications-header__unread {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  font-size: 12px;
  color: var(--danger);
  background: #fef2f2;
  border-radius: 999px;
}

.notifications-header__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--danger);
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
  cursor: pointer;
  transition: box-shadow 0.2s;
}

.notification:hover {
  box-shadow: var(--shadow-md);
}

/* 未读卡片：左侧红点 + 淡红底强调 */
.notification.is-unread {
  background: #fffaf8;
}

.notification__unread-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  margin-top: 8px;
  border-radius: 50%;
  background: var(--danger);
}

.notification__body {
  flex: 1;
  min-width: 0;
}

.notification__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.notification__title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
}

.notification__link {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--fire-600);
}

.notification__link:hover {
  color: var(--fire-500);
  text-decoration: underline;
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
  gap: 12px;
}

.notification__time {
  font-size: 12px;
  color: var(--text-tertiary);
}

.notification__hint {
  font-size: 12px;
  color: var(--text-tertiary);
}

@media (max-width: 575px) {
  .notification__head {
    flex-wrap: wrap;
  }

  .notification__link {
    margin-left: auto;
  }
}
</style>
