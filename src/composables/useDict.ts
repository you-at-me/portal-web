/** 字典 composable：响应式获取字典项与地区树 */
import { computed, onMounted, ref, type Ref } from 'vue'
import { useDictStore } from '@/stores/dict'
import type { DictItem, RegionNode } from '@/types/api'

export function useDict(typeCode?: string) {
  const dictStore = useDictStore()
  const items: Ref<DictItem[]> = ref([])
  const loading = ref(false)

  onMounted(async () => {
    if (!typeCode) return
    loading.value = true
    try {
      items.value = await dictStore.ensureDict(typeCode)
    } finally {
      loading.value = false
    }
  })

  return { items, loading }
}

export function useRegionTree() {
  const dictStore = useDictStore()
  const tree: Ref<RegionNode[]> = ref([])
  const loading = ref(false)

  onMounted(async () => {
    loading.value = true
    try {
      tree.value = await dictStore.ensureRegionTree()
    } finally {
      loading.value = false
    }
  })

  return { tree, loading }
}

export function useInfoTypeOptions() {
  const { items } = useDict('info_type')
  return computed(() => items.value)
}
