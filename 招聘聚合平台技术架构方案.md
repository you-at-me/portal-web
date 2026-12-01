# 招聘信息聚合平台 —— 整体技术架构与开发实施方案

> **文档版本**：v1.0
> **文档用途**：本文档为可直接交付 AI 进行自动化前后端开发的完整工程蓝图，涵盖产品结构、系统架构、数据库设计、API 契约、页面结构与关键流程。
> **技术路线**：前端 Vue 3 全家桶，后端 Java（Spring Boot 3），前后端分离，多端（PC / 小程序 / App）复用同一套 API。

---

## 目录

1. [项目概述与边界](#1-项目概述与边界)
2. [总体架构设计](#2-总体架构设计)
3. [技术栈选型及理由](#3-技术栈选型及理由)
4. [数据库设计（完整表结构）](#4-数据库设计完整表结构)
5. [后端工程结构与 API 设计](#5-后端工程结构与-api-设计)
6. [对外主平台（C 端，PC 网站）设计方案](#6-对外主平台c-端pc-网站设计方案)
7. [后台管理系统（B 端）设计方案](#7-后台管理系统b-端设计方案)
8. [关键业务流程图](#8-关键业务流程图)
9. [搜索与性能设计（预留 Elasticsearch 扩展）](#9-搜索与性能设计预留-elasticsearch-扩展)
10. [安全、合规与审核机制](#10-安全合规与审核机制)
11. [爬虫模块预留框架（本期不实现采集）](#11-爬虫模块预留框架本期不实现采集)
12. [AI 自动化开发任务拆解（分期交付计划）](#12-ai-自动化开发任务拆解分期交付计划)
13. [验收标准（Success Criteria）](#13-验收标准success-criteria)

---

## 1. 项目概述与边界

### 1.1 平台定位

汇总全国各省市招聘信息的聚合发布平台，覆盖五类信息源：

| 类型编码 | 类型名称 | 说明 |
|---|---|---|
| `institution` | 事业编 | 事业单位公开招聘 |
| `state_owned` | 国央企 | 国企、央企校招 / 社招 |
| `civil_exam` | 公考 | 公务员、选调生、警察招录等 |
| `private` | 私企 | 各地方私营企业招聘 |
| `foreign` | 外企 | 外资企业招聘 |

### 1.2 本期范围（第一期）

**做**：
- PC 端对外主平台（列表 / 详情 / 搜索 / 用户 / 收藏 / 订阅 / 截止日历 / 纠错反馈）
- 后台管理系统（登录 / 字典 / 信息 CRUD / 富文本 / 批量导入 / 审核流 / 权限 / 数据看板 / 爬虫任务管理界面预留）
- 数据库全文检索（预留 ES 替换接口）
- 站内通知（截止日提醒）

**不做（本期）**：
- 真实爬虫采集（仅保留数据结构、任务管理界面与合规提示）
- 微信小程序、App（仅做架构与接口复用预留）
- 短信 / 邮件验证码真实发送（预留 Provider 接口，开发环境用固定验证码）

### 1.3 硬性约束

- **不得虚构真实招聘数据**：所有演示数据必须以 `示例：` 前缀明显标注（如 "示例：某某市事业单位公开招聘工作人员公告"）。
- **无审核不发布**：任何信息（含未来爬虫入库）必须经审核通过后方可对外可见，这是不可绕过的业务红线。
- **爬虫合规提示**：界面需展示 robots 协议遵守、频率限制、版权来源标注等合规要求文案，本期不实现任何采集逻辑。

---

## 2. 总体架构设计

### 2.1 系统架构图

```mermaid
flowchart TB
    subgraph Clients["客户端层（多端复用同一 API）"]
        PC["C 端 PC 网站<br/>portal-web (Vue3)"]
        ADMIN["B 端后台管理<br/>admin-web (Vue3)"]
        MP["微信小程序<br/>（二期预留）"]
        APP["App<br/>（三期预留）"]
    end

    subgraph Gateway["接入层"]
        NG["Nginx<br/>静态资源托管 / 反向代理 / HTTPS"]
    end

    subgraph Backend["后端服务层（单体分模块，预留微服务拆分）"]
        API["recruit-server (Spring Boot 3)<br/>统一 REST API /api/v1"]
        subgraph Modules["业务模块"]
            AUTH["auth 认证鉴权<br/>JWT + RBAC"]
            PORTAL["portal C端接口<br/>列表/搜索/详情/收藏/订阅"]
            ADMIN["admin B端接口<br/>信息管理/审核/导入/看板"]
            SYSTEM["system 系统模块<br/>字典/地区/用户/角色/日志"]
            NOTIFY["notify 通知模块<br/>站内信/截止提醒"]
            CRAWLER["crawler 爬虫框架预留<br/>仅数据结构+任务管理接口"]
        end
    end

    subgraph Storage["存储层"]
        MySQL[("MySQL 8.0<br/>业务数据 + FULLTEXT 全文索引")]
        Redis[("Redis 7<br/>缓存/会话/热点词/浏览量计数")]
        MinIO[("MinIO / 本地存储<br/>富文本图片/Excel 附件")]
    end

    subgraph Future["未来扩展（本期不实现）"]
        ES[("Elasticsearch<br/>全文检索替换")]
        XXL[("XXL-Job<br/>爬虫调度")]
        SMS["短信/邮件服务商"]
    end

    PC & ADMIN & MP & APP --> NG --> API
    API --> MySQL & Redis & MinIO
    CRAWLER -.预留.- XXL
    PORTAL -.预留搜索切换.- ES
    NOTIFY -.预留.- SMS
```

### 2.2 架构决策说明

| 决策 | 说明 |
|---|---|
| 前后端分离 | 两套前端（portal-web / admin-web）独立构建部署，通过 Nginx 托管静态资源并反代 `/api` 到后端 |
| 统一 API | C 端走 `/api/v1/portal/**`（匿名+用户 Token），B 端走 `/api/v1/admin/**`（管理员 Token），共享同一 Service 层，为小程序/App 复用做准备 |
| 单体分模块 | 第一期用单体 Spring Boot + 清晰模块边界（package / Maven module），避免过度设计；模块间仅通过接口调用，未来可平滑拆微服务 |
| 搜索抽象 | 定义 `SearchEngine` 接口，本期实现 `MysqlSearchEngine`（FULLTEXT + ngram），预留 `EsSearchEngine` 实现类，配置一键切换 |
| 定时任务 | 截止提醒扫描用 Spring `@Scheduled` 起步，预留 XXL-Job 接入点（爬虫调度也用同一入口） |

---

## 3. 技术栈选型及理由

### 3.1 后端

| 技术 | 版本 | 理由 |
|---|---|---|
| JDK | 17 (LTS) | Spring Boot 3 最低要求，长期支持 |
| Spring Boot | 3.2.x | 生态成熟、内嵌 Tomcat、Actuator 监控、与 Spring Security 6 无缝集成 |
| Spring Security + JWT (jjwt 0.12) | — | 无状态鉴权，多端（PC/小程序/App）共用 Token 机制；RBAC 权限模型原生支持 |
| MyBatis-Plus | 3.5.x | 国产化程度高、CRUD 零 XML、分页插件成熟、支持字段自动填充，AI 生成代码效率高 |
| MySQL | 8.0 | `FULLTEXT + ngram parser` 支持中文全文检索；窗口函数支撑统计看板 |
| Redis | 7.x | 浏览量计数（`INCR` 批量回写）、热门搜索词（ZSET）、接口缓存、登录失败限流 |
| Hutool | 5.8.x | Excel 导入导出（EasyExcel 可选，本期用 EasyExcel 更稳）、验证码、工具类 |
| EasyExcel | 3.3.x | 批量导入 Excel 校验，流式读取防 OOM |
| springdoc-openapi | 2.x | 自动生成 OpenAPI3 文档，供 AI / 前端联调使用 |
| Flyway | — | 数据库版本化迁移脚本，保证环境一致 |
| Lombok / MapStruct | — | 减少样板代码；DTO 与 Entity 转换 |

### 3.2 前端（两套应用，同一技术底座）

| 技术 | 版本 | 理由 |
|---|---|---|
| Vue | 3.4+ (Composition API + `<script setup>`) | 当前主流，AI 生成质量最高 |
| Vite | 5.x | 秒级冷启动，原生 ESM |
| TypeScript | 5.x | API 类型契约（由 OpenAPI 生成或手写 d.ts），降低多端联调成本 |
| Vue Router | 4.x | 路由守卫做登录/权限拦截 |
| Pinia | 2.x | 状态管理（用户、字典、订阅偏好） |
| Element Plus（B 端） | 2.x | 后台管理组件覆盖全：表格、表单、树选择、富文本适配 |
| Naive UI 或 Element Plus（C 端） | 2.x | C 端推荐 Element Plus + 自定义主题，也可用 Naive UI；保证 PC 优先 + 基础响应式 |
| Axios | 1.x | 统一拦截器：Token 注入、401 跳转、错误统一提示 |
| wangEditor | 5.x | B 端富文本编辑公告（国产、开源、Vue3 友好） |
| ECharts | 5.x | B 端数据看板图表 |
| dayjs | — | 报名截止日历视图 |
| pnpm workspace | — | monorepo 管理 `portal-web` / `admin-web` / `packages/shared`（共享类型、请求封装、地区级联组件） |

### 3.3 部署

- **开发期**：Docker Compose 一键起 `mysql + redis + backend + nginx(两前端)`。
- **生产期**：Nginx 托管两套前端静态资源，`/api` 反代 Spring Boot；HTTPS 强制。

---

## 4. 数据库设计（完整表结构）

> 命名规范：小写下划线；所有表含 `create_time / update_time`；逻辑删除 `deleted`（仅后台基础数据用，招聘信息用状态机不物理删除）。
> 字符集：`utf8mb4`；引擎：`InnoDB`。

### 4.1 ER 总览图

```mermaid
erDiagram
    sys_admin ||--o{ sys_admin_role : "拥有"
    sys_role ||--o{ sys_admin_role : "被分配"
    sys_role ||--o{ sys_role_permission : "包含"
    sys_permission ||--o{ sys_role_permission : "被包含"

    region ||--o{ recruitment_info : "所属地区"
    recruitment_info ||--o{ audit_record : "审核记录"
    recruitment_info ||--o{ feedback : "纠错反馈"
    recruitment_info ||--o{ favorite : "被收藏"
    user ||--o{ favorite : "收藏"
    user ||--o{ subscription : "订阅偏好"
    user ||--o{ notification : "站内通知"
    user ||--o{ feedback : "提交反馈"

    recruitment_info }o--|| dict_item : "info_type"
    crawler_source ||--o{ crawler_task : "产出任务"
    crawler_task ||--o{ crawler_result : "采集结果"
    crawler_result ||..o{ recruitment_info : "转正式(进入待审核)"
```

### 4.2 系统管理域（B 端）

```sql
-- 后台管理员
CREATE TABLE sys_admin (
  id            BIGINT PRIMARY KEY AUTO_INCREMENT,
  username      VARCHAR(50)  NOT NULL UNIQUE COMMENT '登录名',
  password_hash VARCHAR(100) NOT NULL COMMENT 'BCrypt',
  real_name     VARCHAR(50)  COMMENT '姓名',
  phone         VARCHAR(20),
  email         VARCHAR(100),
  avatar        VARCHAR(255),
  status        TINYINT DEFAULT 1 COMMENT '1启用 0禁用',
  last_login_time DATETIME,
  deleted       TINYINT DEFAULT 0,
  create_time   DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 角色：SUPER_ADMIN / CONTENT_OPERATOR(内容运营) / AUDITOR(审核员)
CREATE TABLE sys_role (
  id        BIGINT PRIMARY KEY AUTO_INCREMENT,
  role_code VARCHAR(50) NOT NULL UNIQUE,
  role_name VARCHAR(50) NOT NULL,
  remark    VARCHAR(200),
  status    TINYINT DEFAULT 1,
  deleted   TINYINT DEFAULT 0,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE sys_admin_role (
  id      BIGINT PRIMARY KEY AUTO_INCREMENT,
  admin_id BIGINT NOT NULL,
  role_id  BIGINT NOT NULL,
  UNIQUE KEY uk_admin_role (admin_id, role_id)
);

-- 权限点：如 recruitment:create / recruitment:audit / dict:manage / import:execute
CREATE TABLE sys_permission (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  perm_code   VARCHAR(100) NOT NULL UNIQUE,
  perm_name   VARCHAR(100) NOT NULL,
  perm_type   TINYINT COMMENT '1菜单 2按钮/接口',
  parent_id   BIGINT DEFAULT 0,
  sort_no     INT DEFAULT 0,
  status      TINYINT DEFAULT 1,
  deleted     TINYINT DEFAULT 0
);

CREATE TABLE sys_role_permission (
  id      BIGINT PRIMARY KEY AUTO_INCREMENT,
  role_id BIGINT NOT NULL,
  perm_id BIGINT NOT NULL,
  UNIQUE KEY uk_role_perm (role_id, perm_id)
);

-- 操作日志（AOP 切面自动记录）
CREATE TABLE sys_operation_log (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  admin_id    BIGINT,
  admin_name  VARCHAR(50),
  module      VARCHAR(50)  COMMENT '如 recruitment / audit / dict',
  operation   VARCHAR(50)  COMMENT 'CREATE/UPDATE/DELETE/PUBLISH/AUDIT/IMPORT',
  target_id   BIGINT       COMMENT '操作对象ID',
  detail      VARCHAR(1000) COMMENT '变更摘要(JSON)',
  ip          VARCHAR(50),
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_module_target (module, target_id),
  KEY idx_create_time (create_time)
);
```

### 4.3 字典与地区域

```sql
CREATE TABLE sys_dict_type (
  id        BIGINT PRIMARY KEY AUTO_INCREMENT,
  type_code VARCHAR(50) NOT NULL UNIQUE COMMENT 'info_type / company_nature / education / source_channel...',
  type_name VARCHAR(50) NOT NULL,
  remark    VARCHAR(200),
  status    TINYINT DEFAULT 1,
  deleted   TINYINT DEFAULT 0,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE sys_dict_item (
  id         BIGINT PRIMARY KEY AUTO_INCREMENT,
  type_code  VARCHAR(50) NOT NULL,
  item_value VARCHAR(50) NOT NULL COMMENT '如 institution / state_owned',
  item_label VARCHAR(100) NOT NULL COMMENT '如 事业编',
  sort_no    INT DEFAULT 0,
  status     TINYINT DEFAULT 1,
  deleted    TINYINT DEFAULT 0,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_type_value (type_code, item_value)
);

-- 地区树（省→市→区县，三级；预置全国行政区划，提供初始化 SQL）
CREATE TABLE region (
  id         BIGINT PRIMARY KEY COMMENT '行政区划代码，如 110000',
  parent_id  BIGINT DEFAULT 0,
  level      TINYINT COMMENT '1省 2市 3区县',
  name       VARCHAR(50) NOT NULL,
  short_name VARCHAR(20),
  sort_no    INT DEFAULT 0,
  status     TINYINT DEFAULT 1,
  KEY idx_parent (parent_id)
);
```

### 4.4 招聘信息核心域

```sql
-- 招聘信息主表（核心表）
CREATE TABLE recruitment_info (
  id               BIGINT PRIMARY KEY AUTO_INCREMENT,
  title            VARCHAR(300) NOT NULL COMMENT '公告标题',
  info_type        VARCHAR(20)  NOT NULL COMMENT 'institution/state_owned/civil_exam/private/foreign',
  company_name     VARCHAR(200) NOT NULL COMMENT '单位名称',
  company_nature   VARCHAR(20)  COMMENT '企业性质(字典 company_nature)',
  industry         VARCHAR(50)  COMMENT '行业',
  province_id      BIGINT       COMMENT '省 region.id',
  city_id          BIGINT       COMMENT '市',
  district_id      BIGINT       COMMENT '区县',
  work_address     VARCHAR(300) COMMENT '详细工作地点',
  position_name    VARCHAR(200) COMMENT '岗位名称',
  headcount        INT          COMMENT '招聘人数',
  salary_min       DECIMAL(10,2) COMMENT '月薪下限(千元)',
  salary_max       DECIMAL(10,2) COMMENT '月薪上限(千元)',
  education        VARCHAR(20)  COMMENT '学历要求(字典 education)',
  content          MEDIUMTEXT   NOT NULL COMMENT '公告全文(富文本HTML)',
  register_start   DATE COMMENT '报名开始日',
  register_end     DATE COMMENT '报名截止日(提醒与日历依赖)',
  exam_time        DATE COMMENT '考试时间(可选)',
  apply_url        VARCHAR(500) COMMENT '报名入口链接',
  source_url       VARCHAR(500) COMMENT '原文来源链接',
  source_channel   VARCHAR(20)  DEFAULT 'manual' COMMENT 'manual人工/crawler爬虫/import批量导入',
  crawler_result_id BIGINT      COMMENT '来源爬虫结果ID(预留)',
  status           VARCHAR(20)  NOT NULL DEFAULT 'DRAFT' COMMENT 'DRAFT草稿/PENDING_AUDIT待审核/AUDIT_PASS审核通过/AUDIT_REJECT审核驳回/PUBLISHED已发布/OFFLINE已下架',
  is_top           TINYINT DEFAULT 0 COMMENT '置顶',
  view_count       INT DEFAULT 0 COMMENT '浏览量(Redis计数异步回写)',
  favorite_count   INT DEFAULT 0,
  publish_time     DATETIME COMMENT '对外发布时间',
  publish_admin_id BIGINT,
  audit_status_lock TINYINT DEFAULT 0 COMMENT '防并发审核冲突(乐观锁备用)',
  deleted          TINYINT DEFAULT 0,
  create_time      DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- 检索性能关键索引
  FULLTEXT INDEX ft_title_content (title, content) WITH PARSER ngram,  -- 中文全文检索
  KEY idx_type_status_publish (info_type, status, publish_time),       -- 类型筛选+时间排序
  KEY idx_region_status (province_id, city_id, district_id, status),   -- 地区筛选
  KEY idx_register_end (register_end, status),                         -- 即将截止排序/提醒扫描
  KEY idx_create_time (create_time),
  KEY idx_company (company_name)
);

-- 审核记录
CREATE TABLE audit_record (
  id           BIGINT PRIMARY KEY AUTO_INCREMENT,
  info_id      BIGINT NOT NULL,
  action       VARCHAR(20) NOT NULL COMMENT 'SUBMIT提交/APPROVE通过/REJECT驳回/OFFLINE下架/PUBLISH发布',
  auditor_id   BIGINT,
  auditor_name VARCHAR(50),
  opinion      VARCHAR(500) COMMENT '审核意见(驳回必填)',
  snapshot_status VARCHAR(20) COMMENT '审核前状态',
  create_time  DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_info (info_id)
);

-- 公告轮播（首页最新公告，独立于招聘信息，运营手动配置）
CREATE TABLE announcement (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  title       VARCHAR(200) NOT NULL,
  summary     VARCHAR(500),
  link_url    VARCHAR(500) COMMENT '可链接到招聘详情或外链',
  sort_no     INT DEFAULT 0,
  status      TINYINT DEFAULT 1 COMMENT '1上架 0下架',
  start_time  DATETIME,
  end_time    DATETIME,
  deleted     TINYINT DEFAULT 0,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 纠错反馈
CREATE TABLE feedback (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  info_id     BIGINT COMMENT '关联招聘信息',
  user_id     BIGINT COMMENT '登录用户,可空(匿名)',
  contact     VARCHAR(100) COMMENT '联系方式',
  content     VARCHAR(1000) NOT NULL COMMENT '反馈内容',
  status      VARCHAR(20) DEFAULT 'PENDING' COMMENT 'PENDING/PROCESSED/IGNORED',
  handle_remark VARCHAR(500),
  handler_id  BIGINT,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_info (info_id), KEY idx_status (status)
);
```

### 4.5 C 端用户域

```sql
-- C 端用户（与后台 sys_admin 完全隔离）
CREATE TABLE user (
  id             BIGINT PRIMARY KEY AUTO_INCREMENT,
  nickname       VARCHAR(50),
  phone          VARCHAR(20) UNIQUE COMMENT '手机号或邮箱至少一项',
  email          VARCHAR(100) UNIQUE,
  password_hash  VARCHAR(100) COMMENT 'BCrypt',
  avatar         VARCHAR(255),
  status         TINYINT DEFAULT 1 COMMENT '1正常 0封禁',
  register_time  DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_login_time DATETIME,
  create_time    DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time    DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 收藏夹
CREATE TABLE favorite (
  id      BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  info_id BIGINT NOT NULL,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_info (user_id, info_id),
  KEY idx_user (user_id)
);

-- 订阅偏好（关注地区 + 岗位类型）
CREATE TABLE subscription (
  id            BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id       BIGINT NOT NULL,
  info_types    VARCHAR(200) COMMENT '关注类型,逗号分隔: institution,civil_exam',
  province_ids  VARCHAR(500) COMMENT '关注省份,逗号分隔',
  city_ids      VARCHAR(500) COMMENT '关注城市,逗号分隔',
  remind_enabled TINYINT DEFAULT 1 COMMENT '截止日提醒开关',
  remind_days    INT DEFAULT 3 COMMENT '截止前N天提醒',
  create_time   DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user (user_id),
  KEY idx_user (user_id)
);

-- 站内通知（含截止日提醒、审核结果等系统通知）
CREATE TABLE notification (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id     BIGINT NOT NULL,
  title       VARCHAR(200) NOT NULL,
  content     VARCHAR(1000),
  type        VARCHAR(20) DEFAULT 'SYSTEM' COMMENT 'SYSTEM/DEADLINE_REMIND/RESULT',
  ref_id      BIGINT COMMENT '关联信息ID',
  is_read     TINYINT DEFAULT 0,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_read (user_id, is_read, create_time)
);

-- 浏览记录（支撑"我的足迹"，可选）
CREATE TABLE browse_log (
  id         BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id    BIGINT COMMENT '可空=游客',
  info_id    BIGINT NOT NULL,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_time (user_id, create_time)
);
```

### 4.6 爬虫预留域（本期只建表 + 管理界面，无采集逻辑）

```sql
-- 采集源配置
CREATE TABLE crawler_source (
  id           BIGINT PRIMARY KEY AUTO_INCREMENT,
  source_name  VARCHAR(100) NOT NULL COMMENT '如 示例：某省人事考试网',
  source_type  VARCHAR(20)  COMMENT 'institution/state_owned/civil_exam/private/foreign',
  base_url     VARCHAR(500),
  config_json  JSON COMMENT '采集配置(预留:列表页规则/详情规则)',
  robots_checked TINYINT DEFAULT 0 COMMENT 'robots协议确认',
  rate_limit   INT DEFAULT 5 COMMENT '频率限制(次/分钟)',
  copyright_note VARCHAR(500) COMMENT '版权标注说明',
  status       VARCHAR(20) DEFAULT 'DISABLED' COMMENT 'ENABLED/DISABLED',
  deleted      TINYINT DEFAULT 0,
  create_time  DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 采集任务
CREATE TABLE crawler_task (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  source_id   BIGINT NOT NULL,
  task_name   VARCHAR(100),
  cron_expr   VARCHAR(50) COMMENT '调度表达式(预留)',
  status      VARCHAR(20) DEFAULT 'CREATED' COMMENT 'CREATED/RUNNING/SUCCESS/FAILED/PAUSED(本期仅手工置态模拟)',
  last_run_time DATETIME,
  next_run_time DATETIME,
  total_count  INT DEFAULT 0 COMMENT '累计采集条数',
  remark      VARCHAR(500),
  deleted     TINYINT DEFAULT 0,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 采集结果（未来爬虫落库即进此表，一键"转为待审核招聘信息"）
CREATE TABLE crawler_result (
  id           BIGINT PRIMARY KEY AUTO_INCREMENT,
  task_id      BIGINT NOT NULL,
  source_url   VARCHAR(500) NOT NULL,
  title        VARCHAR(300),
  raw_content  MEDIUMTEXT COMMENT '原始内容',
  info_type    VARCHAR(20),
  company_name VARCHAR(200),
  region_hint  VARCHAR(100),
  register_end DATE,
  status       VARCHAR(20) DEFAULT 'PENDING_REVIEW' COMMENT 'PENDING_REVIEW/CONVERTED(已转待审核)/IGNORED/DUPLICATED',
  converted_info_id BIGINT COMMENT '转换后的 recruitment_info.id',
  dup_check_hash VARCHAR(64) COMMENT 'URL+标题哈希,判重',
  create_time  DATETIME DEFAULT CURRENT_TIMESTAMP,
  update_time  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_hash (dup_check_hash),
  KEY idx_task (task_id), KEY idx_status (status)
);
```

### 4.7 统计域

```sql
-- 热门搜索词（Redis ZSET 为主，定时快照落库供看板）
CREATE TABLE search_keyword_stat (
  id          BIGINT PRIMARY KEY AUTO_INCREMENT,
  keyword     VARCHAR(100) NOT NULL,
  hit_count   INT DEFAULT 0,
  stat_date   DATE NOT NULL,
  UNIQUE KEY uk_kw_date (keyword, stat_date)
);

-- 信息状态流转图示（status 字段取值即状态机）
-- DRAFT → PENDING_AUDIT → AUDIT_PASS → PUBLISHED → OFFLINE
--              ↓ REJECT                     ↓
--          (修改后重新提交)              (可重新发布)
```

---

## 5. 后端工程结构与 API 设计

### 5.1 Maven 多模块结构

```text
recruit-server/
├── pom.xml                      (parent)
├── recruit-common/              # 通用: Result<T>/异常/工具/常量/Redis配置
├── recruit-domain/              # Entity/Mapper/DTO/枚举(Flyway脚本在此或单独)
├── recruit-system/              # 字典/地区/管理员/角色权限/操作日志
├── recruit-recruitment/         # 招聘信息CRUD/审核/批量导入/反馈
├── recruit-portal/              # C端: 列表/搜索/详情/收藏/订阅/通知
├── recruit-crawler/             # 爬虫预留: source/task/result 管理接口(无采集)
└── recruit-bootstrap/           # 启动模块: 配置/安全/定时任务/启动类
```

### 5.2 统一响应与异常

```json
// 统一响应 Result<T>
{ "code": 0, "message": "success", "data": { ... } }
// code: 0成功; 401未登录; 403无权限; 400参数错误; 404不存在; 500服务器错误
// 分页统一: data = { "list": [...], "total": 100, "pageNo": 1, "pageSize": 20 }
```

### 5.3 API 模块划分总表

> 所有接口前缀 `/api/v1`。C 端 `portal` 支持游客访问，需登录处标注 🔐；B 端 `admin` 全部需 JWT + 权限点。

#### 5.3.1 认证模块（公共）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/auth/admin/login` | B 端管理员登录（返回 JWT + 权限列表） |
| POST | `/auth/register` | C 端注册（手机号或邮箱 + 密码 + 验证码） |
| POST | `/auth/login` | C 端登录 |
| POST | `/auth/captcha/send` | 发送验证码（开发环境返回固定码，预留短信/邮件 Provider 接口） |
| POST | `/auth/logout` | 登出（Redis 黑名单 Token） |
| GET | `/auth/me` | 🔐 当前用户信息 |

#### 5.3.2 C 端 portal 模块

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/portal/home` | 首页聚合：轮播公告、最新 N 条(每类)、热门地区、热门搜索词 |
| GET | `/portal/infos` | 列表查询：`infoType,provinceId,cityId,districtId,publishStart,publishEnd,deadlineStart,deadlineEnd,keyword,sort(newest/hottest/deadline),pageNo,pageSize` |
| GET | `/portal/infos/{id}` | 详情（浏览量 Redis 计数；仅 `PUBLISHED` 可见，否则 404） |
| GET | `/portal/infos/{id}/related` | 相关推荐（同类型同省） |
| GET | `/portal/calendar` | 截止日历：`month` → 按日期分组的截止信息列表 |
| POST | `/portal/feedbacks` | 提交纠错反馈 |
| GET | `/portal/hot-keywords` | 热门搜索词 TOP10 |
| POST | `/portal/favorites/{infoId}` | 🔐 收藏 |
| DELETE | `/portal/favorites/{infoId}` | 🔐 取消收藏 |
| GET | `/portal/favorites` | 🔐 我的收藏（分页） |
| GET | `/portal/subscription` | 🔐 获取订阅偏好 |
| PUT | `/portal/subscription` | 🔐 保存订阅偏好 |
| GET | `/portal/notifications` | 🔐 站内通知列表 |
| PUT | `/portal/notifications/read` | 🔐 标记已读（单个/全部） |
| GET | `/portal/notifications/unread-count` | 🔐 未读数 |
| GET | `/portal/regions/tree` | 省市区树（缓存） |
| GET | `/portal/dicts/{typeCode}` | 字典项（缓存） |

#### 5.3.3 B 端 admin 模块

**招聘信息管理**（权限点 `recruitment:*`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/admin/infos` | 分页查询（多条件：类型/地区/状态/时间/关键词） |
| GET | `/admin/infos/{id}` | 详情 |
| POST | `/admin/infos` | 新增（默认 DRAFT，可携带 submit=true 直接送审） |
| PUT | `/admin/infos/{id}` | 编辑（PUBLISHED 编辑后自动回到 PENDING_AUDIT） |
| DELETE | `/admin/infos/{id}` | 删除（逻辑删除，仅草稿/驳回/下架可删） |
| PUT | `/admin/infos/{id}/submit` | 送审 |
| PUT | `/admin/infos/{id}/publish` | 发布（仅 AUDIT_PASS 可发布） |
| PUT | `/admin/infos/{id}/offline` | 下架 |
| PUT | `/admin/infos/{id}/top` | 置顶/取消置顶 |
| POST | `/admin/infos/import/template` | 下载 Excel 模板 |
| POST | `/admin/infos/import` | 上传 Excel（EasyExcel 逐行校验，返回成功/失败明细） |
| GET | `/admin/infos/import/history` | 导入历史 |

**审核流**（权限点 `audit:*`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/admin/audit/pending` | 待审核队列（source_channel 可区分人工/爬虫/导入） |
| GET | `/admin/audit/records/{infoId}` | 某信息的审核历史 |
| POST | `/admin/audit/{infoId}/approve` | 通过（必填审核意见可选） |
| POST | `/admin/audit/{infoId}/reject` | 驳回（意见必填） |

**字典管理**（`dict:*`）：`GET/POST/PUT/DELETE /admin/dicts/types`、`/admin/dicts/items`
**地区管理**（`region:*`）：`GET /admin/regions/tree`、`POST/PUT/DELETE /admin/regions`
**管理员与权限**（`sys:*`）：`/admin/sys/admins`、`/admin/sys/roles`、`/admin/sys/permissions`、`/admin/sys/logs`（操作日志分页查询）
**爬虫预留**（`crawler:*`，仅管理界面）：`/admin/crawler/sources` CRUD、`/admin/crawler/tasks` CRUD + 手工置态、`/admin/crawler/results`（列表/查看/转待审核/忽略）
**看板**（`dashboard:view`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/admin/dashboard/overview` | 信息总量、待审核数、用户数、今日新增 |
| GET | `/admin/dashboard/type-distribution` | 各类型分布（饼图） |
| GET | `/admin/dashboard/recent-30d` | 近 30 天新增趋势（折线） |
| GET | `/admin/dashboard/hot-keywords` | 热门搜索词 TOP20（柱状） |

---

## 6. 对外主平台（C 端，PC 网站）设计方案

### 6.1 前端工程结构（portal-web）

```text
portal-web/
├── src/
│   ├── api/               # 按模块封装 axios 请求: home.ts, info.ts, user.ts ...
│   ├── assets/styles/     # 主题变量、招聘平台风格样式
│   ├── components/
│   │   ├── RegionCascader.vue      # 省市区三级联动(共享包复用)
│   │   ├── InfoCard.vue            # 信息卡片
│   │   ├── CountdownTag.vue        # 截止倒计时标签
│   │   ├── SearchBar.vue           # 全局搜索框
│   │   └── EmptyState.vue
│   ├── composables/       # useAuth / useFavorite / useDict
│   ├── layouts/           # DefaultLayout (Header+Footer)
│   ├── router/            # 路由+守卫(需登录页拦截)
│   ├── stores/            # user.ts / dict.ts
│   ├── types/             # API 类型定义
│   ├── utils/
│   └── views/
│       ├── home/Index.vue              # 首页
│       ├── list/Index.vue              # 招聘列表页
│       ├── detail/Index.vue            # 详情页
│       ├── calendar/Index.vue          # 截止日历
│       ├── user/Login.vue / Register.vue
│       ├── user/Favorites.vue          # 收藏夹
│       ├── user/Subscription.vue       # 订阅偏好
│       ├── user/Notifications.vue      # 站内通知
│       └── feedback/Index.vue          # 纠错反馈
├── .env.development / .env.production
└── vite.config.ts         # /api 代理到 localhost:8080
```

### 6.2 页面结构与路由

| 路由 | 页面 | 核心内容 |
|---|---|---|
| `/` | 首页 | 顶部全局搜索框（大、居中、热门词下拉）；最新公告轮播 + 列表；五类信息入口卡片（事业编/国央企/公考/私企/外企，点击跳列表带类型参数）；热门地区快捷入口（按访问量/信息量）；页脚合规声明 |
| `/list` | 招聘列表页 | 左侧/顶部筛选区：类型 Tab、省市区三级联动、发布时间区间、报名截止区间、学历；关键词搜索框；排序 Tab：最新/最热/即将截止；信息卡片列表 + 分页；卡片展示：标题、类型标签、地区、单位、截止日倒计时、浏览量 |
| `/info/:id` | 详情页 | 公告富文本全文、单位名称、岗位要求、报名时间区间（进行中/已截止状态徽标）、报名入口链接按钮、原文来源链接、浏览量；右侧栏：收藏按钮、纠错反馈入口、相关推荐 |
| `/calendar` | 截止日历 | 月历视图，截止日打点，点击查看当日截止信息；支持按类型/地区过滤 |
| `/login` `/register` | 用户 | 手机号或邮箱 + 密码 + 验证码；注册成功自动登录 |
| `/user/favorites` | 收藏夹 | 收藏列表（🔐，守卫拦截跳登录），可取消收藏 |
| `/user/subscription` | 订阅偏好 | 关注类型多选 + 地区多选 + 提醒开关 + 提前天数（🔐） |
| `/user/notifications` | 站内通知 | 通知列表、未读角标（Header 铃铛）、全部已读（🔐） |

### 6.3 C 端核心交互流程

```mermaid
flowchart LR
    A[用户访问首页] --> B{输入关键词?}
    B -- 是 --> C[搜索建议/热门词]
    C --> D[跳转列表页带keyword]
    B -- 否 --> E[点击类型卡片/地区入口]
    E --> D
    D --> F[组合筛选: 类型+地区+时间]
    F --> G[调用 GET /portal/infos]
    G --> H[卡片列表+分页]
    H --> I[点击卡片]
    I --> J[详情页 GET /portal/infos/id]
    J --> K{登录?}
    K -- 否 --> L[提示登录,跳/login]
    K -- 是 --> M[收藏/订阅/反馈]
```

### 6.4 用户系统流程

```mermaid
sequenceDiagram
    participant U as 用户
    participant F as portal-web
    participant B as recruit-server
    participant R as Redis

    U->>F: 注册(手机/邮箱+密码)
    F->>B: POST /auth/captcha/send
    B->>R: 存验证码(5min过期, 60s限发)
    B-->>F: 开发环境返回固定码
    U->>F: 提交注册
    F->>B: POST /auth/register
    B->>B: 校验验证码+唯一性, BCrypt存hash
    F->>B: POST /auth/login
    B-->>F: JWT(2h) + refresh提示
    F->>F: Pinia存user, localStorage存token
    F->>B: 后续请求 Header: Authorization Bearer xxx
    Note over B: 401时 axios拦截器清除token跳/login
```

---

## 7. 后台管理系统（B 端）设计方案

### 7.1 前端工程结构（admin-web）

```text
admin-web/
├── src/
│   ├── api/
│   ├── components/
│   │   ├── RichEditor.vue        # wangEditor 封装
│   │   ├── RegionTreeSelect.vue  # 地区树选择
│   │   └── ImportDialog.vue      # Excel 导入弹窗(模板下载+上传+结果明细)
│   ├── layouts/                  # 侧边菜单 + 顶栏(用户/权限)
│   ├── router/                   # 动态路由按权限过滤
│   ├── stores/                   # admin.ts(token, 权限点列表)
│   ├── views/
│   │   ├── login/Index.vue
│   │   ├── dashboard/Index.vue           # 数据看板(ECharts)
│   │   ├── recruitment/List.vue          # 信息管理列表(状态筛选+操作列)
│   │   ├── recruitment/Edit.vue          # 新增/编辑(富文本+三级地区)
│   │   ├── recruitment/Import.vue        # 批量导入
│   │   ├── audit/Pending.vue             # 待审核队列+审核弹窗
│   │   ├── audit/History.vue             # 审核历史
│   │   ├── dict/Type.vue / Item.vue      # 字典管理
│   │   ├── region/Index.vue              # 地区树管理
│   │   ├── crawler/Source.vue / Task.vue / Result.vue  # 爬虫预留界面
│   │   ├── feedback/Index.vue            # 反馈处理
│   │   └── system/Admin.vue / Role.vue / Log.vue  # 用户权限日志
└── vite.config.ts
```

### 7.2 菜单与权限矩阵

| 菜单 | SUPER_ADMIN | CONTENT_OPERATOR(内容运营) | AUDITOR(审核员) |
|---|---|---|---|
| 数据看板 | ✅ | ✅ | ✅ |
| 招聘信息：新增/编辑/导入 | ✅ | ✅ | ❌ |
| 招聘信息：发布/下架/置顶 | ✅ | ✅ | ❌ |
| 招聘信息：查看 | ✅ | ✅ | ✅ |
| 审核队列：通过/驳回 | ✅ | ❌ | ✅ |
| 字典/地区管理 | ✅ | 只读 | ❌ |
| 爬虫任务管理（预留） | ✅ | ✅ | ❌ |
| 反馈处理 | ✅ | ✅ | ❌ |
| 管理员/角色/日志 | ✅ | ❌ | ❌ |

### 7.3 B 端核心流程

#### 信息录入 → 审核 → 发布全流程（状态机）

```mermaid
stateDiagram-v2
    [*] --> DRAFT: 运营新增/批量导入
    [*] --> PENDING_AUDIT: 新增时勾选直接送审
    DRAFT --> PENDING_AUDIT: 提交审核
    PENDING_AUDIT --> AUDIT_PASS: 审核员通过
    PENDING_AUDIT --> AUDIT_REJECT: 驳回(必填意见)
    AUDIT_REJECT --> DRAFT: 运营修改后重新编辑
    AUDIT_PASS --> PUBLISHED: 发布(记录publish_time)
    PUBLISHED --> OFFLINE: 下架
    OFFLINE --> PENDING_AUDIT: 修改内容后重新送审
    PUBLISHED --> PENDING_AUDIT: 已发布信息被编辑
    OFFLINE --> [*]: 删除(仅草稿/驳回/下架)
    note right of PUBLISHED: 仅 PUBLISHED 状态对 C 端可见
```

#### 批量导入流程

```mermaid
flowchart TB
    A[下载Excel模板<br/>POST /admin/infos/import/template] --> B[运营填写数据]
    B --> C[上传Excel<br/>POST /admin/infos/import]
    C --> D[EasyExcel逐行读取]
    D --> E{逐行校验<br/>必填项/类型值/地区存在/<br/>截止日>=开始日/标题<300字}
    E -- 合法 --> F[入库 status=DRAFT<br/>source_channel=import]
    E -- 非法 --> G[记录行号+错误原因]
    F --> H[返回导入结果:<br/>成功N条/失败M条+明细]
    G --> H
    H --> I[失败明细可下载修正后重传]
```

#### 爬虫结果流转（预留设计，本期只做界面与接口）

```mermaid
flowchart LR
    subgraph Future["未来爬虫(不实现)"]
        X[采集脚本] -->|落库| CR[(crawler_result<br/>PENDING_REVIEW)]
    end
    CR --> Y{审核员处理}
    Y -->|转为待审核| RI[生成 recruitment_info<br/>status=PENDING_AUDIT<br/>source_channel=crawler]
    RI --> Q[进入统一审核队列]
    Y -->|忽略| IG[IGNORED]
    Y -->|判重| DU[DUPLICATED<br/>基于dup_check_hash]
    Q --> AP[通过→发布→C端可见]
```

> 合规提示界面要求：爬虫源管理页面固定展示提示卡片——"采集前必须确认目标站点 robots 协议；限制采集频率（默认 ≤5 次/分钟）；保留原文来源链接与版权标注；不得采集个人隐私数据。"

#### 数据看板

- 顶部指标卡：信息总量 / 待审核 / C端用户数 / 今日新增
- 饼图：各信息类型分布（`GROUP BY info_type`）
- 折线图：近 30 天新增趋势（`publish_time/create_time` 按天聚合，SQL 日期补零）
- 柱状图：热门搜索词 TOP20（Redis ZSET `ZREVRANGE`，每日快照落库）

---

## 8. 关键业务流程图

### 8.1 全链路打通流程（验收主链路）

```mermaid
flowchart TB
    A1[运营登录admin-web] --> A2[字典确认:类型/地区就绪]
    A2 --> A3[新增招聘信息<br/>示例：某某市事业单位公开招聘]
    A3 --> A4[送审 status=PENDING_AUDIT]
    A4 --> A5[审核员在待审核队列通过]
    A5 --> A6[运营点击发布 status=PUBLISHED]
    A6 --> A7[C端列表页按类型+地区检索到该信息]
    A7 --> A8[详情页正常展示+浏览量+1]
    A8 --> A9[用户注册登录]
    A9 --> A10[收藏该信息/设置订阅偏好]
    A10 --> A11[定时任务扫描即将截止信息<br/>生成站内提醒 notification]
    A2 -.对照.-> Z1[未审核信息C端404]
    A2 -.对照.-> Z2[下架信息C端不可见]
```

### 8.2 截止日提醒流程

```mermaid
flowchart TB
    A[每日定时任务 @Scheduled 08:00] --> B[查询 PUBLISHED 且<br/>register_end 在未来N天内的信息]
    B --> C[按订阅偏好匹配:<br/>info_types ∩ 订阅类型<br/>province/city ∩ 订阅地区]
    C --> D[匹配到的 user 生成 notification<br/>type=DEADLINE_REMIND]
    D --> E[用户登录后 Header 铃铛未读角标]
    C --> F[无匹配则跳过,避免骚扰]
```

### 8.3 浏览量与热门统计流程

```mermaid
flowchart LR
    A[详情页访问] --> B[Redis INCR view:info:{id} <br/> 同时记录搜索词 ZINCRBY hot:kw]
    B --> C[定时任务每10分钟<br/>批量 GET 并回写 MySQL view_count]
    B --> D[每日快照热门词<br/>落 search_keyword_stat]
```

---

## 9. 搜索与性能设计（预留 Elasticsearch 扩展）

### 9.1 搜索抽象层

```java
public interface SearchEngine {
    PageResult<RecruitmentInfo> search(SearchQuery query);   // 关键词+筛选+排序+分页
    List<String> suggest(String keyword);                    // 搜索建议
}
// 本期实现: MysqlSearchEngine
//   MATCH(title, content) AGAINST(? IN BOOLEAN MODE)  (ngram parser, 中文可用)
//   + status='PUBLISHED' 前置过滤 + 其余筛选走索引
// 预留实现: EsSearchEngine (二期)
//   依赖注入按 spring.search.engine=mysql|es 配置切换, C端接口签名不变
```

### 9.2 查询规范（保证筛选性能）

1. **强制前置条件**：C 端所有列表/搜索 SQL 必须带 `status = 'PUBLISHED' AND deleted = 0`。
2. **索引覆盖**：类型+时间走 `idx_type_status_publish`；地区走 `idx_region_status`；截止排序走 `idx_register_end`。
3. **深分页**：翻页超过 100 页时改用 `id > lastId` 游标分页。
4. **缓存策略**：
   - 首页聚合接口 Redis 缓存 60s；
   - 地区树/字典缓存 10min（后台变更时主动失效）；
   - 详情页 Redis 缓存 5min（内容更新/下架时删除）。
5. **浏览量**：Redis 计数异步回写，避免详情页写热点。
6. **敏感词**：发布前对 title/content 做敏感词过滤（DFA 简易实现），命中则拦截并提示。

---

## 10. 安全、合规与审核机制

| 类别 | 措施 |
|---|---|
| 认证 | BCrypt 密码；JWT（2h）+ Redis 登出黑名单；登录失败 5 次锁定 15min（Redis 计数） |
| 授权 | Spring Security 方法级 `@PreAuthorize("@ss.hasPerm('recruitment:create')")`；B 端与 C 端用户体系完全隔离 |
| 越权防护 | 收藏/订阅/通知等接口强制校验资源归属当前 userId |
| 防刷 | 验证码 60s 限发 + 图形验证码预留；注册/登录接口 IP 限流（Redis 滑动窗口） |
| XSS | 富文本入库前 HTML 白名单过滤（jsoup `Safelist`）；C 端渲染 v-html 仅用于已过滤内容 |
| 内容合规 | 无审核不发布（状态机强制）；敏感词过滤；删除/驳回留痕（audit_record + sys_operation_log） |
| 爬虫合规（预留） | 界面固定合规提示（robots / 频率限制 / 来源版权标注）；`crawler_source` 表内置 `robots_checked`、`rate_limit` 字段 |
| 数据真实 | 示例数据统一 "示例：" 前缀；Excel 导入模板备注列注明"请确保信息真实有效并保留来源链接" |
| 传输 | 生产环境 HTTPS；密码/验证码接口不写日志脱敏除外字段 |

---

## 11. 爬虫模块预留框架（本期不实现采集）

### 11.1 预留边界

```mermaid
flowchart TB
    subgraph This期实现
        S1[采集源管理界面/接口]
        S2[任务管理界面/接口<br/>仅CRUD与手工置态]
        S3[结果表+查看/转待审核/忽略/判重]
        S4[合规提示UI]
    end
    subgraph 不实现
        N1[HTTP采集引擎]
        N2[页面解析规则引擎]
        N3[调度器真实运行]
    end
    This期实现 -->|"recruit-crawler 模块接口定义<br/>CrawlerExecutor(未来实现类)"| 不实现
```

### 11.2 预留扩展点（代码契约）

```java
/** 未来爬虫引擎实现此接口；本期仅定义，不提供实现 */
public interface CrawlerExecutor {
    /** 执行一次采集任务：调用方(未来的调度器)传入 task，产出写入 crawler_result */
    CrawlerRunResult execute(CrawlerTask task);
    /** 采集前合规自检：robots 检查、频率限制、来源标注完整性 */
    ComplianceCheckResult preCheck(CrawlerSource source);
}
```

- `crawler_result → recruitment_info` 的转换逻辑本期**就实现**（`POST /admin/crawler/results/{id}/convert`），因为它是审核流的一环，且可手工造演示数据验证流转。
- 演示：可在 `crawler_result` 手工插入 2 条 `PENDING_REVIEW` 记录（"示例：" 前缀）用于界面演示转换流转。

---

## 12. AI 自动化开发任务拆解（分期交付计划）

> 以下任务按依赖顺序排列，每步完成后应可独立运行验证。AI 编码时请严格遵循本文档的表结构、API 路径与状态机定义。

### 阶段 0：工程脚手架
- [ ] T0.1 初始化 monorepo：`pnpm workspace`（portal-web / admin-web / packages/shared）+ 后端 Maven 多模块骨架 + Docker Compose（mysql/redis）
- [ ] T0.2 Flyway 建表脚本（第 4 节全部 DDL）+ 行政区划初始化数据（全国省市区）+ 字典初始化（info_type 五类、company_nature、education）+ 三个角色与权限点初始化 + 1 个超管账号（admin / Admin@123456）+ 示例数据（全部 "示例：" 前缀）
- [ ] T0.3 后端统一设施：`Result<T>`、全局异常、MyBatis-Plus 配置、Redis 配置、JWT 过滤器、RBAC 权限校验、操作日志 AOP、springdoc

### 阶段 1：后台管理系统（B 端）
- [ ] T1.1 B 端登录 + 权限点接口 + admin-web 登录页与动态菜单
- [ ] T1.2 字典管理（类型/项 CRUD）+ 地区树管理
- [ ] T1.3 招聘信息 CRUD（含富文本、三级地区选择、状态机流转接口）
- [ ] T1.4 审核流（待审核队列、通过/驳回、审核历史）
- [ ] T1.5 批量导入（模板下载、EasyExcel 校验导入、失败明细）
- [ ] T1.6 爬虫预留界面（sources/tasks/results + 合规提示卡 + 手工演示数据转换）
- [ ] T1.7 管理员/角色权限管理 + 操作日志查询
- [ ] T1.8 数据看板（4 个接口 + ECharts 图表）

### 阶段 2：对外主平台（C 端）
- [ ] T2.1 C 端注册/登录（验证码 Provider 预留）+ JWT
- [ ] T2.2 首页聚合接口 + 首页页面（搜索框/轮播/五类卡片/热门地区）
- [ ] T2.3 列表页（筛选 + 排序 + MysqlSearchEngine 全文检索 + 分页）
- [ ] T2.4 详情页（状态可见性校验、浏览量 Redis 计数、相关推荐）
- [ ] T2.5 收藏 + 订阅偏好 + 站内通知（含未读角标）
- [ ] T2.6 截止日历 + 截止提醒定时任务 + 纠错反馈

### 阶段 3：打通与自测
- [ ] T3.1 全链路自测（见 8.1 流程图）：后台录入→审核→发布→前台可见→收藏→订阅→提醒
- [ ] T3.2 反向验证：PENDING_AUDIT / AUDIT_REJECT / OFFLINE 信息在 C 端不可见
- [ ] T3.3 筛选与搜索正确性验证（类型+地区+时间组合、关键词命中标题与正文）
- [ ] T3.4 Docker Compose 一键启动全栈验证

---

## 13. 验收标准（Success Criteria）

| # | 标准 | 验证方式 |
|---|---|---|
| 1 | 后台录入并审核通过的招聘信息，立即在前台按正确分类和地区被检索到 | 全链路手动验证 T3.1 |
| 2 | 列表页筛选（类型+地区+时间）与关键词搜索结果准确 | 组合条件查询对比数据库记录 |
| 3 | 未审核 / 驳回 / 下架的信息在前台不可见（列表、搜索、详情均 404 或不出现） | T3.2 状态反向验证 |
| 4 | 表结构可直接支撑小程序端接入：C 端接口全部为无 UI 耦合的 REST + JWT，小程序仅复用 `/api/v1/portal/**` 与 `/auth/**` | 接口审计：无 Session/Cookie 依赖 |
| 5 | 审核流不可绕过：任何写库入口（人工/导入/爬虫结果转换）产出的信息初始状态均为 DRAFT/PENDING_AUDIT | 代码走查 + 接口测试 |
| 6 | 演示数据全部带 "示例：" 标注，无虚构真实招聘信息 | 数据检查 |
| 7 | 搜索引擎可通过配置在 MySQL FULLTEXT 与 Elasticsearch 间切换且 C 端接口不变 | 配置 `spring.search.engine` |

---

## 附录 A：环境变量与配置要点

```yaml
# application.yml 关键配置
server:
  port: 8080
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/recruit_platform?useUnicode=true&characterEncoding=utf8mb4&serverTimezone=Asia/Shanghai
  data:
    redis: { host: localhost, port: 6379 }
mybatis-plus:
  global-config:
    db-config: { logic-delete-field: deleted }
jwt:
  secret: ${JWT_SECRET:dev-only-secret-change-me}
  expire-hours: 2
search:
  engine: mysql        # mysql | es(预留)
crawler:
  enabled: false       # 本期恒为 false, 未实现采集
```

## 附录 B：演示数据规范

- 所有演示招聘信息标题必须以 `示例：` 开头（如 `示例：某某市2026年事业单位公开招聘工作人员公告`）。
- 单位名称使用 `示例：某某市人力资源和社会保障局`、`示例：某某科技有限公司` 等明显占位名称。
- 来源链接可指向 `https://example.com/demo-source` 等占位地址。
- 初始化数据量建议：每类信息 8~10 条（覆盖各状态）、2 个待审核爬虫结果、5 条轮播公告、3 个管理员（分别对应三种角色）。

## 附录 C：C 端 UI 风格指引（供 AI 生成页面时遵循）

- 主色：招聘平台蓝色系（如 `#2563EB`），辅助色按信息类型区分（事业编-蓝 / 国央企-红 / 公考-金 / 私企-绿 / 外企-紫），标签圆角胶囊样式。
- 首页搜索框居中大尺寸，带热门关键词下拉。
- 卡片信息密度适中：标题加粗、类型/地区/学历标签、截止日倒计时（<3 天红色高亮）。
- PC 优先（1200px 栅格），≥768px 基础响应式（栅格折叠）。
- 页脚固定声明："本平台信息转载自公开渠道，请以官方原文为准；如信息有误请通过纠错反馈告知。"
