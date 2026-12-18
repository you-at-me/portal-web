/**
 * AI 配置文件（由开发者维护，不向用户展示）
 *
 * 维护指南：
 * 1. 填写 Key：在项目根目录 .env.local 中配置 VITE_GLM_API_KEY（该文件不入 Git，仅本机生效；
 *    Key 于 GLM 开放平台 https://open.bigmodel.cn 申请），重跑 dev server 后生效。
 *    Key 由 dev server 的 /ai-proxy 代理注入 Authorization 头，前端代码不持有密钥；
 *    生产环境请部署同等的服务端代理（见 vite.config.ts 注释）。
 * 2. 追加模型：在 AI_MODELS 数组追加一项即可，AI Chat 页下拉菜单自动出现；
 *    - model 填 GLM 模型编码（如 glm-4-flash、glm-4.7-flash、glm-4.6v-flash）；
 *    - thinking: true 表示支持深度思考，请求携带 thinking 开关并放宽超时；
 *      同步模式下会流式展示思考过程（reasoning_content），记录随对话持久化；
 *      注：GLM-5.3-Flash 的 thinking.type 仅支持 enabled（不可关闭），因此固定开启。
 *    - vision: true 表示支持图片理解，输入框会出现「上传图片」入口；
 *    - async: true 表示支持异步对话补全；未标记的模型只走同步接口，界面隐藏「异步」开关。
 *    - 异步能力默认开启（非本地模型），无需单独配置。
 * 3. 追加厂商：在 PROVIDERS 追加一项（要求厂商提供 OpenAI 兼容 /chat/completions 协议），
 *    baseUrl 指向其同源代理路径，并配置对应代理转发。
 * 4. PROVIDERS 中不存在的厂商，其模型运行时自动回退本地引擎 Jas-1.0-flash，不会报错中断。
 */

export interface AiProviderOption {
  id: string
  name: string
  /** OpenAI 兼容 Base URL（不含 /chat/completions）；云端厂商使用同源代理路径 */
  baseUrl: string
}

export interface AiModelOption {
  /** 唯一标识（用户选择的模型 id 会持久化到 localStorage） */
  id: string
  /** 所属厂商 id；本地引擎固定为 'local' */
  providerId: string
  /** 界面展示名 */
  name: string
  /** 请求体 model 参数（本地引擎忽略此字段） */
  model: string
  /** 一句话说明（下拉菜单副标题） */
  description: string
  /** 深度思考模型：请求时携带 thinking 开关 */
  thinking?: boolean
  /** 视觉理解模型：支持图片输入 */
  vision?: boolean
  /** 支持异步对话补全（async/chat/completions + 轮询查询结果） */
  async?: boolean
  /** 本地引擎：仅检索平台职位，无需网络与 Key */
  local?: boolean
}

export const PROVIDERS: Record<string, AiProviderOption> = {
  glm: {
    id: 'glm',
    name: 'GLM',
    // 同源代理路径：dev 由 Vite proxy 转发到 https://open.bigmodel.cn/api/paas/v4（Key 代理层注入）
    baseUrl: '/ai-proxy/api/paas/v4',
  },
}

export const AI_MODELS: AiModelOption[] = [
  {
    id: 'glm-4-flash',
    providerId: 'glm',
    name: 'GLM-4-Flash',
    model: 'glm-4-flash',
    description: '免费通用对话，响应快，日常问答首选',
  },
  {
    id: 'glm-4-flash-250414',
    providerId: 'glm',
    name: 'GLM-4-Flash-250414',
    model: 'glm-4-flash-250414',
    description: '免费长上下文，适合多语言理解与长文本分析',
    async: true,
  },
  {
    id: 'glm-4.7-flash',
    providerId: 'glm',
    name: 'GLM-4.7-Flash',
    model: 'glm-4.7-flash',
    description: '免费旗舰，深度思考，复杂推理更准',
    thinking: true,
  },
  {
    id: 'glm-5.3-flash',
    providerId: 'glm',
    name: 'GLM-5.3-Flash',
    model: 'glm-5.3-flash',
    description: '原生多模态，1M 上下文，始终深度思考',
    thinking: true,
    vision: true,
    async: true,
  },
  {
    id: 'glm-4.6v-flash',
    providerId: 'glm',
    name: 'GLM-4.6V-Flash',
    model: 'glm-4.6v-flash',
    description: '视觉理解，可看图、文档与视频截图',
    vision: true,
    async: true,
  },
  {
    id: 'jas-1.0-flash',
    providerId: 'local',
    name: 'Jas-1.0-flash',
    model: '',
    description: '平台引擎，检索已发布职位',
    local: true,
  },
]

export const DEFAULT_MODEL_ID = 'glm-4-flash'

/** 本地平台职位引擎 id：导航栏「AI 搜索」快捷入口固定使用此引擎 */
export const LOCAL_MODEL_ID = 'jas-1.0-flash'

export function findAiModel(id: string): AiModelOption {
  return AI_MODELS.find((m) => m.id === id) ?? AI_MODELS[0]
}
