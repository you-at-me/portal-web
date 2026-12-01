/** 收藏 composable：详情页/收藏列表共用 */
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { userApi } from '@/api/user'
import { useAuth } from './useAuth'

export function useFavorite(initialInfoId?: number) {
  const { requireLogin } = useAuth()
  const favorited = ref(false)
  const submitting = ref(false)

  if (initialInfoId) {
    void userApi.getFavoriteIds().then((ids) => {
      favorited.value = ids.has(initialInfoId)
    })
  }

  async function toggle(infoId: number): Promise<boolean> {
    if (!requireLogin()) return false
    submitting.value = true
    try {
      if (favorited.value) {
        await userApi.removeFavorite(infoId)
        favorited.value = false
        ElMessage.success('已取消收藏')
      } else {
        await userApi.addFavorite(infoId)
        favorited.value = true
        ElMessage.success('收藏成功，可在「个人中心-收藏夹」查看')
      }
      return true
    } catch {
      return false
    } finally {
      submitting.value = false
    }
  }

  return { favorited, submitting, toggle }
}
