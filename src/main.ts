import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { ElLoading } from 'element-plus'
// 按需引入下手动补齐：v-loading 指令插件 + ElMessage / ElMessageBox 样式（二者非模板组件，自动解析不覆盖）
import 'element-plus/es/components/loading/style/css'
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'
import App from './App.vue'
import router from './router'
import { useUserStore } from './stores/user'
import './assets/styles/main.scss'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)
app.use(ElLoading)

// 启动时恢复登录态（Token 失效静默降级为游客）
useUserStore().restoreSession()

app.mount('#app')
