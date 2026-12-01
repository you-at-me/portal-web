/** 信息类型常量：辅助色与展示映射（方案 附录C） */
import type { InfoType } from '@/types/api'

export interface TypeInfo {
  value: InfoType
  label: string
  color: string
  description: string
}

export const INFO_TYPES: TypeInfo[] = [
  { value: 'institution', label: '事业编', color: 'var(--type-institution)', description: '事业单位公开招聘' },
  { value: 'state_owned', label: '国央企', color: 'var(--type-state_owned)', description: '国企央企校招社招' },
  { value: 'civil_exam', label: '公考', color: 'var(--type-civil_exam)', description: '公务员选调警察招录' },
  { value: 'private', label: '私企', color: 'var(--type-private)', description: '地方私营企业招聘' },
  { value: 'foreign', label: '外企', color: 'var(--type-foreign)', description: '外资企业招聘' },
]

export function typeInfo(value: string): TypeInfo {
  return INFO_TYPES.find((t) => t.value === value) ?? INFO_TYPES[0]
}
