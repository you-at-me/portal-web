<script setup lang="ts">
/** 收藏夹（🔐）：收藏列表 + 取消收藏（方案 6.2） */
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import InfoCard from '@/components/InfoCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { userApi } from '@/api/user'
import type { FavoriteItem, PageResult } from '@/types/api'

const pageData = ref<PageResult<FavoriteItem>>({ list: [], total: 0, pageNo: 1, pageSize: 10 })
const loading = ref(true)
const pageNo = ref(1)
const pageSize = ref(10)

async function fetchFavorites() {
  loading.value = true
  try {
    pageData.value = await userApi.getFavorites(pageNo.value, pageSize.value)
  } finally {
    loading.value = false
  }
}

async function handleRemove(infoId: number) {
  try {
    await userApi.removeFavorite(infoId)
    ElMessage.success('已取消收藏')
    await fetchFavorites()
  } catch {
    /* 拦截器已提示 */
  }
}

onMounted(fetchFavorites)
</script>

<template>
  <div class="page container">
    <h1 class="page-title">我的收藏</h1>

    <div v-loading="loading" class="favorites-list" :class="{ 'is-loading': loading }">
      <template v-if="pageData.list.length">
        <div v-for="item in pageData.list" :key="item.id" class="favorites-item">
          <InfoCard :info="item.info" />
          <div class="favorites-item__actions">
            <span class="favorites-item__time">{{ item.createTime }} 收藏</span>
            <el-button type="danger" plain size="small" @click="handleRemove(item.infoId)">取消收藏</el-button>
          </div>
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
.favorites-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 200px;
}

.favorites-item__actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
}

.favorites-item__time {
  font-size: 12px;
  color: var(--text-tertiary);
}

.favorites-pagination {
  justify-content: flex-end;
  margin-top: 8px;
}

@media (max-width: 575px) {
  .favorites-pagination {
    justify-content: center;
  }
}
</style>
