/**
 * 统一请求封装：
 * - 真实模式：axios 实例，注入 Token、统一解析 Result<T>、401 清除登录态并跳转
 * - Mock 模式：由 src/api/mock 提供，契约与真实后端一致（VITE_USE_MOCK=true）
 */
import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios'
import type { ApiResult } from '@/types/api'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export const TOKEN_KEY = 'portal_token'
export const REDIRECT_KEY = 'portal_redirect'

/** 业务错误（code !== 0） */
export class ApiError extends Error {
  code: number
  constructor(code: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

const UNLOGIN_CODE = 401

function redirectToLogin() {
  localStorage.removeItem(TOKEN_KEY)
  const { pathname, search } = window.location
  if (pathname !== '/login' && pathname !== '/register') {
    sessionStorage.setItem(REDIRECT_KEY, pathname + search)
    window.location.assign('/login')
  }
}

const instance: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
  timeout: 15000,
})

instance.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

instance.interceptors.response.use(
  (response) => {
    const result = response.data as ApiResult<unknown>
    if (result.code === 0) return response
    if (result.code === UNLOGIN_CODE) redirectToLogin()
    return Promise.reject(new ApiError(result.code, result.message))
  },
  (error) => {
    if (error.response?.status === 401) {
      redirectToLogin()
      return Promise.reject(new ApiError(401, '登录已过期，请重新登录'))
    }
    const message = error.response?.data?.message || error.message || '网络请求失败'
    return Promise.reject(new ApiError(error.response?.status ?? 500, message))
  },
)

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  if (USE_MOCK) {
    // 动态导入：生产构建（VITE_USE_MOCK=false）时整块 mock 代码会被摇树移除
    const { mockRequest } = await import('@/api/mock')
    const result = await mockRequest<T>(config)
    if (result.code !== 0) {
      if (result.code === UNLOGIN_CODE) redirectToLogin()
      throw new ApiError(result.code, result.message)
    }
    return result.data
  }
  const response = await instance.request<ApiResult<T>>(config)
  return response.data.data
}

/** 供 API 模块统一使用的 http 对象 */
export const http = {
  get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
    return request<T>({ method: 'GET', url, params })
  },
  post<T>(url: string, data?: unknown): Promise<T> {
    return request<T>({ method: 'POST', url, data })
  },
  put<T>(url: string, data?: unknown): Promise<T> {
    return request<T>({ method: 'PUT', url, data })
  },
  delete<T>(url: string): Promise<T> {
    return request<T>({ method: 'DELETE', url })
  },
}
