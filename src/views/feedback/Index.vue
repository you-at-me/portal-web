<script setup lang="ts">
/** 纠错反馈：可匿名提交，可关联信息 ID（方案 6.2） */
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElInputNumber } from 'element-plus'
import { portalApi } from '@/api/portal'

const route = useRoute()
const uid = 'feedback-form'

const infoId = ref<number | undefined>(route.query.infoId ? Number(route.query.infoId) : undefined)
const contact = ref('')
const content = ref('')
const submitting = ref(false)
const submitted = ref(false)

async function handleSubmit() {
  if (!content.value || content.value.trim().length < 5) {
    ElMessage.warning('反馈内容至少 5 个字')
    return
  }
  submitting.value = true
  try {
    await portalApi.submitFeedback({
      infoId: infoId.value,
      contact: contact.value.trim() || undefined,
      content: content.value.trim(),
    })
    submitted.value = true
    content.value = ''
    ElMessage.success('反馈提交成功，感谢您的帮助！')
  } catch {
    /* 拦截器已提示 */
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="page container feedback-page">
    <h1 class="page-title">纠错反馈</h1>
    <p class="page-subtitle">发现招聘信息有误？请告诉我们，我们会尽快核实修正。</p>

    <div class="panel feedback-form-wrap">
      <el-form v-if="!submitted" :id="uid" label-position="top" @submit.prevent="handleSubmit">
        <el-form-item label="关联的公告（选填）" for="feedback-info">
          <div class="feedback-info-row">
            <el-input-number
              id="feedback-info"
              v-model="infoId"
              :min="1"
              :controls="false"
              placeholder="公告 ID（详情页地址栏 /info/ 后的数字）"
              class="feedback-info-input"
              aria-label="公告 ID"
            />
            <span class="feedback-info-hint">在公告详情页提交会自动关联</span>
          </div>
        </el-form-item>
        <el-form-item label="联系方式（选填）" for="feedback-contact">
          <el-input id="feedback-contact" v-model="contact" placeholder="邮箱或手机号，便于我们回复处理结果" maxlength="100" />
        </el-form-item>
        <el-form-item label="反馈内容" required for="feedback-content">
          <el-input
            id="feedback-content"
            v-model="content"
            type="textarea"
            :rows="6"
            maxlength="1000"
            show-word-limit
            placeholder="请描述信息存在的问题，例如：截止日期有误、报名链接失效等"
          />
          <span class="feedback-hint" aria-hidden="true">提交后将进入后台处理流程</span>
        </el-form-item>
        <el-button type="primary" size="large" native-type="submit" :loading="submitting">提交反馈</el-button>
      </el-form>

      <el-result v-else icon="success" title="反馈已提交" sub-title="感谢您的反馈，我们会尽快核实并修正信息。">
        <template #extra>
          <el-button type="primary" @click="submitted = false">继续提交</el-button>
        </template>
      </el-result>
    </div>
  </div>
</template>

<style scoped>
.feedback-page {
  max-width: 720px;
}

.page-subtitle {
  color: var(--text-secondary);
  font-size: 13px;
  margin: -12px 0 20px;
}

.feedback-form-wrap {
  padding: 24px;
}

.feedback-info-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.feedback-info-input {
  width: 260px;
}

.feedback-info-hint {
  font-size: 12px;
  color: var(--text-tertiary);
}

.feedback-hint {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 4px;
}
</style>
