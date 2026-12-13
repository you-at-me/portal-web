/** 字典/地区 store：进程内缓存（对应后端 Redis 缓存语义） */
import { defineStore } from 'pinia'
import { portalApi } from '@/api/portal'
import { REGION_TREE } from '@/data/regions'
import type { DictItem, RegionNode } from '@/types/api'

interface DictState {
  dictMap: Record<string, DictItem[]>
  regionTree: RegionNode[]
  loaded: boolean
}

export const useDictStore = defineStore('dict', {
  state: (): DictState => ({
    dictMap: {},
    regionTree: [],
    loaded: false,
  }),

  getters: {
    /** 由缓存地区树解析「省 / 市 / 区」路径；树未加载时返回空串 */
    regionLabel: (state) => (id?: number | null): string => {
      if (!id) return ''
      const path: string[] = []
      const walk = (nodes: RegionNode[], target: number, trail: string[]): boolean => {
        for (const node of nodes) {
          if (node.id === target) {
            path.push(...trail, node.name)
            return true
          }
          if (node.children && walk(node.children, target, [...trail, node.name])) return true
        }
        return false
      }
      walk(state.regionTree, id, [])
      return path.join(' / ')
    },
  },

  actions: {
    async ensureDict(typeCode: string): Promise<DictItem[]> {
      if (this.dictMap[typeCode]?.length) return this.dictMap[typeCode]
      const items = await portalApi.getDict(typeCode)
      this.dictMap[typeCode] = items
      return items
    },

    async ensureRegionTree(): Promise<RegionNode[]> {
      // 行政区划为固定数据：直接使用内置数据源，零请求、秒开
      if (this.regionTree.length) return this.regionTree
      this.regionTree = REGION_TREE
      this.loaded = true
      return this.regionTree
    },
  },
})
