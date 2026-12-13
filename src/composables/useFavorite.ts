/** 收藏 composable：详情页 / 列表卡片 / 收藏列表共用 */
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { userApi } from '@/api/user'
import { useAuth } from './useAuth'
import { useUserStore } from '@/stores/user'

/** 当前用户的收藏 id 集合（模块级缓存：列表页多张卡片共享，仅首次请求） */
const favoriteIds = ref<Set<number>>(new Set())
let cachedToken: string | null = null
let idsLoaded = false
let loadingIds: Promise<void> | null = null

/** 登录后拉取收藏 id；未登录或已加载则直接返回 */
async function ensureFavoriteIds(): Promise<void> {
  const token = useUserStore().token
  if (!token) {
    cachedToken = null
    idsLoaded = false
    favoriteIds.value = new Set()
    return
  }
  if (cachedToken !== token) {
    // 登录用户变化：失效旧缓存
    cachedToken = token
    idsLoaded = false
    favoriteIds.value = new Set()
    loadingIds = null
  }
  if (idsLoaded) return
  if (loadingIds) return loadingIds
  loadingIds = userApi
    .getFavoriteIds()
    .then((ids) => {
      favoriteIds.value = ids
      idsLoaded = true
    })
    .catch(() => {
      /* 收藏态属辅助信息，失败静默（401 由拦截器统一处理） */
    })
    .finally(() => {
      loadingIds = null
    })
  return loadingIds
}

/** 清空本地收藏缓存（如收藏夹一键清空后调用，避免其他页面残留「已收藏」态） */
export function resetFavoriteIds() {
  favoriteIds.value = new Set()
  idsLoaded = true
}

export function useFavorite(initialInfoId?: number) {
  const { requireLogin } = useAuth()
  const submitting = ref(false)

  if (initialInfoId) void ensureFavoriteIds()

  const favorited = computed(() => (initialInfoId ? favoriteIds.value.has(initialInfoId) : false))

  async function toggle(infoId = initialInfoId): Promise<boolean> {
    if (!infoId) return false
    if (!requireLogin()) return false
    submitting.value = true
    try {
      const next = new Set(favoriteIds.value)
      if (next.has(infoId)) {
        await userApi.removeFavorite(infoId)
        next.delete(infoId)
        ElMessage.success('已取消收藏')
      } else {
        await userApi.addFavorite(infoId)
        next.add(infoId)
        ElMessage.success('收藏成功，可在「个人中心-收藏夹」查看')
      }
      favoriteIds.value = next
      return true
    } catch {
      return false
    } finally {
      submitting.value = false
    }
  }

  return { favorited, submitting, toggle }
}
