/** 认证模块 API（方案 5.3.1，C 端部分） */
import { http } from './request'
import type { User } from '@/types/api'

export interface LoginResult {
  token: string
  user: User
}

export const authApi = {
  /** 发送验证码（开发环境返回固定码） */
  sendCaptcha(account: string): Promise<{ mockCode?: string }> {
    return http.post('/auth/captcha/send', { account })
  },

  /** C 端注册（手机号或邮箱 + 密码 + 验证码） */
  register(body: { account: string; password: string; captcha: string; nickname?: string }): Promise<LoginResult> {
    return http.post('/auth/register', body)
  },

  /** 校验证码（找回密码第一步：先确认身份，再允许设置新密码） */
  verifyCaptcha(body: { account: string; captcha: string }): Promise<boolean> {
    return http.post('/auth/captcha/verify', body)
  },

  /** 忘记密码：校验验证码后重置密码，成功即返回登录态（自动登录） */
  resetPassword(body: { account: string; captcha: string; password: string }): Promise<LoginResult> {
    return http.post('/auth/password/reset', body)
  },

  /** C 端登录 */
  login(body: { account: string; password: string }): Promise<LoginResult> {
    return http.post('/auth/login', body)
  },

  /** 登出（Token 加入黑名单） */
  logout(): Promise<boolean> {
    return http.post('/auth/logout')
  },

  /** 当前用户信息 */
  me(): Promise<User> {
    return http.get('/auth/me')
  },
}
