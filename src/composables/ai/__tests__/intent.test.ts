import { describe, expect, it } from 'vitest'
import { describeIntent, looksLikeJobQuery, mergeIntent, parseIntent } from '../intent'

describe('parseIntent', () => {
  it('解析城市 / 类型 / 关键词', () => {
    const intent = parseIntent('北京有哪些事业单位的教师岗位')
    expect(intent.cityId).toBeTruthy()
    expect(intent.infoType).toBe('institution')
    expect(intent.keywords).toContain('教师')
  })

  it('解析学历与地区', () => {
    const intent = parseIntent('北京本科计算机岗位')
    expect(intent.education).toBe('本科')
    expect(intent.cityId).toBeTruthy()
  })

  it('空文本返回空意图', () => {
    expect(parseIntent('')).toEqual({})
  })
})

describe('describeIntent', () => {
  it('输出可读条件文案', () => {
    const text = describeIntent({ infoType: 'institution', education: '本科', keyword: '教师' })
    expect(text).toContain('事业编')
    expect(text).toContain('本科及以上')
    expect(text).toContain('教师')
  })
})

describe('looksLikeJobQuery', () => {
  it('识别找岗表达', () => {
    expect(looksLikeJobQuery('北京有哪些在招岗位')).toBe(true)
  })

  it('普通知识问题不误判为找岗', () => {
    expect(looksLikeJobQuery('事业单位和国央企有什么区别')).toBe(false)
  })
})

describe('mergeIntent', () => {
  it('追问继承上一轮条件', () => {
    const merged = mergeIntent({ cityId: 1, keyword: '教师' }, { education: '本科' })
    expect(merged.cityId).toBe(1)
    expect(merged.keyword).toBe('教师')
    expect(merged.education).toBe('本科')
  })
})
