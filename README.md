# AI旅行规划师

## 已实现功能

本仓库包含：

- **用户认证系统**：基于 Next.js + Supabase 的邮箱注册/登录流程
- **行程需求表单**：登录后在 `/dashboard` 提供的行程需求表单，可收集旅行偏好（目的地，出发日期，返回日期，预算，同行人数，旅行偏好）
- **数据持久化**：行程需求自动保存到 Supabase 数据库，并在下方显示历史提交记录，可刷新
- **用户数据隔离**：基于 Supabase RLS（Row Level Security）实现用户数据安全隔离
- **Docker 镜像构建与发布**：完整的容器化部署方案

### 子项目

- `ai-travel-auth`：Next.js 应用（App Router）
  - **前端路由**：
    - `/`：首页
    - `/dashboard`：登录后访问的仪表板，包含行程需求表单和历史记录列表
    - `/auth/register`：注册页（邮箱+密码）
    - `/auth/login`：登录页（邮箱+密码）
  - **API 路由**：
    - `/api/runtime-env`：在客户端运行时提供 Supabase 公共配置
    - `/api/itinerary-requests`：
      - `POST`：创建新的行程需求（需要认证）
      - `GET`：获取当前用户的行程需求列表（需要认证，默认返回最近 10 条）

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
- `created_at`：创建时间（TIMESTAMPTZ，自动设置）
- `updated_at`：更新时间（TIMESTAMPTZ，自动更新）

**安全特性**：
- 已启用 Row Level Security (RLS)
- 用户只能查看、创建、更新、删除自己的数据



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


### 阿里云仓库直接拉取

当前版本1.0.0

```
docker pull crpi-129w3d04a2nw2n5n.cn-hangzhou.personal.cr.aliyuncs.com/llm_raccoon/docker-ce:latest
docker run --env-file .env.local -p 3000:3000 crpi-129w3d04a2nw2n5n.cn-hangzhou.personal.cr.aliyuncs.com/llm_raccoon/docker-ce:latest
```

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
   - 提交后显示成功提示，列表自动刷新显示新记录

3. **查看历史记录**：
   - 刷新页面后，历史记录列表仍可正常加载
   - 列表显示最近 10 条记录，包含目的地、日期范围、预算、同行人数、创建时间

4. **数据隔离验证**：
   - 使用另一个账号登录
   - 验证看不到其他用户的行程需求记录
   - 确保 RLS 策略正常工作

#### 网络请求验证

- 打开浏览器开发者工具 Network 面板
- 提交表单时观察 `/api/itinerary-requests` POST 请求返回 200 状态码
- 页面加载时观察 `/api/itinerary-requests` GET 请求正常返回数据

### 目录结构

```
ai-travel-auth/
  ├─ src/
  │  ├─ app/
  │  │  ├─ auth/
  │  │  │  ├─ register/page.tsx          # 注册页面
  │  │  │  └─ login/page.tsx              # 登录页面
  │  │  ├─ api/
  │  │  │  ├─ runtime-env/route.ts        # 运行时环境变量 API
  │  │  │  └─ itinerary-requests/route.ts # 行程需求 API（POST/GET）
  │  │  ├─ dashboard/
  │  │  │  ├─ page.tsx                    # 仪表板主页面
  │  │  │  ├─ ItineraryRequestForm.tsx    # 行程需求表单组件
  │  │  │  └─ ItineraryRequestList.tsx    # 历史记录列表组件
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

### 核心功能说明

#### 数据模型

`itinerary_requests` 表包含以下字段：
- `id`：UUID 主键
- `user_id`：用户 ID（外键关联 `auth.users`）
- `destination`：目的地（必填）
- `start_date`：出发日期（必填）
- `end_date`：返回日期（必填）
- `budget`：预算（必填）
- `travelers`：同行人数（必填）
- `notes`：旅行偏好补充信息（可选）
- `created_at`：创建时间
- `updated_at`：更新时间

#### 安全特性

- **Row Level Security (RLS)**：数据库层面的行级安全策略
- **用户认证**：所有 API 请求都需要有效的认证 token
- **数据隔离**：用户只能访问和修改自己的数据



