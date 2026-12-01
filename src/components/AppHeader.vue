<script setup lang="ts">
/** 页头：导航 / 紧凑搜索 / 通知铃铛（未读角标）/ 用户菜单 / 移动端抽屉菜单 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, User, SwitchButton, Star, Setting, Message } from '@element-plus/icons-vue'
import SearchBar from './SearchBar.vue'
import { useUserStore } from '@/stores/user'
import { useDictStore } from '@/stores/dict'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const dictStore = useDictStore()

const mobileMenuOpen = ref(false)

// 预热地区树：列表卡片需要解析地区名称
onMounted(() => {
  void dictStore.ensureRegionTree()
})

const navItems = [
  { path: '/', label: '首页' },
  { path: '/list', label: '招聘信息' },
  { path: '/calendar', label: '截止日历' },
]

const activePath = computed(() => {
  if (route.path === '/') return '/'
  if (route.path.startsWith('/info') || route.path.startsWith('/list')) return '/list'
  if (route.path.startsWith('/calendar')) return '/calendar'
  return ''
})

// 未读数变化时机：登录态变化后刷新
watch(
  () => userStore.isLoggedIn,
  (loggedIn) => {
    if (loggedIn) void userStore.refreshUnread()
  },
  { immediate: true },
)

async function handleLogout() {
  await userStore.logout()
  mobileMenuOpen.value = false
  router.push('/')
}
</script>

<template>
  <header class="app-header">
    <div class="container app-header__inner">
      <RouterLink to="/" class="app-header__logo" aria-label="招聘信息聚合平台 首页">
        <svg class="app-header__logo-icon" viewBox="0 0 32 32" aria-hidden="true">
          <rect x="2" y="2" width="28" height="28" rx="6" fill="#2563EB" />
          <path d="M9 20V12a1 1 0 0 1 1-1h4.5a3.5 3.5 0 0 1 0 7H11.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" />
          <path d="M17 21l4-10 4 10" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M18.6 17.5h4.8" stroke="#fff" stroke-width="2.2" stroke-linecap="round" />
        </svg>
        <span class="app-header__logo-text">招聘聚合平台</span>
      </RouterLink>

      <nav class="app-header__nav" aria-label="主导航">
        <ul>
          <li v-for="item in navItems" :key="item.path">
            <RouterLink :to="item.path" :class="{ 'is-active': activePath === item.path }" :aria-current="activePath === item.path ? 'page' : undefined">
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>

      <div class="app-header__search">
        <SearchBar placeholder="搜索公告关键词" />
      </div>

      <div class="app-header__actions">
        <template v-if="userStore.isLoggedIn">
          <el-badge :value="userStore.unreadCount" :hidden="userStore.unreadCount === 0" :max="99">
            <RouterLink to="/user/notifications" class="app-header__icon-btn" aria-label="站内通知，查看未读消息">
              <el-icon :size="20"><Bell /></el-icon>
            </RouterLink>
          </el-badge>

          <el-dropdown trigger="click">
            <button class="app-header__user" type="button" aria-haspopup="menu">
              <el-icon :size="18" aria-hidden="true"><User /></el-icon>
              <span class="app-header__username">{{ userStore.user?.nickname ?? '用户' }}</span>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="router.push('/user/favorites')">
                  <el-icon><Star /></el-icon>我的收藏
                </el-dropdown-item>
                <el-dropdown-item @click="router.push('/user/subscription')">
                  <el-icon><Setting /></el-icon>订阅偏好
                </el-dropdown-item>
                <el-dropdown-item @click="router.push('/user/notifications')">
                  <el-icon><Message /></el-icon>站内通知
                </el-dropdown-item>
                <el-dropdown-item divided @click="handleLogout">
                  <el-icon><SwitchButton /></el-icon>退出登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>

        <template v-else>
          <RouterLink to="/login" class="el-button el-button--primary el-button--small app-header__auth-btn">登录</RouterLink>
          <RouterLink to="/register" class="el-button el-button--plain el-button--small app-header__auth-btn">注册</RouterLink>
        </template>

        <button
          class="app-header__hamburger"
          type="button"
          :aria-expanded="mobileMenuOpen"
          aria-controls="mobile-menu"
          aria-label="打开菜单"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- 移动端下拉菜单 -->
    <div v-show="mobileMenuOpen" id="mobile-menu" class="app-header__mobile">
      <nav aria-label="移动端导航">
        <ul>
          <li v-for="item in navItems" :key="item.path">
            <RouterLink :to="item.path" @click="mobileMenuOpen = false">{{ item.label }}</RouterLink>
          </li>
          <li v-if="userStore.isLoggedIn">
            <RouterLink to="/user/favorites" @click="mobileMenuOpen = false">我的收藏</RouterLink>
          </li>
          <li v-if="userStore.isLoggedIn">
            <RouterLink to="/user/subscription" @click="mobileMenuOpen = false">订阅偏好</RouterLink>
          </li>
          <li v-if="userStore.isLoggedIn">
            <RouterLink to="/user/notifications" @click="mobileMenuOpen = false">站内通知</RouterLink>
          </li>
          <li v-if="!userStore.isLoggedIn">
            <RouterLink to="/login" @click="mobileMenuOpen = false">登录</RouterLink>
          </li>
          <li v-if="!userStore.isLoggedIn">
            <RouterLink to="/register" @click="mobileMenuOpen = false">注册</RouterLink>
          </li>
          <li v-if="userStore.isLoggedIn">
            <a href="#" role="button" @click.prevent="handleLogout">退出登录</a>
          </li>
        </ul>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 1000;
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-color);
  box-shadow: var(--shadow-sm);
}

.app-header__inner {
  display: flex;
  align-items: center;
  gap: 20px;
  height: var(--header-height);
}

.app-header__logo {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.app-header__logo-icon {
  width: 32px;
  height: 32px;
}

.app-header__logo-text {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
}

.app-header__nav {
  flex-shrink: 0;
}

.app-header__nav ul {
  display: flex;
  gap: 4px;
  margin: 0;
}

.app-header__nav a {
  display: block;
  padding: 8px 14px;
  color: var(--text-secondary);
  font-size: 15px;
  border-radius: var(--radius-md);
  transition: color 0.2s, background 0.2s;
}

.app-header__nav a:hover,
.app-header__nav a.is-active {
  color: var(--primary);
  background: var(--primary-light);
  font-weight: 500;
}

.app-header__search {
  flex: 1;
  max-width: 320px;
}

.app-header__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
  flex-shrink: 0;
}

.app-header__icon-btn {
  display: inline-flex;
  color: var(--text-secondary);
  padding: 8px;
  border-radius: 50%;
  transition: color 0.2s;
}

.app-header__icon-btn:hover {
  color: var(--primary);
}

.app-header__user {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: none;
  background: none;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 14px;
  border-radius: var(--radius-md);
}

.app-header__user:hover {
  background: var(--primary-light);
}

.app-header__username {
  max-width: 96px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-header__auth-btn {
  white-space: nowrap;
}

.app-header__hamburger {
  display: none;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  width: 40px;
  height: 40px;
  padding: 8px;
  border: none;
  background: none;
  cursor: pointer;
}

.app-header__hamburger span {
  display: block;
  height: 2px;
  background: var(--text-primary);
  border-radius: 2px;
}

.app-header__mobile {
  display: none;
  border-top: 1px solid var(--border-color);
  background: var(--bg-card);
  padding: 8px 16px 12px;
}

.app-header__mobile a {
  display: block;
  padding: 12px 8px;
  color: var(--text-primary);
  font-size: 15px;
  border-radius: var(--radius-md);
}

.app-header__mobile a:hover {
  background: var(--primary-light);
  color: var(--primary);
}

/* 基础响应式：≥768px 栅格折叠（方案 附录C） */
@media (max-width: 991px) {
  .app-header__search {
    display: none;
  }
}

@media (max-width: 767px) {
  .app-header__nav {
    display: none;
  }

  .app-header__auth-btn {
    display: none;
  }

  .app-header__hamburger {
    display: flex;
  }

  .app-header__mobile {
    display: block;
  }
}
</style>
