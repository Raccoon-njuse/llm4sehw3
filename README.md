# AI旅行规划师

## 已实现功能

本仓库包含：

- **用户认证系统**：基于 Next.js + Supabase 的邮箱注册/登录流程
- **行程需求表单**：登录后在 `/dashboard` 提供的行程需求表单，可收集旅行偏好（目的地，出发日期，返回日期，预算，同行人数，旅行偏好）
- **数据持久化**：行程需求自动保存到 Supabase 数据库，并在下方显示历史提交记录，可刷新
- **AI 行程生成**：提交需求后自动调用通义千问完成行程生成，支持生成中/已完成/失败状态展示与错误提示，详情页展示结构化行程内容
- **用户数据隔离**：基于 Supabase RLS（Row Level Security）实现用户数据安全隔离
- **Docker 镜像构建与发布**：完整的容器化部署方案

### 子项目

- `ai-travel-auth`：Next.js 应用（App Router）
  - **前端路由**：
    - `/`：首页
    - `/dashboard`：登录后访问的仪表板，包含行程需求表单和历史记录列表
    - `/dashboard/itinerary-requests/[id]`：行程详情页，展示 AI 生成的完整行程并支持轮询更新
    - `/auth/register`：注册页（邮箱+密码）
    - `/auth/login`：登录页（邮箱+密码）
  - **API 路由**：
    - `/api/runtime-env`：在客户端运行时提供 Supabase 公共配置
    - `/api/itinerary-requests`：
      - `POST`：创建新的行程需求（需要认证），后台异步触发行程生成
      - `GET`：获取当前用户的行程需求列表（需要认证）
    - `/api/itinerary-requests/[id]`：
      - `GET`：获取指定行程需求的详情，包含 AI 生成结果与状态

### 技术栈与版本

- **前端框架**：Next.js `16.0.1`（App Router）
- **UI 库**：React `19.2.0`
- **后端服务**：Supabase JS `^2.81.0`
- **数据库**：PostgreSQL（通过 Supabase）
- **类型系统**：TypeScript `^5`

### 环境变量

本地写在 `.env.local` 文件中，Docker 使用单独配置文件启动。

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
# AI 行程生成所需（通义千问 DashScope 兼容接口）
DASHSCOPE_API_KEY=your-dashscope-api-key
```

### 数据库设置

数据库已部署在远端 Supabase，包含以下表结构：

#### `itinerary_requests` 表

用于存储用户提交的旅行计划需求。

**字段说明**：
- `id`：UUID 主键，自动生成
- `user_id`：用户 ID（外键关联 `auth.users`，级联删除）
- `destination`：目的地（TEXT，必填）
- `departure_date`：出发日期（DATE，必填）
- `return_date`：返回日期（DATE，必填）
- `budget`：预算（NUMERIC(12, 2)，必填，必须大于 0）
- `travelers`：同行人数（INTEGER，必填，必须大于 0）
- `notes`：旅行偏好和补充说明（TEXT，可选）
- `itinerary_status`：AI 行程生成状态（TEXT，默认 `pending`；可为 `pending`、`generating`、`completed`、`failed`）
- `itinerary_content`：AI 生成的结构化行程内容（JSONB，可选）
- `itinerary_raw_content`：AI 返回的原始文本内容（TEXT，可选，用于调试/兜底）
- `itinerary_error_message`：生成失败时的错误信息（TEXT，可选）
- `itinerary_completed_at`：行程生成完成时间（TIMESTAMPTZ，可选）
- `created_at`：创建时间（TIMESTAMPTZ，自动设置）
- `updated_at`：更新时间（TIMESTAMPTZ，自动更新）

**索引**：
- `idx_itinerary_requests_user_id`：优化按用户过滤
- `idx_itinerary_requests_created_at`：优化按时间倒序查询
- `idx_itinerary_requests_status`：优化按状态查询/统计

**安全特性**：
- 已启用 Row Level Security (RLS)
- 用户只能查看、创建、更新、删除自己的数据


### 测试流程

#### 基础功能测试

1. **注册与登录**：
   - 访问 `/auth/register` 使用邮箱+密码注册
   - 自动跳转（或直接访问 `/auth/login`）使用邮箱+密码登录
   - 成功后跳转到 `/dashboard`

2. **提交行程需求**：
   - 表单初始默认出发日期为当天、返回日期为次日
   - 填写必填项（目的地、出发日期、返回日期、预算、同行人数）
   - 可选填写旅行偏好补充信息
   - 提交后显示成功提示，列表自动刷新显示新记录并标记为“生成中”

3. **查看历史记录**：
   - 刷新页面后，历史记录列表仍可正常加载
   - 列表显示最近 10 条记录，包含目的地、日期范围、预算、同行人数、创建时间

4. **数据隔离验证**：
   - 使用另一个账号登录
   - 验证看不到其他用户的行程需求记录
   - 确保 RLS 策略正常工作

#### AI 行程生成测试

1. 提交新行程需求后确认状态自动进入“生成中”
2. 刷新历史记录列表，确认看到全部记录及最新状态
3. 验证状态在“生成中”“已完成”“失败”等不同场景下的展示效果
4. 点击列表项跳转到详情页
5. 详情页正确渲染 AI 生成的行程内容（行程概览、每日安排、预算分解等）
6. 生成中状态下详情页轮询刷新，状态完成后停止轮询
7. 模拟 AI 失败或解析错误时展示错误提示并保留原始请求



### 目录结构

```
ai-travel-auth/
  ├─ src/
  │  ├─ app/
  │  │  ├─ auth/
  │  │  │  ├─ register/page.tsx          # 注册页面
  │  │  │  └─ login/page.tsx              # 登录页面
  │  │  ├─ api/
  │  │  │  ├─ runtime-env/route.ts             # 运行时环境变量 API
  │  │  │  ├─ itinerary-requests/route.ts      # 行程需求 API（POST/GET）
  │  │  │  └─ itinerary-requests/[id]/route.ts # 单条行程详情 API（GET）
  │  │  ├─ dashboard/
  │  │  │  ├─ page.tsx                        # 仪表板主页面
  │  │  │  ├─ ItineraryRequestForm.tsx        # 行程需求表单组件
  │  │  │  ├─ ItineraryRequestList.tsx        # 历史记录列表组件
  │  │  │  └─ itinerary-requests/
  │  │  │     ├─ [id]/page.tsx                # 行程详情页
  │  │  │     └─ [id]/ItineraryContent.tsx    # 行程内容展示组件
  │  │  ├─ layout.tsx                     # 根布局
  │  │  └─ page.tsx                       # 首页
  │  ├─ lib/
  │  │  ├─ supabaseClient.ts              # 客户端 Supabase 客户端
  │  │  ├─ supabaseServer.ts              # 服务器端 Supabase 工具
  │  │  └─ apiClient.ts                   # API 客户端辅助函数
  │  └─ types/
  │     └─ itinerary.ts                   # 行程相关 TypeScript 类型定义
  ├─ supabase/
  │  └─ migrations/
  │     └─ 001_create_itinerary_requests.sql  # 数据库迁移脚本
  ├─ Dockerfile
  └─ package.json
```

## 开发部署

### 本地开发

1. **安装依赖**：
```bash
cd ai-travel-auth
npm install
```

2. **配置环境变量**：
```bash
# 设置本地 .env.local（或直接在 shell 中导出变量）
echo "NEXT_PUBLIC_SUPABASE_URL=..." >> .env.local
echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=..." >> .env.local
```

3. **启动开发服务器**：
```bash
npm run dev
# 打开 http://localhost:3000
```

### 构建与启动（Node 方式）

```bash
cd ai-travel-auth
npm run dev
```

### Docker 构建与运行

已提供 `ai-travel-auth/Dockerfile`，使用 Next.js standalone 模式，镜像默认监听 `3000` 端口。

```bash
# 构建镜像
cd ai-travel-auth
docker build -t ai-travel-auth:latest .

# 运行容器
cd ai-travel-auth
docker run --env-file .env.local -p 3000:3000 ai-travel-auth:latest

```


### 阿里云仓库推送与拉取

```
docker login --username=aliyun1168990698 crpi-129w3d04a2nw2n5n.cn-hangzhou.personal.cr.aliyuncs.com
docker tag [ImageId] crpi-129w3d04a2nw2n5n.cn-hangzhou.personal.cr.aliyuncs.com/llm_raccoon/docker-ce:[镜像版本号]
docker push crpi-129w3d04a2nw2n5n.cn-hangzhou.personal.cr.aliyuncs.com/llm_raccoon/docker-ce:[镜像版本号]
```
当前版本1.0.0


```
docker pull crpi-129w3d04a2nw2n5n.cn-hangzhou.personal.cr.aliyuncs.com/llm_raccoon/docker-ce:latest
docker run --env-file .env.local -p 3000:3000 crpi-129w3d04a2nw2n5n.cn-hangzhou.personal.cr.aliyuncs.com/llm_raccoon/docker-ce:latest
```

