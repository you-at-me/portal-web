<script setup lang="ts">
/** 注册页：手机号或邮箱 + 滑动安全验证 + 短信验证码 + 密码（方案 6.2 / 6.4） */
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowRight, CircleCheck } from '@element-plus/icons-vue'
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
  captcha: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '验证码为 6 位数字', trigger: 'blur' },
  ],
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

// ---------------- 滑动安全验证 ----------------

const HANDLE_SIZE = 44
const verifyDialogVisible = ref(false)
const sendingCaptcha = ref(false)
/** 滑块进度：0（最左）~ 1（最右） */
const slideProgress = ref(0)
const slideVerified = ref(false)
const slideError = ref('')
const isDragging = ref(false)
const slideTrackRef = ref<HTMLElement>()
const slideHandleRef = ref<HTMLButtonElement>()
let dragStartX = 0

function slideMaxOffset(): number {
  const width = slideTrackRef.value?.clientWidth ?? 0
  return Math.max(width - HANDLE_SIZE, 1)
}

function resetSlide() {
  slideProgress.value = 0
  slideVerified.value = false
  slideError.value = ''
  isDragging.value = false
}

/** 打开验证弹窗（复位 + 聚焦滑块，便于键盘操作） */
function openVerifyDialog() {
  resetSlide()
  verifyDialogVisible.value = true
  void nextTick(() => slideHandleRef.value?.focus())
}

function onPointerDown(event: PointerEvent) {
  if (slideVerified.value || sendingCaptcha.value) return
  isDragging.value = true
  dragStartX = event.clientX
  slideError.value = ''
  // 捕获指针：手指/鼠标移出滑块后仍能继续接收 move/up
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!isDragging.value) return
  const next = (event.clientX - dragStartX) / slideMaxOffset()
  slideProgress.value = Math.min(Math.max(next, 0), 1)
}

function onPointerUp() {
  if (!isDragging.value) return
  isDragging.value = false
  if (slideProgress.value >= 0.92) {
    void completeSlideVerify()
  } else {
    slideProgress.value = 0
    slideError.value = '请按住滑块并拖动到最右侧'
  }
}

/** 滑动到位（或键盘确认）后才发送短信验证码 */
async function completeSlideVerify() {
  if (slideVerified.value || sendingCaptcha.value) return
  slideProgress.value = 1
  slideVerified.value = true
  sendingCaptcha.value = true
  try {
    const result = await authApi.sendCaptcha(form.account.trim())
    // 开发环境直接提示固定验证码（方案 5.3.1）
    ElMessage.success(result.mockCode ? `验证成功，验证码已发送（开发环境验证码：${result.mockCode}）` : '验证成功，验证码已发送')
    verifyDialogVisible.value = false
    startCountdown()
  } catch {
    resetSlide()
    slideError.value = '验证码发送失败，请重新滑动验证后重试'
  } finally {
    sendingCaptcha.value = false
  }
}

/** 点击「获取验证码」：先校验账号格式，再弹出滑动验证 */
async function handleRequestCaptcha() {
  if (!form.account) {
    ElMessage.warning('请先输入手机号或邮箱')
    return
  }
  const accountValid = await formRef.value?.validateField('account').then(() => true).catch(() => false)
  if (!accountValid) return
  openVerifyDialog()
}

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

/** 未填写昵称时，根据账号自动生成一个可读昵称 */
function generateNickname(): string {
  const account = form.account.trim()
  const tail = account.includes('@')
    ? account.split('@')[0].replace(/[^\w]/g, '').slice(0, 6)
    : account.slice(-4)
  return `求职者${tail || Math.floor(1000 + Math.random() * 9000)}`
}

async function handleRegister() {
  // 显式校验验证码与两次密码：失败时直接弹出明确提示
  if (!form.captcha.trim()) {
    ElMessage.error('请输入验证码')
    return
  }
  if (!form.confirmPassword) {
    ElMessage.error('请再次输入密码')
    return
  }
  if (form.password !== form.confirmPassword) {
    ElMessage.error('两次输入的密码不一致')
    return
  }
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  // 昵称留空时自动生成，保证注册后个人中心有可展示的名字
  if (!form.nickname.trim()) form.nickname = generateNickname()
  loading.value = true
  try {
    const result = await authApi.register({
      account: form.account.trim(),
      password: form.password,
      captcha: form.captcha.trim(),
      nickname: form.nickname.trim(),
    })
    userStore.setSession(result.token, result.user)
    ElMessage.success('注册成功，已自动登录')
    router.push('/')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '注册失败，请稍后重试')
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
        <el-form-item label="昵称（选填，留空自动生成）" prop="nickname">
          <el-input v-model="form.nickname" placeholder="为自己起个昵称" maxlength="50" autocomplete="nickname" />
        </el-form-item>
        <el-form-item :label="isEmail ? '邮箱' : '手机号 / 邮箱'" prop="account">
          <el-input v-model="form.account" :placeholder="accountPlaceholder" autocomplete="username" />
        </el-form-item>
        <el-form-item label="验证码" prop="captcha">
          <div class="captcha-row">
            <el-input v-model="form.captcha" placeholder="请输入验证码" maxlength="6" inputmode="numeric" />
            <el-button :disabled="countdown > 0" @click="handleRequestCaptcha">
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

    <!-- 滑动安全验证：点击「获取验证码」后弹出，验证通过才发送短信 -->
    <el-dialog
      v-model="verifyDialogVisible"
      title="安全验证"
      width="400px"
      align-center
      :close-on-click-modal="false"
      append-to-body
      @closed="slideError = ''"
    >
      <p class="slide-verify__tip">请完成滑动验证，验证通过后将发送短信验证码</p>

      <div
        ref="slideTrackRef"
        class="slide-verify"
        :class="{ 'is-dragging': isDragging, 'is-verified': slideVerified }"
      >
        <span class="slide-verify__fill" :style="{ width: `calc(${HANDLE_SIZE}px + (100% - ${HANDLE_SIZE + 4}px) * ${slideProgress} + 2px)` }" />
        <span class="slide-verify__text">{{ slideVerified ? '验证成功' : '按住滑块，拖动到最右侧' }}</span>
        <button
          ref="slideHandleRef"
          type="button"
          class="slide-verify__handle"
          :style="{ left: `calc(2px + (100% - ${HANDLE_SIZE + 4}px) * ${slideProgress})` }"
          :disabled="slideVerified || sendingCaptcha"
          aria-label="按住滑块拖动到最右侧完成验证；也可按回车键完成验证"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @keydown.enter.prevent="completeSlideVerify"
          @keydown.space.prevent="completeSlideVerify"
        >
          <el-icon :size="18" aria-hidden="true">
            <CircleCheck v-if="slideVerified" />
            <ArrowRight v-else />
          </el-icon>
        </button>
      </div>

      <p v-if="slideError" class="slide-verify__error" role="alert">{{ slideError }}</p>
    </el-dialog>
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

/* ---------------- 滑动安全验证 ---------------- */

.slide-verify__tip {
  margin: 0 0 16px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.7;
}

.slide-verify {
  position: relative;
  height: 48px;
  background: var(--sand-100);
  border: 1px solid var(--border-color);
  border-radius: 999px;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.slide-verify__fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: linear-gradient(90deg, var(--fire-400), var(--earth-500));
  opacity: 0.85;
  transition: width 0.15s ease-out;
}

.slide-verify.is-dragging .slide-verify__fill,
.slide-verify.is-dragging .slide-verify__handle {
  transition: none; /* 拖拽中即时跟手 */
}

.slide-verify.is-verified .slide-verify__fill {
  background: var(--success);
  opacity: 1;
}

.slide-verify__text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--text-secondary);
  pointer-events: none;
}

.slide-verify.is-verified .slide-verify__text {
  color: #fff;
  font-weight: 600;
}

.slide-verify__handle {
  position: absolute;
  top: 2px;
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  color: var(--fire-500);
  border: 1px solid var(--border-color);
  border-radius: 50%;
  box-shadow: var(--shadow-sm);
  cursor: grab;
  touch-action: none; /* 阻止移动端滚动手势抢占拖拽 */
  transition: left 0.15s ease-out, color 0.2s;
}

.slide-verify__handle:active {
  cursor: grabbing;
}

.slide-verify.is-verified .slide-verify__handle {
  cursor: default;
  color: var(--success);
}

.slide-verify__error {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--danger);
}
</style>
