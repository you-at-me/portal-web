import dayjs from 'dayjs'

/** 月薪区间文案（salary 单位：千元） */
export function formatSalary(min?: number | null, max?: number | null): string {
  if (min && max) return `${min}k - ${max}k/月`
  if (min) return `${min}k 起/月`
  if (max) return `最高 ${max}k/月`
  return '面议'
}

export function formatDate(value?: string | null, pattern = 'YYYY-MM-DD'): string {
  return value ? dayjs(value).format(pattern) : '—'
}

export function formatDateTime(value?: string | null): string {
  return formatDate(value, 'YYYY-MM-DD HH:mm')
}

/** 距报名截止剩余天数；无截止日返回 null；已过期返回负数 */
export function daysUntilDeadline(registerEnd?: string | null): number | null {
  if (!registerEnd) return null
  const end = dayjs(registerEnd).endOf('day')
  return Math.ceil(end.diff(dayjs(), 'hour') / 24)
}

/** 截止状态：进行中 / 即将截止 / 已截止 */
export type DeadlineStatus = 'upcoming' | 'closing' | 'ended'

export function deadlineStatus(registerEnd?: string | null): DeadlineStatus | null {
  const days = daysUntilDeadline(registerEnd)
  if (days === null) return null
  if (days < 0) return 'ended'
  if (days <= 3) return 'closing'
  return 'upcoming'
}

export function deadlineLabel(registerEnd?: string | null): string {
  const status = deadlineStatus(registerEnd)
  if (!status) return '不限'
  const days = daysUntilDeadline(registerEnd)!
  if (status === 'ended') return '已截止'
  if (days === 0) return '今天截止'
  return `剩 ${days} 天截止`
}

/** 简单防抖（搜索输入用） */
export function debounce<T extends (...args: never[]) => void>(fn: T, delay = 300) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (...args: Parameters<T>) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

/** 浏览量格式化：1.2w */
export function formatCount(count: number): string {
  return count >= 10000 ? `${(count / 10000).toFixed(1)}w` : String(count)
}
