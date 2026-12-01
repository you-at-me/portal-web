<script setup lang="ts">
/** 注册页：手机号或邮箱 + 算术人机校验 + 短信验证码 + 密码（方案 6.2 / 6.4） */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { authApi } from '@/api/auth'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

const form = reactive({
  account: '',
  captcha: '',
  password: '',
  confirmPassword: '',
  nickname: '',
})

const loading = ref(false)
const countdown = ref(0)
const formRef = ref()
let countdownTimer: ReturnType<typeof setInterval> | undefined

const isEmail = computed(() => form.account.includes('@'))
const accountPlaceholder = '手机号或邮箱'

// ---------------- 算术人机校验（加减乘除） ----------------

type MathOp = '+' | '-' | '×' | '÷'
const mathCaptcha = reactive({ a: 0, b: 0, op: '+' as MathOp, result: 0 })
const mathAnswer = ref('')

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function generateMathCaptcha() {
  const ops: MathOp[] = ['+', '-', '×', '÷']
  const op = ops[randomInt(0, 3)]
  let a = 0
  let b = 0
  let result = 0
  switch (op) {
    case '+':
      a = randomInt(1, 20)
      b = randomInt(1, 20)
      result = a + b
      break
    case '-':
      a = randomInt(5, 20)
      b = randomInt(1, a) // 保证结果非负
      result = a - b
      break
    case '×':
      a = randomInt(2, 9)
      b = randomInt(2, 9)
      result = a * b
      break
    case '÷':
      b = randomInt(2, 9)
      result = randomInt(2, 9)
      a = b * result // 保证整除
      break
  }
  Object.assign(mathCaptcha, { a, b, op, result })
  mathAnswer.value = ''
}

/** 校验算术答案；错误时自动换题 */
function verifyMathCaptcha(): boolean {
  if (Number(mathAnswer.value.trim()) !== mathCaptcha.result) {
    ElMessage.error('人机校验未通过，已为你换一道新题')
    generateMathCaptcha()
    return false
  }
  return true
}

onMounted(generateMathCaptcha)

function validateAccount(_rule: unknown, value: string, callback: (err?: Error) => void) {
  if (!value) return callback(new Error('请输入手机号或邮箱'))
  if (value.includes('@')) {
    if (!/^[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(value)) return callback(new Error('邮箱格式不正确'))
  } else if (!/^1[3-9]\d{9}$/.test(value)) {
    return callback(new Error('手机号格式不正确'))
  }
  callback()
}

const rules = {
  account: [{ required: true, validator: validateAccount, trigger: 'blur' }],
  captcha: [{ required: true, message: '请输入验证码', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 8, message: '密码至少 8 位', trigger: 'blur' },
  ],
  confirmPassword: [
    {
      required: true,
      trigger: 'blur',
      validator: (_rule: unknown, value: string, callback: (err?: Error) => void) => {
        if (!value) return callback(new Error('请再次输入密码'))
        if (value !== form.password) return callback(new Error('两次输入的密码不一致'))
        callback()
      },
    },
  ],
}

async function sendCaptcha() {
  if (!form.account) {
    ElMessage.warning('请先输入手机号或邮箱')
    return
  }
  // 先做账号格式与人机校验，通过后才请求发送短信验证码
  const accountValid = await formRef.value?.validateField('account').then(() => true).catch(() => false)
  if (!accountValid) return
  if (!verifyMathCaptcha()) return
  try {
    const result = await authApi.sendCaptcha(form.account.trim())
    // 开发环境直接提示固定验证码（方案 5.3.1）
    ElMessage.success(result.mockCode ? `验证码已发送（开发环境验证码：${result.mockCode}）` : '验证码已发送')
    countdown.value = 60
    countdownTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0 && countdownTimer) {
        clearInterval(countdownTimer)
        countdownTimer = undefined
      }
    }, 1000)
  } catch {
    /* 拦截器已提示 */
  }
}

async function handleRegister() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    const result = await authApi.register({
      account: form.account.trim(),
      password: form.password,
      captcha: form.captcha.trim(),
      nickname: form.nickname.trim() || undefined,
    })
    userStore.setSession(result.token, result.user)
    ElMessage.success('注册成功，已自动登录')
    router.push('/')
  } catch {
    /* 拦截器已提示 */
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="page container auth-page">
    <div class="auth-card panel">
      <h1 class="auth-card__title">注册</h1>
      <p class="auth-card__subtitle">注册成功后自动登录</p>

      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="handleRegister">
        <el-form-item label="昵称（选填）" prop="nickname">
          <el-input v-model="form.nickname" placeholder="为自己起个昵称" maxlength="50" autocomplete="nickname" />
        </el-form-item>
        <el-form-item :label="isEmail ? '邮箱' : '手机号 / 邮箱'" prop="account">
          <el-input v-model="form.account" :placeholder="accountPlaceholder" autocomplete="username" />
        </el-form-item>
        <el-form-item label="人机验证" for="math-captcha-input">
          <div class="math-captcha">
            <span class="math-captcha__question" aria-hidden="true">
              {{ mathCaptcha.a }} {{ mathCaptcha.op }} {{ mathCaptcha.b }} =
            </span>
            <el-input
              id="math-captcha-input"
              v-model="mathAnswer"
              class="math-captcha__input"
              placeholder="计算结果"
              maxlength="4"
              inputmode="numeric"
              aria-label="请输入算术题的计算结果以完成人机验证"
            />
            <el-button
              class="math-captcha__refresh"
              :icon="Refresh"
              circle
              aria-label="换一道人机验证题"
              title="换一题"
              @click="generateMathCaptcha"
            />
          </div>
        </el-form-item>
        <el-form-item label="验证码" prop="captcha">
          <div class="captcha-row">
            <el-input v-model="form.captcha" placeholder="请输入验证码" maxlength="6" inputmode="numeric" />
            <el-button :disabled="countdown > 0" @click="sendCaptcha">
              {{ countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
            </el-button>
          </div>
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="至少 8 位" autocomplete="new-password" />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input v-model="form.confirmPassword" type="password" show-password placeholder="再次输入密码" autocomplete="new-password" />
        </el-form-item>
        <el-button type="primary" size="large" native-type="submit" class="auth-card__submit" :loading="loading">
          注册并登录
        </el-button>
      </el-form>

      <p class="auth-card__footer">
        已有账号？<RouterLink to="/login">直接登录</RouterLink>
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
  max-width: 440px;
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

.captcha-row {
  display: flex;
  gap: 10px;
  width: 100%;
}

/* 算术人机验证行 */
.math-captcha {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.math-captcha__question {
  flex-shrink: 0;
  min-width: 96px;
  padding: 0 14px;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 2px;
  color: var(--fire-600);
  background: var(--primary-light);
  border: 1px dashed var(--fire-400);
  border-radius: var(--radius-md);
  user-select: none;
}

.math-captcha__input {
  flex: 1;
  min-width: 0;
}

.math-captcha__refresh {
  flex-shrink: 0;
}

.auth-card__submit {
  width: 100%;
  margin-top: 4px;
}

.auth-card__footer {
  margin-top: 16px;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}
</style>
