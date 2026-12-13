<script setup lang="ts">
/** 登录页：手机号或邮箱 + 密码（方案 6.2） */
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { ApiError } from '@/api/request'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const account = ref('')
const password = ref('')
const loading = ref(false)
const formRef = ref()
const uid = 'login-form'

const rules = {
  account: [{ required: true, message: '请输入手机号或邮箱', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

async function handleLogin() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    await userStore.login(account.value.trim(), password.value)
    ElMessage.success('登录成功')
    router.push((route.query.redirect as string) || '/')
  } catch (err) {
    // 账号不存在 / 密码错误统一提示，避免泄露账号是否注册；按输入类型区分文案
    if (err instanceof ApiError && err.code >= 400 && err.code < 500) {
      ElMessage.error(account.value.includes('@') ? '邮箱或密码错误' : '手机号或密码错误')
    } else {
      ElMessage.error('登录失败，请稍后重试')
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="page container auth-page">
    <div class="auth-card panel">
      <h1 class="auth-card__title">登录</h1>
      <p class="auth-card__subtitle">登录后可使用收藏、订阅提醒等功能</p>

      <el-form
        :id="uid"
        ref="formRef"
        :model="{ account, password }"
        :rules="rules"
        label-position="top"
        size="large"
        @submit.prevent="handleLogin"
      >
        <el-form-item label="手机号 / 邮箱" prop="account" for="login-account">
          <el-input id="login-account" v-model="account" placeholder="请输入手机号或邮箱" autocomplete="username" />
        </el-form-item>
        <el-form-item label="密码" prop="password" for="login-password">
          <el-input id="login-password" v-model="password" type="password" show-password placeholder="请输入密码" autocomplete="current-password" />
        </el-form-item>
        <div class="auth-card__assist">
          <RouterLink to="/forgot-password" class="auth-card__link">忘记密码？</RouterLink>
        </div>
        <el-button type="primary" size="large" native-type="submit" class="auth-card__submit" :loading="loading">
          登录
        </el-button>
      </el-form>

      <p class="auth-card__footer">
        还没有账号？<RouterLink to="/register">立即注册</RouterLink>
      </p>

      <el-alert type="info" :closable="false" class="auth-card__demo">
        <p>演示账号：13800000000 / Demo@123456</p>
      </el-alert>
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
  max-width: 420px;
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

.auth-card__submit {
  width: 100%;
  margin-top: 4px;
}

.auth-card__assist {
  display: flex;
  justify-content: flex-end;
  margin: -8px 0 12px;
}

.auth-card__link {
  font-size: 13px;
  color: var(--fire-600);
}

.auth-card__link:hover {
  color: var(--fire-500);
  text-decoration: underline;
}

.auth-card__footer {
  margin-top: 16px;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}

.auth-card__demo {
  margin-top: 16px;
}

.auth-card__demo p {
  margin: 0;
  font-size: 13px;
}
</style>
