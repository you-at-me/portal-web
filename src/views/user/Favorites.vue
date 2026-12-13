<script setup lang="ts">
/** 收藏夹（🔐）：收藏列表 + 单卡取消收藏 + 一键清空（方案 6.2） */
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Delete } from '@element-plus/icons-vue'
import InfoCard from '@/components/InfoCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { userApi } from '@/api/user'
import { resetFavoriteIds } from '@/composables/useFavorite'
import type { FavoriteItem, PageResult } from '@/types/api'

const pageData = ref<PageResult<FavoriteItem>>({ list: [], total: 0, pageNo: 1, pageSize: 10 })
const loading = ref(true)
const clearing = ref(false)
const pageNo = ref(1)
const pageSize = ref(10)

const hasFavorites = computed(() => pageData.value.total > 0)

async function fetchFavorites() {
  loading.value = true
  try {
    pageData.value = await userApi.getFavorites(pageNo.value, pageSize.value)
  } finally {
    loading.value = false
  }
}

/** 卡片内星标取消收藏：直接从列表移除，保持页面无刷新 */
function handleFavoriteChange(infoId: number, favorited: boolean) {
  if (favorited) return
  pageData.value.list = pageData.value.list.filter((item) => item.infoId !== infoId)
  pageData.value.total = Math.max(0, pageData.value.total - 1)
  // 当前页被清空但仍有其他收藏时，回退一页继续展示
  if (!pageData.value.list.length && pageData.value.total > 0) {
    if (pageNo.value > 1) pageNo.value -= 1
    void fetchFavorites()
  }
}

/** 一键清空全部收藏 */
async function handleClearAll() {
  clearing.value = true
  try {
    await userApi.clearFavorites()
    resetFavoriteIds()
    pageNo.value = 1
    ElMessage.success('已清空全部收藏')
    await fetchFavorites()
  } catch {
    /* 拦截器已提示 */
  } finally {
    clearing.value = false
  }
}

onMounted(fetchFavorites)
</script>

<template>
  <div class="page container">
    <header class="favorites-header">
      <div>
        <h1 class="page-title favorites-header__title">我的收藏</h1>
        <p v-if="hasFavorites" class="favorites-header__desc">
          共 {{ pageData.total }} 条收藏，点击卡片上的星标可取消收藏
        </p>
      </div>
      <el-popconfirm
        v-if="hasFavorites"
        title="确定清空全部收藏吗？此操作不可撤销"
        confirm-button-text="清空"
        cancel-button-text="取消"
        width="230"
        @confirm="handleClearAll"
      >
        <template #reference>
          <el-button type="danger" plain :icon="Delete" :loading="clearing">一键清空收藏</el-button>
        </template>
      </el-popconfirm>
    </header>

    <div v-loading="loading" class="favorites-list" :class="{ 'is-loading': loading }">
      <template v-if="pageData.list.length">
        <div v-for="item in pageData.list" :key="item.id" class="favorites-item">
          <InfoCard :info="item.info" @favorite-change="handleFavoriteChange" />
          <p class="favorites-item__time">{{ item.createTime }} 收藏</p>
        </div>

        <el-pagination
          v-model:current-page="pageNo"
          v-model:page-size="pageSize"
          :total="pageData.total"
          :page-sizes="[10, 20]"
          layout="total, prev, pager, next"
          class="favorites-pagination"
          aria-label="分页"
          @current-change="fetchFavorites"
          @size-change="() => { pageNo = 1; fetchFavorites() }"
        />
      </template>
      <EmptyState v-else-if="!loading" text="还没有收藏任何招聘信息">
        <el-button type="primary" tag="RouterLink" to="/list">去逛逛招聘信息</el-button>
      </EmptyState>
    </div>
  </div>
</template>

<style scoped>
.favorites-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 20px;
}

.favorites-header__title {
  margin-bottom: 6px;
}

.favorites-header__desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-tertiary);
}

.favorites-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 200px;
}

.favorites-item__time {
  margin: 6px 4px 0;
  font-size: 12px;
  color: var(--text-tertiary);
  text-align: right;
}

.favorites-pagination {
  justify-content: flex-end;
  margin-top: 8px;
}

@media (max-width: 575px) {
  .favorites-header {
    flex-direction: column;
    align-items: stretch;
  }

  .favorites-pagination {
    justify-content: center;
  }
}
</style>
