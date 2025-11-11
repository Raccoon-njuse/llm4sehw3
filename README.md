# AI旅行规划师

## 已实现：注册登录 + 行程需求表单

本仓库包含：

- 基于 Next.js + Supabase 的邮箱注册/登录流程（MVP）
- 登录后在 `/dashboard` 提供的行程需求表单，可收集旅行偏好并展示 JSON 预览
- Docker 镜像构建与发布说明

### 子项目

- `ai-travel-auth`：Next.js 应用（App Router）
  - 路由：
    - `/`：首页
    - `/dashboard`：登录后访问的示例页，包含行程需求表单
    - `/auth/register`：注册页（邮箱+密码）
    - `/auth/login`：登录页（邮箱+密码）
    - `/auth/callback`：登录/注册回调页（暂时废弃，忽略邮件验证）
  - API：`/api/runtime-env` 在客户端运行时提供 Supabase 公共配置

### 技术栈与版本

- Next.js `16.0.1`（App Router）
- React `19.2.0`
- Supabase JS `^2.81.0`
- TypeScript `^5`

### 环境变量

本地写在.env.local文件中，docker使用单独配置文件启动

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```



### 本地开发

```bash
cd ai-travel-auth
npm install

# 设置本地 .env.local（或直接在 shell 中导出变量）
echo "NEXT_PUBLIC_SUPABASE_URL=..." >> .env.local
echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=..." >> .env.local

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

1. 访问 `/auth/register` 使用邮箱+密码注册；
2. 自动跳转（或直接访问 `/auth/login`）使用邮箱+密码登录；
3. 成功后跳转到 `/dashboard`；
   - 表单初始默认出发日期为当天、返回日期为次日；
   - 填写必填项（目的地、出发日期、返回日期、预算、同行人数）并提交；
   - 页面下方展示 JSON 格式的提交数据预览；

### 目录结构（简化）

```
ai-travel-auth/
  ├─ src/
  │  ├─ app/
  │  │  ├─ auth/
  │  │  │  ├─ register/page.tsx
  │  │  │  ├─ login/page.tsx
  │  │  │  └─ callback/
  │  │  │     ├─ page.tsx
  │  │  │     └─ CallbackClient.tsx
  │  │  ├─ api/runtime-env/route.ts
  │  │  ├─ dashboard/page.tsx
  │  │  ├─ layout.tsx
  │  │  └─ page.tsx
  │  └─ lib/supabaseClient.ts
  ├─ Dockerfile
  └─ package.json
```



