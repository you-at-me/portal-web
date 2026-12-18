/** AI Chat 领域类型：意图、回答元信息、消息与会话 */
import type { InfoType, RecruitmentInfo } from '@/types/api'

export interface AiIntent {
  infoType?: InfoType
  provinceId?: number
  cityId?: number
  education?: string
  /** 关键词原文（用于展示） */
  keyword?: string
  /** 拆分后的关键词（用于多路检索与排序） */
  keywords?: string[]
}

export interface AiResultMeta {
  modelName: string
  engine: 'local' | 'remote'
  /** 云端调用方式：同步 / 异步任务 */
  mode?: 'sync' | 'async'
  /** 命中求职意图时检索到的平台职位总数 */
  total?: number
  intent?: AiIntent
  /** 深度思考模型生成 */
  thinking?: boolean
  /** 视觉理解模型 */
  vision?: boolean
  /** 降级说明 / 能力提示 */
  notice?: string
}

export interface AiChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  /** 用户上传的图片（base64 data URL），仅视觉模型 */
  images?: string[]
  /** 深度思考模型的思维链 */
  reasoning?: string
  /** 深度思考耗时（毫秒），用于「已深度思考 · Ns」展示 */
  reasoningMs?: number
  /** 回答反馈：点赞 / 点踩（本地记录） */
  feedback?: 'up' | 'down'
  /** 点踩原因（本地记录，后续可上报后端） */
  feedbackReason?: string
  results?: RecruitmentInfo[]
  meta?: AiResultMeta
  pending?: boolean
}

/** 会话索引项（消息体单独存储） */
export interface AiChatSession {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  /** 置顶标记：置顶会话排在侧栏最前 */
  pinned?: boolean
}
