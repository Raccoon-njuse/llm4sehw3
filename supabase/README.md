# Supabase 数据库迁移脚本

## 使用方法

### 方式一：通过 Supabase Dashboard

1. 登录 [Supabase Dashboard](https://app.supabase.com)
2. 选择你的项目
3. 进入 **SQL Editor**
4. 复制迁移文件的内容（如 `migrations/001_create_itinerary_requests.sql` 或 `migrations/002_add_itinerary_fields.sql`）
5. 粘贴到 SQL Editor 并执行

### 方式二：通过 Supabase CLI

如果你使用 Supabase CLI 管理本地开发环境：

```bash
# 确保已安装 Supabase CLI
npm install -g supabase

# 在项目根目录初始化 Supabase（如果还没有）
supabase init

# 应用迁移
supabase db push
```

### 方式三：直接执行 SQL

如果你有数据库直接访问权限，可以直接执行 SQL 文件：

```bash
psql -h your-db-host -U postgres -d postgres -f supabase/migrations/001_create_itinerary_requests.sql
psql -h your-db-host -U postgres -d postgres -f supabase/migrations/002_add_itinerary_fields.sql
```

## 迁移脚本说明

### 001_create_itinerary_requests.sql

创建 `itinerary_requests` 表，包含以下功能：

- **表结构**：
  - `id`: UUID 主键
  - `user_id`: 关联到 `auth.users.id`
  - `destination`: 目的地（必填）
  - `departure_date`: 出发日期（必填）
  - `return_date`: 返回日期（必填）
  - `budget`: 预算（必填，大于 0）
  - `travelers`: 同行人数（必填，大于 0）
  - `notes`: 旅行偏好（可选）
  - `created_at`: 创建时间
  - `updated_at`: 更新时间（自动更新）

- **索引**：
  - `user_id` 索引：优化按用户查询
  - `created_at` 索引：优化按时间排序查询

- **RLS (Row Level Security)**：
  - 用户只能查看、创建、更新、删除自己的行程需求
  - 所有操作都通过 `auth.uid() = user_id` 进行验证

- **触发器**：
  - 自动更新 `updated_at` 字段

### 002_add_itinerary_fields.sql

为 `itinerary_requests` 表添加 AI 行程生成相关字段：

- **新增字段**：
  - `itinerary_status`: 行程生成状态（TEXT，默认 'pending'）
    - `pending`: 待生成（初始状态）
    - `generating`: 生成中（AI正在处理）
    - `completed`: 已完成（成功生成）
    - `failed`: 生成失败
  - `itinerary_content`: AI生成的行程内容（JSONB格式，结构化数据）
  - `itinerary_raw_content`: AI返回的原始文本内容（TEXT，备用）
  - `itinerary_error_message`: 如果生成失败，存储错误信息（TEXT）
  - `itinerary_completed_at`: 生成完成时间（TIMESTAMPTZ）

- **索引**：
  - `itinerary_status` 索引：优化按状态查询

- **注意**：
  - 所有新增字段都允许为 NULL，因为旧数据可能没有这些字段
  - RLS 策略会自动继承，无需额外配置

## 验证迁移

执行迁移后，可以通过以下 SQL 验证：

```sql
-- 检查表是否存在
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name = 'itinerary_requests';

-- 检查 RLS 是否启用
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename = 'itinerary_requests';

-- 检查 Policies
SELECT schemaname, tablename, policyname, cmd, qual 
FROM pg_policies 
WHERE tablename = 'itinerary_requests';

-- 检查新增字段（002迁移后）
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'itinerary_requests'
AND column_name LIKE 'itinerary_%';

-- 检查索引
SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename = 'itinerary_requests';
```

## 回滚（如果需要）

如果需要删除表（谨慎操作）：

```sql
-- 删除表（会级联删除所有相关数据）
DROP TABLE IF EXISTS public.itinerary_requests CASCADE;
```

