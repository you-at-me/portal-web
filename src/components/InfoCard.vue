<script setup lang="ts">
/** 信息卡片：标题、类型标签、地区、单位、截止日倒计时、浏览量、收藏（方案 6.2 列表页） */
import { computed, ref, watch } from 'vue'
import { View, Star, StarFilled } from '@element-plus/icons-vue'
import TypeTag from './TypeTag.vue'
import CountdownTag from './CountdownTag.vue'
import { useDictStore } from '@/stores/dict'
import { useFavorite } from '@/composables/useFavorite'
import { formatSalary, formatDate, formatCount } from '@/utils/format'
import type { RecruitmentInfo } from '@/types/api'

const props = defineProps<{ info: RecruitmentInfo }>()
const emit = defineEmits<{ 'favorite-change': [infoId: number, favorited: boolean] }>()

const dictStore = useDictStore()

const { favorited, submitting, toggle } = useFavorite(props.info.id)

/** 收藏数：点击时先乐观 ±1，接口（含 Mock 回写）返回后以最新值为准 */
const favoriteCount = ref(props.info.favoriteCount)
watch(
  () => props.info.favoriteCount,
  (val) => {
    favoriteCount.value = val
  },
)

async function handleFavorite() {
  const wasFavorited = favorited.value
  favoriteCount.value = Math.max(0, favoriteCount.value + (wasFavorited ? -1 : 1))
  const ok = await toggle(props.info.id)
  if (!ok || wasFavorited === favorited.value) {
    // 未登录 / 请求失败：回滚计数
    favoriteCount.value = Math.max(0, favoriteCount.value + (wasFavorited ? 1 : -1))
    return
  }
  emit('favorite-change', props.info.id, favorited.value)
}

const regionText = computed(() => {
  const label = dictStore.regionLabel(props.info.cityId ?? props.info.provinceId)
  return label || '不限地区'
})
</script>

<template>
  <article class="info-card">
    <div class="info-card__head">
      <h2 class="info-card__title">
        <RouterLink :to="`/info/${info.id}`">
          <span v-if="info.isTop" class="info-card__top">置顶</span>
          {{ info.title }}
        </RouterLink>
      </h2>
      <CountdownTag :register-end="info.registerEnd" />
    </div>

    <p class="info-card__company">
      {{ info.companyName }}
      <template v-if="info.positionName"> · {{ info.positionName }}</template>
    </p>

    <ul class="info-card__meta" aria-label="公告信息摘要">
      <li><TypeTag :type="info.infoType" /></li>
      <li class="meta-item">{{ regionText }}</li>
      <li v-if="info.education" class="meta-item">{{ info.education }}及以上</li>
      <li v-if="info.headcount" class="meta-item">招{{ info.headcount }}人</li>
      <li class="meta-item">{{ formatDate(info.publishTime) }}发布</li>
    </ul>

    <div class="info-card__foot">
      <span class="info-card__salary">{{ formatSalary(info.salaryMin, info.salaryMax) }}</span>
      <div class="info-card__foot-right">
        <span class="info-card__stat">
          <el-icon :size="14" aria-hidden="true"><View /></el-icon>
          <span>{{ formatCount(info.viewCount) }}</span>
        </span>
        <el-button
          text
          size="small"
          class="info-card__fav"
          :class="{ 'is-active': favorited }"
          :loading="submitting"
          :aria-pressed="favorited"
          :aria-label="favorited ? '取消收藏' : '收藏该职位'"
          @click="handleFavorite"
        >
          <el-icon :size="14" aria-hidden="true">
            <StarFilled v-if="favorited" />
            <Star v-else />
          </el-icon>
          <span>{{ formatCount(favoriteCount) }}</span>
        </el-button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.info-card {
  display: block;
  padding: 16px 20px;
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: box-shadow 0.2s, transform 0.2s;
}

.info-card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-1px);
}

.info-card__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.info-card__title {
  font-size: 16px;
  font-weight: 600;
  flex: 1;
  min-width: 0;
}

.info-card__title a {
  color: var(--text-primary);
  display: inline;
}

.info-card__title a:hover {
  color: var(--primary);
}

.info-card__title a {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.info-card__top {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--danger);
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 4px;
  -webkit-line-clamp: unset;
}

.info-card__company {
  margin: 8px 0;
  color: var(--text-secondary);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-card__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin: 0;
}

.meta-item {
  color: var(--text-secondary);
  font-size: 13px;
}

.info-card__foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
}

.info-card__salary {
  color: var(--danger);
  font-weight: 600;
}

.info-card__foot-right {
  display: inline-flex;
  align-items: center;
  gap: 14px;
}

.info-card__stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-tertiary);
  font-size: 12px;
}

/* 收藏入口：图标 + 数量，点击即收藏/取消收藏 */
.info-card__fav {
  height: auto;
  padding: 2px 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--text-tertiary);
}

.info-card__fav:hover {
  color: var(--fire-500);
  background: var(--primary-light);
}

.info-card__fav.is-active {
  color: var(--fire-500);
}

.info-card__fav .el-icon {
  margin-right: 3px;
}

@media (max-width: 575px) {
  .info-card {
    padding: 14px 16px;
  }
}
</style>
