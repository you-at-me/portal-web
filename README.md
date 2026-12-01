# portal-web —— 招聘信息聚合平台（C 端 PC 主平台）

汇总全国各省市招聘信息的聚合发布平台对外主平台（C 端），覆盖五类信息源：**事业编 / 国央企 / 公考 / 私企 / 外企**。

> 当前为前端独立开发阶段：内置 Mock 数据层（与后端 API 契约一致），后端（Spring Boot 3）就绪后切换环境变量即可无缝对接。

## 功能特性

- 首页：全局搜索（热门词建议）、轮播公告、五类信息入口、热门地区、分类最新列表
- 列表页：类型 Tab、省市区三级联动、发布/截止时间区间、学历筛选、关键词搜索、最新/最热/即将截止排序、分页
- 详情页：公告全文、报名状态徽标与截止倒计时、报名入口/原文来源、收藏、纠错反馈、相关推荐
- 截止日历：月历打点 + 当日截止列表 + 类型/地区过滤
- 用户体系：注册/登录（验证码）、收藏夹、订阅偏好（截止提醒）、站内通知（未读角标）
- 无审核不发布：C 端仅可见 `PUBLISHED` 状态信息（业务红线）

## 技术栈

Vue 3（Composition API + `<script setup>`）· Vite 5 · TypeScript 5 · Pinia · Vue Router 4 · Element Plus（按需引入）· Axios · dayjs

## 快速开始

要求 Node.js >= 18。

```bash
npm install        # 安装依赖
npm run dev        # 开发服务器  http://localhost:5173
npm run build      # 类型检查 + 生产构建
npm run preview    # 预览生产构建  http://localhost:4173
npm run typecheck  # 仅类型检查
```

## 后端对接

- 开发环境默认启用 Mock（`.env.development` 中 `VITE_USE_MOCK=true`），演示数据均带「示例：」前缀
- 后端就绪后将 `VITE_USE_MOCK` 改为 `false`，请求经 `/api` 代理转发至 `http://localhost:8080`
- API 契约见《招聘聚合平台技术架构方案》第 5 节（统一 `/api/v1` 前缀、`Result<T>` 包装）

**演示账号**：`13800000000` / `Demo@123456`（验证码固定 `123456`，对应后端开发环境约定）

## 目录结构

```
src/
├── api/          # API 模块封装 + Mock 数据层（契约与后端一致）
├── assets/       # 全局样式与主题变量
├── components/   # 通用组件（搜索/卡片/倒计时/地区联动/空态等）
├── composables/  # useAuth / useDict / useFavorite
├── layouts/      # DefaultLayout（页头 + 主内容 + 页脚）
├── router/       # 路由与登录守卫
├── stores/       # Pinia（用户 / 字典地区）
├── types/        # API 类型契约
├── utils/        # 格式化 / 信息类型常量
└── views/        # 页面（home / list / detail / calendar / user / feedback / error）
```

## 分支策略

| 分支 | 用途 |
|---|---|
| `master` | 主分支，稳定可发布版本 |
| `dev` | 开发集成分支，功能开发完成后合并至此 |
| `feature` | 日常开发分支，功能迭代主战场（大型特性可再拉 `feature/xxx` 子分支） |

合并方向：`feature` → `dev` → `master`，依次递进。

## 许可证

[MIT](./LICENSE)
