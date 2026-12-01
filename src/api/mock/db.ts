/**
 * Mock 数据层 —— 后端未就绪期间的本地演示数据。
 * 硬性约束：所有演示数据以「示例：」前缀标注，不虚构真实招聘信息（方案 1.3/附录B）。
 * 后端就绪后（VITE_USE_MOCK=false）此目录不再参与打包路径。
 */
import dayjs from 'dayjs'
import type {
  Announcement,
  DictItem,
  InfoType,
  Notification,
  RecruitmentInfo,
  RegionNode,
  SourceChannel,
  Subscription,
  User,
} from '@/types/api'

// ---------------- 地区树（全国省市区演示子集，行政区划编码与真实编码一致） ----------------

export const regionTree: RegionNode[] = [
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

export function findRegion(id?: number | null): RegionNode | undefined {
  if (!id) return undefined
  for (const province of regionTree) {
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

// ---------------- 字典 ----------------

export const dictItems: DictItem[] = [
  // info_type 五类（方案 1.1）
  { id: 101, typeCode: 'info_type', itemValue: 'institution', itemLabel: '事业编', sortNo: 1 },
  { id: 102, typeCode: 'info_type', itemValue: 'state_owned', itemLabel: '国央企', sortNo: 2 },
  { id: 103, typeCode: 'info_type', itemValue: 'civil_exam', itemLabel: '公考', sortNo: 3 },
  { id: 104, typeCode: 'info_type', itemValue: 'private', itemLabel: '私企', sortNo: 4 },
  { id: 105, typeCode: 'info_type', itemValue: 'foreign', itemLabel: '外企', sortNo: 5 },
  // education
  { id: 201, typeCode: 'education', itemValue: '不限', itemLabel: '不限', sortNo: 1 },
  { id: 202, typeCode: 'education', itemValue: '大专', itemLabel: '大专', sortNo: 2 },
  { id: 203, typeCode: 'education', itemValue: '本科', itemLabel: '本科', sortNo: 3 },
  { id: 204, typeCode: 'education', itemValue: '硕士', itemLabel: '硕士', sortNo: 4 },
  { id: 205, typeCode: 'education', itemValue: '博士', itemLabel: '博士', sortNo: 5 },
  // company_nature
  { id: 301, typeCode: 'company_nature', itemValue: '事业单位', itemLabel: '事业单位', sortNo: 1 },
  { id: 302, typeCode: 'company_nature', itemValue: '国有企业', itemLabel: '国有企业', sortNo: 2 },
  { id: 303, typeCode: 'company_nature', itemValue: '民营企业', itemLabel: '民营企业', sortNo: 3 },
  { id: 304, typeCode: 'company_nature', itemValue: '外资企业', itemLabel: '外资企业', sortNo: 4 },
  { id: 305, typeCode: 'company_nature', itemValue: '政府机关', itemLabel: '政府机关', sortNo: 5 },
]

export function infoTypeLabel(value: string): string {
  return dictItems.find((d) => d.typeCode === 'info_type' && d.itemValue === value)?.itemLabel ?? value
}

// ---------------- 招聘信息生成（5 类 × 9 条 = 45 条，全部「示例：」前缀） ----------------

interface InfoSeed {
  title: string
  company: string
  position: string
  industry: string
  nature: string
  education: string
  headcount: number
  salary: [number, number] | null
}

const seeds: Record<InfoType, InfoSeed[]> = {
  institution: [
    { title: '示例：某某市2026年事业单位公开招聘工作人员公告', company: '示例：某某市人力资源和社会保障局', position: '综合管理岗', industry: '公共服务', nature: '事业单位', education: '本科', headcount: 25, salary: null },
    { title: '示例：某某区教育局所属学校公开招聘教师公告', company: '示例：某某区教育局', position: '中学语文教师', industry: '教育', nature: '事业单位', education: '本科', headcount: 18, salary: null },
    { title: '示例：某某市卫生健康委员会直属医院招聘公告', company: '示例：某某市第一人民医院', position: '临床医师', industry: '医疗卫生', nature: '事业单位', education: '硕士', headcount: 12, salary: null },
    { title: '示例：某某市图书馆公开招聘管理人员公告', company: '示例：某某市图书馆', position: '读者服务岗', industry: '文化', nature: '事业单位', education: '本科', headcount: 3, salary: null },
    { title: '示例：某某县融媒体中心公开招聘工作人员公告', company: '示例：某某县融媒体中心', position: '新媒体编辑', industry: '传媒', nature: '事业单位', education: '大专', headcount: 5, salary: null },
    { title: '示例：某某市气象局公开招聘专业技术人才公告', company: '示例：某某市气象局', position: '气象预报岗', industry: '气象', nature: '事业单位', education: '硕士', headcount: 2, salary: null },
    { title: '示例：某某研究院公开招聘科研助理公告', company: '示例：某某应用技术研究院', position: '科研助理', industry: '科研', nature: '事业单位', education: '硕士', headcount: 8, salary: null },
    { title: '示例：某某市公证处公开招聘公证员助理公告', company: '示例：某某市公证处', position: '公证员助理', industry: '法律服务', nature: '事业单位', education: '本科', headcount: 4, salary: null },
    { title: '示例：某某职业技术学院公开招聘实训指导教师公告', company: '示例：某某职业技术学院', position: '实训指导教师', industry: '教育', nature: '事业单位', education: '本科', headcount: 6, salary: null },
  ],
  state_owned: [
    { title: '示例：某某集团2026届校园招聘公告', company: '示例：某某能源集团有限公司', position: '管培生（集团本部）', industry: '能源', nature: '国有企业', education: '本科', headcount: 60, salary: [8, 14] },
    { title: '示例：某某铁路局社会招聘公告', company: '示例：某某铁路局集团', position: '线路工程师', industry: '轨道交通', nature: '国有企业', education: '本科', headcount: 40, salary: [7, 12] },
    { title: '示例：某某银行某某分行春季校园招聘公告', company: '示例：某某银行某某分行', position: '客户经理', industry: '金融', nature: '国有企业', education: '本科', headcount: 30, salary: [9, 15] },
    { title: '示例：某某烟草公司公开招聘公告', company: '示例：某某省烟草公司某某市公司', position: '专卖管理岗', industry: '烟草', nature: '国有企业', education: '本科', headcount: 10, salary: [8, 13] },
    { title: '示例：某某电力公司2026年高校毕业生招聘公告', company: '示例：某某省电力有限公司', position: '电气工程类岗位', industry: '电力', nature: '国有企业', education: '本科', headcount: 80, salary: [8, 15] },
    { title: '示例：某某通信集团某省公司社会招聘公告', company: '示例：某某通信集团某省分公司', position: '网络优化工程师', industry: '通信', nature: '国有企业', education: '本科', headcount: 15, salary: [9, 16] },
    { title: '示例：某某港口集团公开招聘公告', company: '示例：某某港口集团有限公司', position: '口岸物流岗', industry: '物流', nature: '国有企业', education: '大专', headcount: 20, salary: [6, 10] },
    { title: '示例：某某航空食品公司招聘公告', company: '示例：某某航空食品有限公司', position: '质量管理专员', industry: '航空服务', nature: '国有企业', education: '大专', headcount: 6, salary: [5, 9] },
    { title: '示例：某某水务集团2026年招聘公告', company: '示例：某某市水务集团有限公司', position: '给排水工程师', industry: '市政', nature: '国有企业', education: '本科', headcount: 12, salary: [7, 12] },
  ],
  civil_exam: [
    { title: '示例：某某省2026年度公务员录用考试公告', company: '示例：某某省公务员局', position: '省直机关综合岗', industry: '机关', nature: '政府机关', education: '本科', headcount: 1200, salary: null },
    { title: '示例：某某市2026年选调生招录公告', company: '示例：某某市委组织部', position: '选调生', industry: '机关', nature: '政府机关', education: '本科', headcount: 50, salary: null },
    { title: '示例：某某省公安机关招录人民警察公告', company: '示例：某某省公安厅', position: '执法勤务警员', industry: '公安', nature: '政府机关', education: '大专', headcount: 300, salary: null },
    { title: '示例：某某市法院系统公开招聘法官助理公告', company: '示例：某某市中级人民法院', position: '法官助理', industry: '司法', nature: '政府机关', education: '本科', headcount: 25, salary: null },
    { title: '示例：某某省税务系统公务员招录公告', company: '示例：国家税务总局某某省税务局', position: '税收征管岗', industry: '税务', nature: '政府机关', education: '本科', headcount: 90, salary: null },
    { title: '示例：某某市市场监督管理局公务员招录公告', company: '示例：某某市市场监督管理局', position: '市场监管岗', industry: '市场监管', nature: '政府机关', education: '本科', headcount: 18, salary: null },
    { title: '示例：某某省2026年乡镇机关公务员招录公告', company: '示例：某某省人力资源和社会保障厅', position: '乡镇综合岗', industry: '乡镇机关', nature: '政府机关', education: '大专', headcount: 200, salary: null },
    { title: '示例：某某市海关缉私局招录公告', company: '示例：某某海关缉私局', position: '缉私警察', industry: '海关', nature: '政府机关', education: '本科', headcount: 12, salary: null },
    { title: '示例：某某省监狱系统公务员招录公告', company: '示例：某某省监狱管理局', position: '教育改造岗', industry: '司法', nature: '政府机关', education: '本科', headcount: 45, salary: null },
  ],
  private: [
    { title: '示例：某某科技公司2026年春季社会招聘', company: '示例：某某科技有限公司', position: 'Java 后端开发工程师', industry: '互联网', nature: '民营企业', education: '本科', headcount: 20, salary: [15, 28] },
    { title: '示例：某某电商平台招聘运营专员', company: '示例：某某电商有限公司', position: '电商运营专员', industry: '电子商务', nature: '民营企业', education: '大专', headcount: 10, salary: [7, 12] },
    { title: '示例：某某智能制造公司招聘机械工程师', company: '示例：某某智能制造有限公司', position: '机械设计工程师', industry: '装备制造', nature: '民营企业', education: '本科', headcount: 8, salary: [10, 18] },
    { title: '示例：某某餐饮连锁招聘区域经理', company: '示例：某某餐饮管理有限公司', position: '区域运营经理', industry: '餐饮', nature: '民营企业', education: '大专', headcount: 5, salary: [9, 15] },
    { title: '示例：某某物流公司招聘车队调度', company: '示例：某某物流有限公司', position: '车队调度员', industry: '物流', nature: '民营企业', education: '不限', headcount: 6, salary: [6, 9] },
    { title: '示例：某某广告公司招聘资深设计师', company: '示例：某某广告传媒有限公司', position: '视觉设计师', industry: '广告传媒', nature: '民营企业', education: '大专', headcount: 4, salary: [8, 14] },
    { title: '示例：某某教育科技公司招聘课程顾问', company: '示例：某某教育科技有限公司', position: '课程顾问', industry: '教育服务', nature: '民营企业', education: '大专', headcount: 15, salary: [6, 12] },
    { title: '示例：某某建筑公司招聘造价工程师', company: '示例：某某建筑工程有限公司', position: '安装造价工程师', industry: '建筑', nature: '民营企业', education: '本科', headcount: 7, salary: [9, 16] },
    { title: '示例：某某农业科技公司招聘农艺师', company: '示例：某某农业科技有限公司', position: '种植技术员', industry: '现代农业', nature: '民营企业', education: '大专', headcount: 5, salary: [5, 8] },
  ],
  foreign: [
    { title: '示例：某某外企招聘行政专员（英语流利）', company: '示例：某某（中国）贸易有限公司', position: '行政专员', industry: '贸易', nature: '外资企业', education: '本科', headcount: 3, salary: [9, 13] },
    { title: '示例：某某软件外企招聘测试工程师', company: '示例：某某软件科技（某某）有限公司', position: '软件测试工程师', industry: '软件', nature: '外资企业', education: '本科', headcount: 6, salary: [13, 22] },
    { title: '示例：某某快消外企招聘品牌管培生', company: '示例：某某快消品（中国）有限公司', position: '品牌管理培训生', industry: '快消', nature: '外资企业', education: '本科', headcount: 10, salary: [11, 16] },
    { title: '示例：某某汽车零部件外企招聘质量工程师', company: '示例：某某汽车系统（某某）有限公司', position: 'SQE 供应商质量工程师', industry: '汽车零部件', nature: '外资企业', education: '本科', headcount: 4, salary: [12, 20] },
    { title: '示例：某某制药外企招聘医学信息沟通专员', company: '示例：某某制药（中国）有限公司', position: '医学信息沟通专员', industry: '医药', nature: '外资企业', education: '本科', headcount: 12, salary: [10, 18] },
    { title: '示例：某某物流外企招聘国际货运客服', company: '示例：某某国际货运（某某）有限公司', position: '国际货运客服', industry: '国际物流', nature: '外资企业', education: '大专', headcount: 8, salary: [7, 11] },
    { title: '示例：某某银行外企招聘合规分析师', company: '示例：某某银行（中国）有限公司', position: '合规分析师', industry: '金融', nature: '外资企业', education: '硕士', headcount: 2, salary: [16, 26] },
    { title: '示例：某某电子外企招聘采购专员', company: '示例：某某电子（某某）有限公司', position: '采购专员', industry: '电子制造', nature: '外资企业', education: '本科', headcount: 5, salary: [9, 14] },
    { title: '示例：某某咨询外企招聘商业分析师', company: '示例：某某咨询（上海）有限公司', position: '商业分析师', industry: '咨询服务', nature: '外资企业', education: '硕士', headcount: 4, salary: [15, 25] },
  ],
}

/** 与真实后端一致的公告正文结构（HTML 已按白名单约束生成，C 端 v-html 渲染安全） */
function buildContent(seed: InfoSeed, region: string): string {
  return `
<h2>一、招聘单位及岗位</h2>
<p>本次公开招聘单位为<strong>${seed.company}</strong>，工作地点位于${region}。招聘岗位：<strong>${seed.position}</strong>，共 ${seed.headcount} 人。</p>
<h2>二、应聘条件</h2>
<ul>
  <li>学历要求：${seed.education}及以上；</li>
  <li>具有良好的政治素质和道德品行；</li>
  <li>具备岗位所需的专业知识和工作能力；</li>
  <li>身体健康，符合岗位体检标准。</li>
</ul>
<h2>三、报名方式</h2>
<p>请于报名时间内登录报名系统提交个人信息，并按要求上传相关证明材料扫描件。报名入口与原文来源见页面下方链接。</p>
<h2>四、注意事项</h2>
<p><em>本条信息为平台演示数据，仅用于功能展示。请以官方发布渠道的原文为准。</em></p>
`.trim()
}

export const recruitmentInfos: RecruitmentInfo[] = buildInfos()

function buildInfos(): RecruitmentInfo[] {
  const types: InfoType[] = ['institution', 'state_owned', 'civil_exam', 'private', 'foreign']
  const provinces = regionTree
  // 截止日偏移：覆盖已截止 / 今日截止 / <3 天 / 一月内 / 更远等场景
  const endOffsets = [-4, 0, 1, 2, 3, 6, 10, 16, 25]
  const list: RecruitmentInfo[] = []
  let id = 1000

  types.forEach((type, tIdx) => {
    seeds[type].forEach((seed, i) => {
      const province = provinces[(tIdx * 2 + i) % provinces.length]
      const cities = province.children ?? []
      const city = cities[i % Math.max(cities.length, 1)] ?? province
      const districts = city.children ?? []
      const district = districts[i % Math.max(districts.length, 1)]
      const registerEnd = dayjs().add(endOffsets[i], 'day')
      const registerStart = registerEnd.subtract(18, 'day')
      const publishTime = dayjs().subtract((endOffsets.length - i) * 2, 'day').hour(9 + (i % 8)).minute(i * 7 % 60)
      const channel: SourceChannel = i % 5 === 0 ? 'import' : i % 7 === 0 ? 'crawler' : 'manual'
      list.push({
        id: id++,
        title: seed.title,
        infoType: type,
        companyName: seed.company,
        companyNature: seed.nature,
        industry: seed.industry,
        provinceId: province.id,
        cityId: city.id,
        districtId: district?.id,
        workAddress: `${regionText(province, city, district)}${seed.industry}园区${1 + (i % 9)}号`,
        positionName: seed.position,
        headcount: seed.headcount,
        salaryMin: seed.salary?.[0],
        salaryMax: seed.salary?.[1],
        education: seed.education,
        content: buildContent(seed, regionText(province, city, district)),
        registerStart: registerStart.format('YYYY-MM-DD'),
        registerEnd: registerEnd.format('YYYY-MM-DD'),
        examTime: registerEnd.add(20, 'day').format('YYYY-MM-DD'),
        applyUrl: 'https://example.com/demo-apply',
        sourceUrl: 'https://example.com/demo-source',
        sourceChannel: channel,
        isTop: tIdx === 0 && i < 2,
        viewCount: 320 + ((id * 173) % 4200),
        favoriteCount: 12 + ((id * 61) % 300),
        publishTime: publishTime.format('YYYY-MM-DD HH:mm:ss'),
      })
    })
  })
  return list
}

function regionText(province: RegionNode, city: RegionNode, district?: RegionNode): string {
  const name = (r?: RegionNode) => (r ? r.name.replace(/省|市辖区/, '') : '')
  const provinceName = province.name.replace(/[省市]$/, '')
  return `${provinceName}${name(city) === provinceName ? '' : name(city)}${district ? name(district) : ''} `
}

// ---------------- 轮播公告 / 热门词 ----------------

export const announcements: Announcement[] = [
  { id: 1, title: '示例：平台正式上线试运行公告', summary: '平台已聚合五类招聘信息源，试运行期间欢迎通过纠错反馈提交问题。', linkUrl: '/list' },
  { id: 2, title: '示例：某某省公务员考试报名即将开始', summary: '2026 年度公务员录用考试报名通道即将开启，请及时关注。', linkUrl: '/list?infoType=civil_exam' },
  { id: 3, title: '示例：某某集团校园招聘专场上线', summary: '多家国央企 2026 届校招公告已发布，截止日历支持提醒订阅。', linkUrl: '/list?infoType=state_owned' },
  { id: 4, title: '示例：事业单位公开招聘信息更新说明', summary: '本周新增多省市事业单位公开招聘公告，请以官方原文为准。', linkUrl: '/list?infoType=institution' },
  { id: 5, title: '示例：关于信息来源与版权标注的声明', summary: '本平台信息转载自公开渠道，均标注来源链接，请以官方原文为准。', linkUrl: '/list' },
]

export const hotKeywords = ['事业单位', '公务员', '教师', '国企校招', '银行', '护士', '社区工作者', '选调生', 'Java', '会计']

// ---------------- 用户 / 会话 / 收藏 / 订阅 / 通知（localStorage 持久化） ----------------

const K_USERS = 'mock_users'
const K_TOKEN_MAP = 'mock_token_map'
const K_FAVORITES = 'mock_favorites'
const K_SUBSCRIPTION = 'mock_subscription'
const K_NOTIFICATIONS = 'mock_notifications'
const K_FEEDBACKS = 'mock_feedbacks'
const K_CAPTCHA = 'mock_captcha'

interface StoredUser extends User {
  passwordHash: string
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

// 预置演示账号：13800000000 / Demo@123456（登录页有提示）
function ensureSeedUser() {
  const users = read<StoredUser[]>(K_USERS, [])
  if (!users.some((u) => u.phone === '13800000000')) {
    users.push({ id: 1, nickname: '示例用户', phone: '13800000000', email: 'demo@example.com', passwordHash: 'Demo@123456' })
    write(K_USERS, users)
  }
}
ensureSeedUser()

export function nextUserId(): number {
  const users = read<StoredUser[]>(K_USERS, [])
  return users.length ? Math.max(...users.map((u) => u.id)) + 1 : 1
}

export function findUserByAccount(account: string): StoredUser | undefined {
  return read<StoredUser[]>(K_USERS, []).find((u) => u.phone === account || u.email === account)
}

export function createUser(nickname: string, account: string, password: string): StoredUser {
  const users = read<StoredUser[]>(K_USERS, [])
  const isEmail = account.includes('@')
  const user: StoredUser = {
    id: nextUserId(),
    nickname,
    phone: isEmail ? undefined : account,
    email: isEmail ? account : undefined,
    passwordHash: password,
  }
  users.push(user)
  write(K_USERS, users)
  return user
}

export function issueToken(userId: number): string {
  const token = `mock-token-${userId}-${Date.now()}`
  const map = read<Record<string, number>>(K_TOKEN_MAP, {})
  map[token] = userId
  write(K_TOKEN_MAP, map)
  return token
}

export function revokeToken(token: string) {
  const map = read<Record<string, number>>(K_TOKEN_MAP, {})
  delete map[token]
  write(K_TOKEN_MAP, map)
}

export function currentUserId(token?: string | null): number | null {
  if (!token) return null
  const map = read<Record<string, number>>(K_TOKEN_MAP, {})
  return map[token] ?? null
}

export function getUserById(id: number): User | undefined {
  const stored = read<StoredUser[]>(K_USERS, []).find((u) => u.id === id)
  if (!stored) return undefined
  const { passwordHash: _passwordHash, ...user } = stored
  return user
}

// 收藏
export interface FavoriteRecord { id: number; userId: number; infoId: number; createTime: string }

function favoritesKey(userId: number) {
  return `${K_FAVORITES}_${userId}`
}

export function getFavorites(userId: number): FavoriteRecord[] {
  return read<FavoriteRecord[]>(favoritesKey(userId), [])
}

export function isFavorite(userId: number, infoId: number): boolean {
  return getFavorites(userId).some((f) => f.infoId === infoId)
}

export function addFavorite(userId: number, infoId: number) {
  if (isFavorite(userId, infoId)) return
  const list = getFavorites(userId)
  list.push({ id: Date.now(), userId, infoId, createTime: dayjs().format('YYYY-MM-DD HH:mm:ss') })
  write(favoritesKey(userId), list)
  const info = recruitmentInfos.find((i) => i.id === infoId)
  if (info) info.favoriteCount += 1
}

export function removeFavorite(userId: number, infoId: number) {
  write(favoritesKey(userId), getFavorites(userId).filter((f) => f.infoId !== infoId))
  const info = recruitmentInfos.find((i) => i.id === infoId)
  if (info && info.favoriteCount > 0) info.favoriteCount -= 1
}

// 订阅偏好
const defaultSubscription: Subscription = { infoTypes: [], provinceIds: [], cityIds: [], remindEnabled: true, remindDays: 3 }

export function getSubscription(userId: number): Subscription {
  return read(`${K_SUBSCRIPTION}_${userId}`, defaultSubscription)
}

export function saveSubscription(userId: number, sub: Subscription) {
  write(`${K_SUBSCRIPTION}_${userId}`, sub)
}

// 通知
export function getNotifications(userId: number): Notification[] {
  const key = `${K_NOTIFICATIONS}_${userId}`
  if (!localStorage.getItem(key)) {
    // 首次访问生成 3 条示例通知
    const list: Notification[] = [
      { id: 1, title: '截止提醒：您关注的招聘信息即将截止报名', content: '「示例：某某市2026年事业单位公开招聘工作人员公告」将于 3 天后截止报名，请尽快完成报名。', type: 'DEADLINE_REMIND', refId: recruitmentInfos[0]?.id, isRead: false, createTime: dayjs().subtract(2, 'hour').format('YYYY-MM-DD HH:mm:ss') },
      { id: 2, title: '系统通知：欢迎使用招聘信息聚合平台', content: '您可以设置订阅偏好，平台将按关注类型与地区推送截止提醒。', type: 'SYSTEM', isRead: false, createTime: dayjs().subtract(1, 'day').format('YYYY-MM-DD HH:mm:ss') },
      { id: 3, title: '截止提醒：国企校招即将截止', content: '「示例：某某能源集团有限公司2026届校园招聘」报名通道即将关闭。', type: 'DEADLINE_REMIND', refId: recruitmentInfos[9]?.id, isRead: true, createTime: dayjs().subtract(2, 'day').format('YYYY-MM-DD HH:mm:ss') },
    ]
    write(key, list)
    return list
  }
  return read<Notification[]>(key, [])
}

export function markNotificationRead(userId: number, id?: number) {
  const list = getNotifications(userId)
  const updated = list.map((n) => (id === undefined || n.id === id ? { ...n, isRead: true } : n))
  write(`${K_NOTIFICATIONS}_${userId}`, updated)
}

// 反馈
export interface FeedbackRecord { id: number; infoId?: number; contact?: string; content: string; createTime: string }

export function addFeedback(record: Omit<FeedbackRecord, 'id' | 'createTime'>) {
  const list = read<FeedbackRecord[]>(K_FEEDBACKS, [])
  list.push({ ...record, id: Date.now(), createTime: dayjs().format('YYYY-MM-DD HH:mm:ss') })
  write(K_FEEDBACKS, list)
}

// 验证码（开发环境固定码，与方案 5.3.1 一致）
export function saveCaptcha(account: string) {
  const map = read<Record<string, { code: string; expire: number }>>(K_CAPTCHA, {})
  map[account] = { code: '123456', expire: Date.now() + 5 * 60 * 1000 }
  write(K_CAPTCHA, map)
}

export function checkCaptcha(account: string, code: string): boolean {
  const map = read<Record<string, { code: string; expire: number }>>(K_CAPTCHA, {})
  const item = map[account]
  return !!item && item.code === code && item.expire > Date.now()
}
