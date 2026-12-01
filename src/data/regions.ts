/**
 * 全国行政区划（省→市→区县）前端固定数据
 * 说明：行政区划为低频变更的固定数据，直接内置可免去接口请求与等待，筛选下拉秒开；
 * 与后端 region 表（行政区划编码）保持一致，后续如接入完整区划可替换本文件。
 */
import type { RegionNode } from '@/types/api'

export const REGION_TREE: RegionNode[] = [
  { id: 110000, parentId: 0, level: 1, name: '北京市', shortName: '北京', children: [
    { id: 110100, parentId: 110000, level: 2, name: '北京市', shortName: '北京市', children: [
      { id: 110101, parentId: 110100, level: 3, name: '东城区' },
      { id: 110102, parentId: 110100, level: 3, name: '西城区' },
      { id: 110105, parentId: 110100, level: 3, name: '朝阳区' },
      { id: 110108, parentId: 110100, level: 3, name: '海淀区' },
    ] },
  ] },
  { id: 310000, parentId: 0, level: 1, name: '上海市', shortName: '上海', children: [
    { id: 310100, parentId: 310000, level: 2, name: '上海市', shortName: '上海市', children: [
      { id: 310101, parentId: 310100, level: 3, name: '黄浦区' },
      { id: 310104, parentId: 310100, level: 3, name: '徐汇区' },
      { id: 310115, parentId: 310100, level: 3, name: '浦东新区' },
    ] },
  ] },
  { id: 440000, parentId: 0, level: 1, name: '广东省', shortName: '广东', children: [
    { id: 440100, parentId: 440000, level: 2, name: '广州市', children: [
      { id: 440103, parentId: 440100, level: 3, name: '荔湾区' },
      { id: 440106, parentId: 440100, level: 3, name: '天河区' },
    ] },
    { id: 440300, parentId: 440000, level: 2, name: '深圳市', children: [
      { id: 440303, parentId: 440300, level: 3, name: '罗湖区' },
      { id: 440304, parentId: 440300, level: 3, name: '福田区' },
      { id: 440305, parentId: 440300, level: 3, name: '南山区' },
    ] },
  ] },
  { id: 320000, parentId: 0, level: 1, name: '江苏省', shortName: '江苏', children: [
    { id: 320100, parentId: 320000, level: 2, name: '南京市', children: [
      { id: 320102, parentId: 320100, level: 3, name: '玄武区' },
      { id: 320104, parentId: 320100, level: 3, name: '秦淮区' },
    ] },
    { id: 320500, parentId: 320000, level: 2, name: '苏州市', children: [
      { id: 320505, parentId: 320500, level: 3, name: '虎丘区' },
      { id: 320508, parentId: 320500, level: 3, name: '姑苏区' },
    ] },
  ] },
  { id: 330000, parentId: 0, level: 1, name: '浙江省', shortName: '浙江', children: [
    { id: 330100, parentId: 330000, level: 2, name: '杭州市', children: [
      { id: 330102, parentId: 330100, level: 3, name: '上城区' },
      { id: 330105, parentId: 330100, level: 3, name: '拱墅区' },
    ] },
    { id: 330200, parentId: 330000, level: 2, name: '宁波市', children: [
      { id: 330203, parentId: 330200, level: 3, name: '海曙区' },
    ] },
  ] },
  { id: 510000, parentId: 0, level: 1, name: '四川省', shortName: '四川', children: [
    { id: 510100, parentId: 510000, level: 2, name: '成都市', children: [
      { id: 510104, parentId: 510100, level: 3, name: '锦江区' },
      { id: 510107, parentId: 510100, level: 3, name: '武侯区' },
    ] },
  ] },
  { id: 420000, parentId: 0, level: 1, name: '湖北省', shortName: '湖北', children: [
    { id: 420100, parentId: 420000, level: 2, name: '武汉市', children: [
      { id: 420102, parentId: 420100, level: 3, name: '江岸区' },
      { id: 420103, parentId: 420100, level: 3, name: '江汉区' },
    ] },
  ] },
  { id: 610000, parentId: 0, level: 1, name: '陕西省', shortName: '陕西', children: [
    { id: 610100, parentId: 610000, level: 2, name: '西安市', children: [
      { id: 610102, parentId: 610100, level: 3, name: '新城区' },
      { id: 610113, parentId: 610100, level: 3, name: '雁塔区' },
    ] },
  ] },
  { id: 350000, parentId: 0, level: 1, name: '福建省', shortName: '福建', children: [
    { id: 350100, parentId: 350000, level: 2, name: '福州市', children: [
      { id: 350102, parentId: 350100, level: 3, name: '鼓楼区' },
    ] },
    { id: 350200, parentId: 350000, level: 2, name: '厦门市', children: [
      { id: 350203, parentId: 350200, level: 3, name: '思明区' },
    ] },
  ] },
  { id: 130000, parentId: 0, level: 1, name: '河北省', shortName: '河北', children: [
    { id: 130100, parentId: 130000, level: 2, name: '石家庄市', children: [
      { id: 130102, parentId: 130100, level: 3, name: '长安区' },
    ] },
  ] },
]

/** 按行政区划编码查找地区节点（一次性深度优先，数据量小） */
export function findRegion(id?: number | null): RegionNode | undefined {
  if (!id) return undefined
  for (const province of REGION_TREE) {
    if (province.id === id) return province
    for (const city of province.children ?? []) {
      if (city.id === id) return city
      for (const district of city.children ?? []) {
        if (district.id === id) return district
      }
    }
  }
  return undefined
}

/** 解析「省 / 市 / 区」路径文案 */
export function regionPath(id?: number | null): string {
  if (!id) return ''
  const parts: string[] = []
  let current = findRegion(id)
  while (current) {
    parts.unshift(current.name)
    current = findRegion(current.parentId)
  }
  return parts.join(' / ')
}
