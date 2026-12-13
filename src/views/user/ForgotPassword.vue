<script setup lang="ts">
/** 找回密码：验证手机号/邮箱 → 重置密码并自动登录 */
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { authApi } from '@/api/auth'
import { ApiError } from '@/api/request'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

/** 0 = 验证身份，1 = 设置新密码 */
const step = ref(0)
const verifyFormRef = ref()
const resetFormRef = ref()
const loading = ref(false)
const countdown = ref(0)
/** 验证码校验通过后由服务端签发的一次性重置凭证 */
const ticket = ref('')
const verifyError = ref('')
let countdownTimer: ReturnType<typeof setInterval> | undefined

const form = reactive({
  account: '',
  captcha: '',
  password: '',
  confirmPassword: '',
})

function validateAccount(_rule: unknown, value: string, callback: (err?: Error) => void) {
  if (!value) return callback(new Error('请输入手机号或邮箱'))
  if (value.includes('@')) {
    if (!/^[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(value)) return callback(new Error('邮箱格式不正确'))
  } else if (!/^1[3-9]\d{9}$/.test(value)) {
    return callback(new Error('手机号格式不正确'))
  }
  callback()
}

const verifyRules = {
  account: [{ required: true, validator: validateAccount, trigger: 'blur' }],
  captcha: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '验证码为 6 位数字', trigger: 'blur' },
  ],
}

const resetRules = {
  password: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 8, message: '密码至少 8 位', trigger: 'blur' },
  ],
  confirmPassword: [
    {
      required: true,
      trigger: 'blur',
      validator: (_rule: unknown, value: string, callback: (err?: Error) => void) => {
        if (!value) return callback(new Error('请再次输入新密码'))
        if (value !== form.password) return callback(new Error('两次输入的密码不一致'))
        callback()
      },
    },
  ],
}

/** 脱敏展示已验证账号，便于确认身份 */
const maskedAccount = computed(() => {
  const account = form.account.trim()
  if (account.includes('@')) {
    const [name, domain] = account.split('@')
    const head = name.slice(0, Math.min(2, name.length))
    return `${head}${'*'.repeat(Math.max(name.length - head.length, 2))}@${domain}`
  }
  return account.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
})

function startCountdown() {
  countdown.value = 60
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0 && countdownTimer) {
      clearInterval(countdownTimer)
      countdownTimer = undefined
    }
  }, 1000)
}

async function handleSendCaptcha() {
  if (!form.account.trim()) {
    ElMessage.warning('请先输入手机号或邮箱')
    return
  }
  const valid = await verifyFormRef.value?.validateField('account').then(() => true).catch(() => false)
  if (!valid) return
  try {
    const result = await authApi.sendCaptcha(form.account.trim(), 'reset_password')
    ElMessage.success(result.mockCode ? `验证码已发送（开发环境验证码：${result.mockCode}）` : '验证码已发送')
    startCountdown()
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '验证码发送失败，请稍后重试')
  }
}

/** 第一步：校验验证码，通过后获得一次性凭证并进入设置新密码 */
async function handleVerifyIdentity() {
  const valid = await verifyFormRef.value?.validate().catch(() => false)
  if (!valid) return
  verifyError.value = ''
  loading.value = true
  try {
    const result = await authApi.verifyCaptcha({
      account: form.account.trim(),
      captcha: form.captcha.trim(),
    })
    ticket.value = result.ticket
    step.value = 1
  } catch (err) {
    const message = err instanceof Error ? err.message : '身份验证失败，请稍后重试'
    verifyError.value = message
    ElMessage.error(message)
  } finally {
    loading.value = false
  }
}

/** 第二步：重置密码，成功后自动登录 */
async function handleResetPassword() {
  if (!form.confirmPassword) {
    ElMessage.error('请再次输入新密码')
    return
  }
  if (form.password !== form.confirmPassword) {
    ElMessage.error('两次输入的密码不一致')
    return
  }
  const valid = await resetFormRef.value?.validate().catch(() => false)
  if (!valid) return
  if (!ticket.value) {
    ElMessage.error('身份验证已失效，请重新验证')
    backToVerify()
    return
  }
  loading.value = true
  try {
    const result = await authApi.resetPassword({
      ticket: ticket.value,
      password: form.password,
    })
    userStore.setSession(result.token, result.user)
    ElMessage.success('密码重置成功，已自动登录')
    router.replace('/')
  } catch (err) {
    const message = err instanceof Error ? err.message : '密码重置失败，请稍后重试'
    ElMessage.error(message)
    // 凭证失效 / 过期：退回第一步重新验证身份
    if (err instanceof ApiError && err.code === 400) backToVerify()
  } finally {
    loading.value = false
  }
}

function backToVerify() {
  step.value = 0
  ticket.value = ''
  form.captcha = ''
  form.password = ''
  form.confirmPassword = ''
}

onBeforeUnmount(() => {
  if (countdownTimer) clearInterval(countdownTimer)
})
</script>

<template>
  <div class="page container auth-page">
    <div class="auth-card panel">
      <h1 class="auth-card__title">找回密码</h1>
      <p class="auth-card__subtitle">通过手机号或邮箱验证身份，重置成功后将自动登录</p>

      <el-steps :active="step" finish-status="success" align-center class="forgot-steps">
        <el-step title="验证身份" />
        <el-step title="设置新密码" />
      </el-steps>

      <el-form
        v-show="step === 0"
        ref="verifyFormRef"
        :model="form"
        :rules="verifyRules"
        label-position="top"
        size="large"
        @submit.prevent="handleVerifyIdentity"
      >
        <el-form-item label="手机号 / 邮箱" prop="account">
          <el-input v-model="form.account" placeholder="请输入注册时使用的手机号或邮箱" autocomplete="username" />
        </el-form-item>
        <el-form-item label="验证码" prop="captcha">
          <div class="captcha-row">
            <el-input v-model="form.captcha" placeholder="请输入验证码" maxlength="6" inputmode="numeric" />
            <el-button :disabled="countdown > 0" @click="handleSendCaptcha">
              {{ countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
            </el-button>
          </div>
        </el-form-item>
        <el-alert
          v-if="verifyError"
          :title="verifyError"
          type="error"
          :closable="false"
          show-icon
          class="forgot-error"
        />
        <el-button type="primary" size="large" native-type="submit" class="auth-card__submit" :loading="loading">
          下一步
        </el-button>
      </el-form>

      <el-form
        v-show="step === 1"
        ref="resetFormRef"
        :model="form"
        :rules="resetRules"
        label-position="top"
        size="large"
        @submit.prevent="handleResetPassword"
      >
        <p class="forgot-verified">
          身份验证通过：<strong>{{ maskedAccount }}</strong>
        </p>
        <el-form-item label="新密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="至少 8 位" autocomplete="new-password" />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input v-model="form.confirmPassword" type="password" show-password placeholder="再次输入新密码" autocomplete="new-password" />
        </el-form-item>
        <el-button type="primary" size="large" native-type="submit" class="auth-card__submit" :loading="loading">
          重置密码并登录
        </el-button>
        <div class="forgot-back">
          <el-button link type="primary" @click="backToVerify">返回上一步</el-button>
        </div>
      </el-form>

      <p class="auth-card__footer">
        想起密码了？<RouterLink to="/login">直接登录</RouterLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  display: flex;
  justify-content: center;
  padding-top: 48px;
}

.auth-card {
  width: 100%;
  max-width: 460px;
  padding: 32px 28px;
}

.auth-card__title {
  font-size: 22px;
  font-weight: 700;
}

.auth-card__subtitle {
  color: var(--text-secondary);
  font-size: 13px;
  margin: 8px 0 20px;
}

.forgot-steps {
  margin-bottom: 24px;
}

.captcha-row {
  display: flex;
  gap: 10px;
  width: 100%;
}

.forgot-verified {
  margin: 0 0 16px;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--text-secondary);
  background: var(--bg-page);
  border-radius: var(--radius-md);
}

.forgot-error {
  margin-bottom: 12px;
}

.forgot-verified strong {
  color: var(--fire-600);
}

.auth-card__submit {
  width: 100%;
  margin-top: 4px;
}

.forgot-back {
  margin-top: 10px;
  text-align: center;
}

.auth-card__footer {
  margin-top: 16px;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}
</style>
