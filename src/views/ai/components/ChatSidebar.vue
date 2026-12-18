<script setup lang="ts">
/** 左侧会话栏：新建 / 搜索 / 置顶 / 切换 / 重命名 / 导出 / 删除（样式见 ai-chat.scss） */
import { computed, nextTick, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import { ChatDotRound, Close, Delete, Download, EditPen, MoreFilled, Plus, Search, Top } from '@element-plus/icons-vue'
import type { AiChatSession } from '@/composables/useAiChat'

const props = defineProps<{
  sessions: AiChatSession[]
  activeSessionId: string
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'new'): void
  (e: 'switch', id: string): void
  (e: 'rename', id: string, title: string): void
  (e: 'pin', id: string): void
  (e: 'export', id: string): void
  (e: 'delete', id: string): void
}>()

const keyword = ref('')
const editingId = ref('')
const editingTitle = ref('')

/** 本地搜索过滤，仅当前会话列表，不触发额外存储读写 */
const visibleSessions = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return props.sessions
  return props.sessions.filter((s) => s.title.toLowerCase().includes(kw))
})

function startRename(session: AiChatSession) {
  editingId.value = session.id
  editingTitle.value = session.title
  void nextTick(() => {
    const input = document.getElementById('ai-rename-input') as HTMLInputElement | null
    input?.focus()
    input?.select()
  })
}

function commitRename() {
  if (!editingId.value) return
  emit('rename', editingId.value, editingTitle.value)
  editingId.value = ''
}

function cancelRename() {
  editingId.value = ''
}

async function handleCommand(command: string, session: AiChatSession) {
  if (command === 'rename') {
    startRename(session)
    return
  }
  if (command === 'export') {
    emit('export', session.id)
    return
  }
  if (command === 'pin') {
    emit('pin', session.id)
    return
  }
  if (command !== 'delete') return
  try {
    await ElMessageBox.confirm('删除后该对话记录不可恢复，确认删除？', '删除对话', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
    emit('delete', session.id)
  } catch {
    /* 用户取消删除 */
  }
}
</script>

<template>
  <aside class="ai-sidebar" aria-label="对话列表">
    <button type="button" class="ai-sidebar__new" :disabled="loading" @click="emit('new')">
      <el-icon :size="15" aria-hidden="true">
        <Plus />
      </el-icon>
      新建对话
    </button>

    <div class="ai-sidebar__search">
      <el-icon :size="13" aria-hidden="true">
        <Search />
      </el-icon>
      <input
        v-model="keyword"
        type="text"
        class="ai-sidebar__search-input"
        placeholder="搜索对话标题"
        aria-label="搜索对话标题"
      />
      <button v-if="keyword" type="button" class="ai-sidebar__search-clear" aria-label="清除搜索" @click="keyword = ''">
        <el-icon :size="11">
          <Close />
        </el-icon>
      </button>
    </div>

    <ul class="ai-sidebar__list">
      <li
        v-for="session in visibleSessions"
        :key="session.id"
        class="ai-session"
        :class="{ 'is-active': session.id === activeSessionId, 'is-pinned': session.pinned }"
      >
        <template v-if="editingId === session.id">
          <input
            id="ai-rename-input"
            v-model="editingTitle"
            class="ai-session__input"
            maxlength="30"
            aria-label="重命名对话"
            @keydown.enter.prevent="commitRename"
            @keydown.esc.prevent="cancelRename"
            @blur="commitRename"
          />
        </template>
        <template v-else>
          <button
            type="button"
            class="ai-session__main"
            :disabled="loading"
            :title="session.title"
            @click="emit('switch', session.id)"
          >
            <el-icon v-if="session.pinned" :size="13" class="ai-session__pin" aria-label="已置顶">
              <Top />
            </el-icon>
            <el-icon v-else :size="14" class="ai-session__icon" aria-hidden="true">
              <ChatDotRound />
            </el-icon>
            <span class="ai-session__title">{{ session.title }}</span>
          </button>
          <el-dropdown
            trigger="click"
            popper-class="ai-session-popper"
            @command="(cmd: string) => handleCommand(cmd, session)"
          >
            <button type="button" class="ai-session__more" :disabled="loading" aria-label="对话操作">
              <el-icon :size="14">
                <MoreFilled />
              </el-icon>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="pin">
                  <el-icon>
                    <Top /> </el-icon
                  >{{ session.pinned ? '取消置顶' : '置顶' }}
                </el-dropdown-item>
                <el-dropdown-item command="rename">
                  <el-icon>
                    <EditPen /> </el-icon
                  >重命名
                </el-dropdown-item>
                <el-dropdown-item command="export">
                  <el-icon>
                    <Download /> </el-icon
                  >导出记录
                </el-dropdown-item>
                <el-dropdown-item command="delete" divided>
                  <el-icon>
                    <Delete /> </el-icon
                  >删除对话
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
      </li>
      <li v-if="!visibleSessions.length" class="ai-sidebar__empty">
        {{ keyword ? '没有匹配的对话' : '还没有对话，开始聊点什么吧' }}
      </li>
    </ul>

    <p class="ai-sidebar__tip">对话保存在本机，每个会话保留最近 30 条消息</p>
  </aside>
</template>
