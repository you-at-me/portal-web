/**
 * 前端固定字典数据（低频变更，内置可免接口请求，筛选下拉秒开）
 * 与后端 sys_dict_item 初始化数据保持一致。
 */
import type { DictItem } from '@/types/api'

export const EDUCATION_OPTIONS: DictItem[] = [
  { id: 201, typeCode: 'education', itemValue: '不限', itemLabel: '不限', sortNo: 1 },
  { id: 202, typeCode: 'education', itemValue: '大专', itemLabel: '大专', sortNo: 2 },
  { id: 203, typeCode: 'education', itemValue: '本科', itemLabel: '本科', sortNo: 3 },
  { id: 204, typeCode: 'education', itemValue: '硕士', itemLabel: '硕士', sortNo: 4 },
  { id: 205, typeCode: 'education', itemValue: '博士', itemLabel: '博士', sortNo: 5 },
]

export const COMPANY_NATURE_OPTIONS: DictItem[] = [
  { id: 301, typeCode: 'company_nature', itemValue: '事业单位', itemLabel: '事业单位', sortNo: 1 },
  { id: 302, typeCode: 'company_nature', itemValue: '国有企业', itemLabel: '国有企业', sortNo: 2 },
  { id: 303, typeCode: 'company_nature', itemValue: '民营企业', itemLabel: '民营企业', sortNo: 3 },
  { id: 304, typeCode: 'company_nature', itemValue: '外资企业', itemLabel: '外资企业', sortNo: 4 },
  { id: 305, typeCode: 'company_nature', itemValue: '政府机关', itemLabel: '政府机关', sortNo: 5 },
]
