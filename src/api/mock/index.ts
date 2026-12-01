import type { ApiResult } from '@/types/api'
import type { AxiosRequestConfig } from 'axios'
import { handleMockRequest } from './handlers'

/** Mock 模式请求入口：契约与真实后端一致（统一 Result 包装） */
export function mockRequest<T>(config: AxiosRequestConfig): Promise<ApiResult<T>> {
  // 模拟真实网络延迟，便于验证 loading 态
  const latency = 120 + Math.random() * 180
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(handleMockRequest<T>((config.method ?? 'GET').toUpperCase(), config.url ?? '', config.params as Record<string, unknown>, config.data))
    }, latency)
  })
}
