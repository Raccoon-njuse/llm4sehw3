# AI行程生成功能开发指导文档

## 一、功能概述

在现有行程需求收集功能基础上，新增AI行程生成功能。用户提交行程需求后，系统自动调用AI生成详细行程计划，点击列表项可进入详情页查看生成的行程内容。

### 核心功能点
1. **历史记录列表优化**：显示全部历史记录（不再限制10条）
2. **自动生成行程**：提交需求后自动调用AI生成行程
3. **实时状态显示**：在列表中显示生成状态（生成中/已完成/失败）
4. **行程内容展示**：点击列表项进入新页面，显示生成的行程内容（交通、住宿、景点、餐厅等）

---

## 二、数据库设计

### 2.1 在 `itinerary_requests` 表中新增字段

在现有的 `itinerary_requests` 表中新增字段用于存储AI生成的内容，避免创建新表和表关联。

**新增字段**：
```sql
-- 在现有表基础上新增以下字段
ALTER TABLE public.itinerary_requests
ADD COLUMN IF NOT EXISTS itinerary_status TEXT DEFAULT 'pending', -- pending, generating, completed, failed
ADD COLUMN IF NOT EXISTS itinerary_content JSONB, -- 存储生成的行程内容（结构化数据）
ADD COLUMN IF NOT EXISTS itinerary_raw_content TEXT, -- 存储AI返回的原始文本内容（备用）
ADD COLUMN IF NOT EXISTS itinerary_error_message TEXT, -- 如果生成失败，存储错误信息
ADD COLUMN IF NOT EXISTS itinerary_completed_at TIMESTAMPTZ; -- 生成完成时间
```

**字段说明**：
- `itinerary_status`：生成状态
  - `pending`：待生成（初始状态，还未开始生成）
  - `generating`：生成中（AI正在处理）
  - `completed`：已完成（成功生成）
  - `failed`：生成失败
- `itinerary_content`：JSONB格式存储结构化行程数据
- `itinerary_raw_content`：存储AI返回的原始文本（便于调试和展示）
- `itinerary_error_message`：失败时的错误信息
- `itinerary_completed_at`：生成完成时间

**索引**（可选，用于优化查询）：
```sql
CREATE INDEX IF NOT EXISTS idx_itinerary_requests_status ON public.itinerary_requests(itinerary_status);
```

**注意**：
- 由于是在现有表上新增字段，RLS策略会自动继承，无需额外配置
- 所有字段都允许为NULL，因为旧数据可能没有这些字段

### 2.2 行程内容结构（JSONB格式）

`content` 字段建议的JSON结构：

**完整JSON结构定义**：
```json
{
  "summary": "行程总览（1-2句话，简要描述整个行程的亮点）",
  "days": [
    {
      "day": 1,
      "date": "2024-01-01",
      "title": "第一天：抵达东京",
      "weather": "晴，5-12°C（可选）",
      "activities": [
        {
          "time": "09:00",
          "duration": "1小时（可选）",
          "type": "transport",
          "title": "机场到酒店",
          "description": "乘坐成田快线前往酒店，约1小时车程",
          "location": "成田机场 → 东京站",
          "address": "东京站（可选，具体地址）",
          "cost": 3000,
          "costUnit": "JPY",
          "costNote": "每人费用（可选）",
          "notes": "建议提前购买JR Pass（可选，注意事项）",
          "icon": "🚇（可选，用于UI显示）"
        },
        {
          "time": "12:00",
          "duration": "1.5小时",
          "type": "restaurant",
          "title": "午餐：一兰拉面",
          "description": "品尝正宗日式拉面，推荐招牌拉面",
          "location": "东京站附近",
          "address": "东京都千代田区丸の内1-9-1（可选）",
          "cost": 1500,
          "costUnit": "JPY",
          "costNote": "人均消费",
          "notes": "可能需要排队，建议提前到达",
          "icon": "🍜"
        },
        {
          "time": "14:00",
          "duration": "2小时",
          "type": "attraction",
          "title": "浅草寺",
          "description": "参观东京最古老的寺庙，体验传统日本文化",
          "location": "浅草",
          "address": "东京都台东区浅草2-3-1",
          "cost": 0,
          "costUnit": "JPY",
          "costNote": "免费参观",
          "notes": "建议参观时间1-2小时，可购买御守作为纪念品",
          "icon": "⛩️"
        }
      ],
      "accommodation": {
        "name": "东京站酒店",
        "location": "东京站",
        "address": "东京都千代田区丸の内1-9-1",
        "cost": 15000,
        "costUnit": "JPY",
        "costNote": "每晚价格",
        "rating": 4.5,
        "notes": "交通便利，距离JR东京站步行5分钟"
      },
      "totalCost": 19500,
      "costUnit": "JPY"
    }
  ],
  "totalBudget": 100000,
  "estimatedCost": 85000,
  "costUnit": "JPY",
  "costBreakdown": {
    "transport": 15000,
    "accommodation": 45000,
    "food": 20000,
    "attractions": 5000
  },
  "tips": [
    "建议提前购买JR Pass，可节省交通费用",
    "部分餐厅需要预约，建议提前电话或在线预订",
    "携带现金，部分小店不支持信用卡"
  ],
  "currency": "JPY",
  "generatedAt": "2024-01-01T10:00:00Z"
}
```

**字段说明**：

1. **顶层字段**：
   - `summary`（必需）：行程总览，1-2句话
   - `days`（必需）：每天的行程数组
   - `totalBudget`（必需）：用户设定的总预算
   - `estimatedCost`（必需）：预估总费用
   - `costUnit`（可选）：货币单位，如 "JPY"、"CNY"、"USD"
   - `costBreakdown`（可选）：费用分类明细
   - `tips`（可选）：温馨提示数组
   - `currency`（可选）：货币代码，同 `costUnit`
   - `generatedAt`（可选）：生成时间

2. **Day对象字段**：
   - `day`（必需）：第几天，从1开始
   - `date`（必需）：日期，格式 "YYYY-MM-DD"
   - `title`（必需）：当天标题
   - `weather`（可选）：天气信息
   - `activities`（必需）：活动数组
   - `accommodation`（可选）：住宿信息
   - `totalCost`（必需）：当天总费用
   - `costUnit`（可选）：货币单位

3. **Activity对象字段**：
   - `time`（必需）：时间，格式 "HH:mm"
   - `duration`（可选）：持续时间，如 "1小时"、"30分钟"
   - `type`（必需）：活动类型，可选值：
     - `transport`：交通
     - `attraction`：景点
     - `restaurant`：餐厅
     - `accommodation`：住宿
     - `shopping`：购物
     - `entertainment`：娱乐
     - `other`：其他
   - `title`（必需）：活动标题
   - `description`（必需）：活动描述
   - `location`（必需）：地点名称
   - `address`（可选）：详细地址
   - `cost`（必需）：费用，数字，0表示免费
   - `costUnit`（可选）：货币单位
   - `costNote`（可选）：费用说明，如 "每人"、"每间"
   - `notes`（可选）：注意事项或建议
   - `icon`（可选）：图标emoji，用于UI显示

4. **Accommodation对象字段**：
   - `name`（必需）：酒店/住宿名称
   - `location`（必需）：位置
   - `address`（可选）：详细地址
   - `cost`（必需）：每晚价格
   - `costUnit`（可选）：货币单位
   - `costNote`（可选）：费用说明
   - `rating`（可选）：评分，0-5
   - `notes`（可选）：备注信息

**简化版JSON结构**（如果大模型返回困难，可使用此简化版）：
```json
{
  "summary": "行程总览",
  "days": [
    {
      "day": 1,
      "date": "2024-01-01",
      "title": "第一天：抵达东京",
      "activities": [
        {
          "time": "09:00",
          "type": "transport",
          "title": "机场到酒店",
          "description": "乘坐成田快线前往酒店",
          "location": "成田机场 → 东京站",
          "cost": 3000
        }
      ],
      "accommodation": {
        "name": "东京站酒店",
        "location": "东京站",
        "cost": 15000
      },
      "totalCost": 19500
    }
  ],
  "totalBudget": 100000,
  "estimatedCost": 85000,
  "tips": ["建议提前购买JR Pass"]
}
```

---

## 三、API设计

### 3.1 修改现有API

#### POST `/api/itinerary-requests`
**修改点**：提交需求后自动调用AI生成行程

**当前实现**：
- 接收用户提交的需求信息
- 写入数据库并返回

**修改后流程**：
1. **第一步**：接收用户提交的需求信息，写入数据库（原有逻辑）
   - 插入 `itinerary_requests` 表的基本字段
   - `itinerary_status` 初始为 `pending`
   - 返回插入的记录（包含 `id`）

2. **第二步**：异步调用AI生成行程（在同一个请求中）
   - 将 `itinerary_status` 更新为 `generating`
   - 调用LLM API生成行程
   - 解析AI返回内容
   - 更新数据库字段：
     - `itinerary_status` 设为 `completed` 或 `failed`
     - `itinerary_content` 存储结构化JSON数据
     - `itinerary_raw_content` 存储原始文本
     - `itinerary_error_message` 存储错误信息（如果失败）
     - `itinerary_completed_at` 记录完成时间

3. **返回**：返回完整的记录（包含AI生成状态和内容）

**处理流程**：
```typescript
// 伪代码示例
async function POST(request) {
  // 1. 验证用户身份
  const user = await getCurrentUser(request);
  
  // 2. 解析请求体
  const body = await request.json();
  
  // 3. 验证数据
  
  // 4. 插入基本需求信息
  const { data: requestData } = await supabase
    .from('itinerary_requests')
    .insert({
      user_id: user.id,
      destination: body.destination,
      departure_date: body.departureDate,
      return_date: body.returnDate,
      budget: body.budget,
      travelers: body.travelers,
      notes: body.preferences,
      itinerary_status: 'generating' // 立即设为生成中
    })
    .select()
    .single();
  
  // 5. 调用AI生成行程（异步，但不等待完成）
  generateItineraryAsync(requestData.id, body).catch(err => {
    // 错误处理：更新状态为failed
    console.error('AI generation failed:', err);
  });
  
  // 6. 立即返回（不等待AI完成）
  return NextResponse.json({
    data: requestData,
    error: null
  });
}

// 异步生成函数
async function generateItineraryAsync(requestId, requestData) {
  try {
    // 调用LLM API
    const aiResponse = await callLLMAPI(requestData);
    
    // 解析返回内容
    const content = parseAIResponse(aiResponse);
    
    // 更新数据库
    await supabase
      .from('itinerary_requests')
      .update({
        itinerary_status: 'completed',
        itinerary_content: content,
        itinerary_raw_content: aiResponse.rawText,
        itinerary_completed_at: new Date().toISOString()
      })
      .eq('id', requestId);
  } catch (error) {
    // 更新为失败状态
    await supabase
      .from('itinerary_requests')
      .update({
        itinerary_status: 'failed',
        itinerary_error_message: error.message
      })
      .eq('id', requestId);
  }
}
```

**响应格式**：
```typescript
{
  data: ItineraryRequest, // 包含新增的itinerary_*字段
  error: string | null
}
```

**注意**：
- AI生成是异步的，API立即返回，前端需要轮询或实时更新来获取生成结果
- 或者使用Server-Sent Events (SSE) 或 WebSocket 推送更新（可选）

#### GET `/api/itinerary-requests`
**修改点**：移除 `limit` 参数限制，返回全部记录（包含AI生成状态）

**当前实现**：
- 支持 `?limit=10` 查询参数
- 默认返回10条

**修改后**：
- 移除 `limit` 参数或设为可选
- 不传 `limit` 时返回全部记录
- 返回的数据包含 `itinerary_status` 字段（用于显示状态）
- **不返回** `itinerary_content` 等详细内容（减少数据传输，详情页单独获取）

**响应格式**：
```typescript
{
  data: ItineraryRequest[], // 包含itinerary_status，但不包含itinerary_content等大字段
  error: string | null
}
```

#### GET `/api/itinerary-requests/[id]`
**功能**：获取指定行程需求的详细信息（包含AI生成的内容）

**请求**：
- 路径参数：`id`（行程需求ID）
- 需要认证

**处理流程**：
1. 验证用户身份
2. 验证 `id` 对应的行程需求属于当前用户
3. 查询数据库，返回完整记录（包含所有字段）

**响应格式**：
```typescript
{
  data: ItineraryRequest | null, // 包含所有字段，包括itinerary_content等
  error: string | null
}
```

**状态说明**：
- 如果 `data` 为 `null`，表示记录不存在或无权访问
- 如果 `itinerary_status` 为 `generating`，前端应显示"生成中"状态
- 如果 `itinerary_status` 为 `failed`，显示错误信息

---

## 四、前端设计

### 4.1 修改历史记录列表

**文件**：`src/app/dashboard/ItineraryRequestList.tsx`

**修改点**：
1. **移除limit限制**：
   ```typescript
   // 修改前
   const response = await authenticatedFetch('/api/itinerary-requests?limit=10');
   
   // 修改后
   const response = await authenticatedFetch('/api/itinerary-requests');
   ```

2. **显示生成状态**：
   - 在卡片上显示生成状态标签（生成中/已完成/失败）
   - 根据 `itinerary_status` 字段显示不同状态

3. **添加点击跳转**：
   - 将整个卡片设为可点击，或添加"查看详情"按钮
   - 点击后跳转到 `/dashboard/itinerary-requests/[id]`
   - 使用 Next.js 的 `useRouter` 或 `Link` 组件

4. **实时更新状态**：
   - 如果状态为 `generating`，定期轮询更新状态（在列表页）
   - 或者使用SSE/WebSocket实时推送（可选）

**UI建议**：
```tsx
import { useRouter } from 'next/navigation';

function ItineraryRequestList() {
  const router = useRouter();
  
  return (
    <div className="space-y-4">
      {requests.map((request) => (
        <div
          key={request.id}
          className="p-4 bg-white border border-gray-200 rounded-md hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => router.push(`/dashboard/itinerary-requests/${request.id}`)}
        >
          {/* 现有需求信息 */}
          <div className="flex items-center justify-between">
            {/* 需求信息 */}
            <div className="flex-1">
              <h3 className="font-semibold">{request.destination}</h3>
              <p className="text-sm text-gray-600">
                {request.departure_date} - {request.return_date}
              </p>
              <p className="text-sm text-gray-500">
                预算：¥{request.budget.toLocaleString()} | 人数：{request.travelers}人
              </p>
            </div>
            
            {/* 生成状态标签 */}
            <div className="ml-4">
              {request.itinerary_status === 'generating' && (
                <span className="text-xs px-2 py-1 bg-yellow-100 text-yellow-800 rounded flex items-center gap-1">
                  <span className="animate-spin">⏳</span>
                  生成中...
                </span>
              )}
              {request.itinerary_status === 'completed' && (
                <span className="text-xs px-2 py-1 bg-green-100 text-green-800 rounded">
                  ✓ 已生成
                </span>
              )}
              {request.itinerary_status === 'failed' && (
                <span className="text-xs px-2 py-1 bg-red-100 text-red-800 rounded">
                  ✗ 生成失败
                </span>
              )}
              {(!request.itinerary_status || request.itinerary_status === 'pending') && (
                <span className="text-xs px-2 py-1 bg-gray-100 text-gray-800 rounded">
                  待生成
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
```

### 4.2 创建行程详情页

**文件**：`src/app/dashboard/itinerary-requests/[id]/page.tsx`

**功能**：
1. 显示行程需求信息（从 `itinerary_requests` 表获取）
2. 显示生成状态和操作按钮
3. 如果已生成，展示行程内容
4. 如果生成中，显示加载状态并轮询更新

**页面结构**：
```
┌─────────────────────────────────────┐
│  返回列表                            │
├─────────────────────────────────────┤
│  行程需求信息                        │
│  - 目的地、日期、预算等               │
├─────────────────────────────────────┤
│  生成状态：生成中...                  │
│  或                                  │
│  生成的行程内容（按天展示）           │
│  或                                  │
│  生成失败：错误信息                   │
└─────────────────────────────────────┘
```

**状态处理**：
- **生成中**：显示加载动画和"正在生成中..."提示，定期轮询更新
- **已完成**：展示行程内容
- **失败**：显示错误信息

**实现示例**：
```tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { authenticatedFetch } from '@/lib/apiClient';
import type { ItineraryRequest } from '@/types/itinerary';
import { ItineraryContent } from './ItineraryContent';

export default function ItineraryRequestDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  
  const [request, setRequest] = useState<ItineraryRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // 获取详情
  const fetchDetail = async () => {
    try {
      const response = await authenticatedFetch(`/api/itinerary-requests/${id}`);
      if (response.error) {
        setError(response.error);
      } else {
        setRequest(response.data);
      }
    } catch (err) {
      setError('获取详情失败');
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    fetchDetail();
  }, [id]);
  
  // 如果状态为生成中，定期轮询
  useEffect(() => {
    if (request?.itinerary_status === 'generating') {
      const interval = setInterval(() => {
        fetchDetail();
      }, 3000); // 每3秒轮询一次
      
      return () => clearInterval(interval);
    }
  }, [request?.itinerary_status]);
  
  if (loading) {
    return <div>加载中...</div>;
  }
  
  if (error || !request) {
    return <div>错误：{error || '未找到记录'}</div>;
  }
  
  return (
    <div className="container mx-auto p-6">
      {/* 返回按钮 */}
      <button
        onClick={() => router.back()}
        className="mb-4 text-blue-600 hover:text-blue-800"
      >
        ← 返回列表
      </button>
      
      {/* 需求信息 */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h1 className="text-2xl font-bold mb-4">{request.destination}</h1>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">出发日期：</span>
            <span>{request.departure_date}</span>
          </div>
          <div>
            <span className="text-gray-600">返回日期：</span>
            <span>{request.return_date}</span>
          </div>
          <div>
            <span className="text-gray-600">预算：</span>
            <span>¥{request.budget.toLocaleString()}</span>
          </div>
          <div>
            <span className="text-gray-600">同行人数：</span>
            <span>{request.travelers}人</span>
          </div>
          {request.notes && (
            <div className="col-span-2">
              <span className="text-gray-600">旅行偏好：</span>
              <span>{request.notes}</span>
            </div>
          )}
        </div>
      </div>
      
      {/* 生成状态和内容 */}
      {request.itinerary_status === 'generating' && (
        <div className="bg-white rounded-lg shadow p-6 text-center">
          <div className="animate-spin text-4xl mb-4">⏳</div>
          <p className="text-gray-600">正在生成行程中，请稍候...</p>
        </div>
      )}
      
      {request.itinerary_status === 'completed' && request.itinerary_content && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4">生成的行程</h2>
          <ItineraryContent content={request.itinerary_content} />
        </div>
      )}
      
      {request.itinerary_status === 'failed' && (
        <div className="bg-red-50 rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-2 text-red-800">生成失败</h2>
          <p className="text-red-600">
            {request.itinerary_error_message || '生成行程时发生错误'}
          </p>
        </div>
      )}
    </div>
  );
}
```

### 4.3 行程内容展示组件

**文件**：`src/app/dashboard/itinerary-requests/[id]/ItineraryContent.tsx`

**功能**：解析并展示JSON格式的行程内容

**展示方式**：
- 按天（days）展示
- 每天显示：日期、标题、活动列表、住宿信息
- 每个活动显示：时间、类型图标、标题、描述、地点、费用
- 底部显示总预算和预估费用

**UI建议**：
- 使用卡片式布局
- 不同类型活动使用不同颜色/图标区分（交通、景点、餐厅、住宿）
- 支持折叠/展开每天的内容

**组件示例**：
```tsx
import type { ItineraryContent } from '@/types/itinerary';

export function ItineraryContent({ content }: { content: ItineraryContent }) {
  return (
    <div className="space-y-4">
      {/* 总览 */}
      {content.summary && (
        <div className="p-3 bg-blue-50 rounded-md">
          <p className="text-sm text-gray-700">{content.summary}</p>
        </div>
      )}
      
      {/* 每天的行程 */}
      {content.days.map((day) => (
        <div key={day.day} className="border rounded-md p-4">
          <h4 className="font-semibold mb-2">{day.title}</h4>
          {/* 活动列表 */}
          <div className="space-y-2">
            {day.activities.map((activity, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <span className="text-sm font-mono text-gray-500">{activity.time}</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-1 bg-gray-100 rounded">
                      {activity.type}
                    </span>
                    <span className="font-medium">{activity.title}</span>
                  </div>
                  <p className="text-sm text-gray-600">{activity.description}</p>
                  <p className="text-xs text-gray-500">{activity.location}</p>
                  {activity.cost > 0 && (
                    <p className="text-xs text-gray-500">¥{activity.cost}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
          
          {/* 住宿信息 */}
          {day.accommodation && (
            <div className="mt-3 pt-3 border-t">
              <p className="text-sm">
                <span className="font-medium">住宿：</span>
                {day.accommodation.name} - {day.accommodation.location}
                <span className="text-gray-500 ml-2">¥{day.accommodation.cost}</span>
              </p>
            </div>
          )}
        </div>
      ))}
      
      {/* 预算信息 */}
      <div className="p-3 bg-gray-50 rounded-md">
        <p className="text-sm">
          预算：¥{content.totalBudget.toLocaleString()} | 
          预估费用：¥{content.estimatedCost.toLocaleString()}
        </p>
      </div>
      
      {/* 提示 */}
      {content.tips && content.tips.length > 0 && (
        <div className="p-3 bg-yellow-50 rounded-md">
          <p className="text-sm font-medium mb-1">温馨提示：</p>
          <ul className="text-sm text-gray-700 list-disc list-inside">
            {content.tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
```

### 4.4 类型定义更新

**文件**：`src/types/itinerary.ts`

**修改 `ItineraryRequest` 接口**：
```typescript
// 行程生成状态
export type ItineraryStatus = 'pending' | 'generating' | 'completed' | 'failed';

// 活动类型
export type ActivityType = 'transport' | 'attraction' | 'restaurant' | 'accommodation' | 'other';

// 活动项
export interface Activity {
  time: string;
  type: ActivityType;
  title: string;
  description: string;
  location: string;
  cost: number;
}

// 一天的行程
export interface DayItinerary {
  day: number;
  date: string;
  title: string;
  activities: Activity[];
  accommodation?: {
    name: string;
    location: string;
    cost: number;
  };
  totalCost: number;
}

// 行程内容结构（存储在itinerary_content字段中）
export interface ItineraryContent {
  summary: string;
  days: DayItinerary[];
  totalBudget: number;
  estimatedCost: number;
  tips?: string[];
}

// 数据库中的行程需求记录（扩展后）
export interface ItineraryRequest {
  id: string;
  user_id: string;
  destination: string;
  departure_date: string; // ISO date string
  return_date: string; // ISO date string
  budget: number;
  travelers: number;
  notes: string | null;
  created_at: string; // ISO timestamp string
  updated_at: string; // ISO timestamp string
  
  // 新增字段：AI生成相关
  itinerary_status: ItineraryStatus | null;
  itinerary_content: ItineraryContent | null;
  itinerary_raw_content: string | null;
  itinerary_error_message: string | null;
  itinerary_completed_at: string | null; // ISO timestamp string
}
```

**注意**：
- 新增字段都允许为 `null`，因为旧数据可能没有这些字段
- 前端使用时需要判断字段是否存在

---

## 五、开发步骤

### 步骤1：数据库迁移
1. 创建迁移文件：`supabase/migrations/002_add_itinerary_fields.sql`
   - 在 `itinerary_requests` 表中新增5个字段
   - 创建索引（可选）
2. 执行迁移（在Supabase控制台或使用CLI）

### 步骤2：后端API开发
1. **修改 `POST /api/itinerary-requests`**：
   - 插入数据时设置 `itinerary_status` 为 `generating`
   - 异步调用AI生成函数
   - 立即返回（不等待AI完成）
   
2. **实现AI生成函数**：
   - 创建 `lib/ai/generateItinerary.ts` 或类似文件
   - 调用LLM API（OpenAI、Claude、或其他）
   - 解析返回内容
   - 更新数据库字段
   
3. **修改 `GET /api/itinerary-requests`**：
   - 移除limit限制（或设为可选）
   - 返回包含 `itinerary_status` 字段（用于列表显示状态）
   - **不返回** `itinerary_content` 等大字段（减少数据传输）

### 步骤3：后端API开发（续）
4. **创建 `GET /api/itinerary-requests/[id]` API**：
   - 创建动态路由文件：`src/app/api/itinerary-requests/[id]/route.ts`
   - 验证用户身份和权限
   - 查询并返回指定ID的完整记录（包含所有字段）

### 步骤4：前端开发
1. **更新类型定义**（`src/types/itinerary.ts`）：
   - 扩展 `ItineraryRequest` 接口，添加 `itinerary_*` 字段
   - 添加 `ItineraryContent`、`DayItinerary`、`Activity` 等类型
   
2. **修改 `ItineraryRequestList.tsx`**：
   - 移除limit参数
   - 显示生成状态标签
   - 添加点击跳转功能（跳转到详情页）
   - 添加轮询逻辑（如果状态为 `generating`，在列表页轮询更新状态）
   
3. **创建详情页**：
   - 创建路由：`src/app/dashboard/itinerary-requests/[id]/page.tsx`
   - 获取并显示行程需求信息
   - 根据生成状态显示不同内容（生成中/已完成/失败）
   - 如果状态为 `generating`，实现轮询更新
   
4. **创建行程内容展示组件**：
   - 创建 `src/app/dashboard/itinerary-requests/[id]/ItineraryContent.tsx`
   - 解析并展示JSON格式的行程内容

### 步骤5：测试
1. 测试提交需求后自动开始生成
2. 测试历史记录列表显示全部记录
3. 测试生成状态显示（生成中/已完成/失败）
4. 测试点击列表项跳转到详情页
5. 测试详情页显示行程内容
6. 测试轮询更新状态（生成中时）
7. 测试错误处理（AI调用失败的情况）

---

## 六、技术选型建议

### LLM API选择
- **OpenAI GPT-4**：质量高，但成本较高
- **Claude (Anthropic)**：质量好，支持长文本
- **国内API**：通义千问、文心一言等（如果考虑成本）

### 提示词设计建议

**基础提示词**：
```
你是一位专业的旅行规划师。请根据以下用户需求，生成详细的旅行行程：

目的地：{destination}
出发日期：{departureDate}
返回日期：{returnDate}
预算：{budget}元
同行人数：{travelers}人
旅行偏好：{preferences}

请生成包含以下内容的详细行程：
1. 每天的详细安排（交通、景点、餐厅、住宿）
2. 每个活动的具体时间、地点、费用
3. 总预算分析和建议

请严格按照以下JSON格式返回，不要添加任何其他文字说明：
{
  "summary": "行程总览（1-2句话）",
  "days": [
    {
      "day": 1,
      "date": "YYYY-MM-DD",
      "title": "第一天：...",
      "activities": [
        {
          "time": "HH:mm",
          "type": "transport|attraction|restaurant|accommodation|shopping|entertainment|other",
          "title": "活动标题",
          "description": "活动描述",
          "location": "地点名称",
          "cost": 数字
        }
      ],
      "accommodation": {
        "name": "酒店名称",
        "location": "位置",
        "cost": 数字
      },
      "totalCost": 数字
    }
  ],
  "totalBudget": 数字,
  "estimatedCost": 数字,
  "tips": ["提示1", "提示2"]
}
```

**增强版提示词**（如果模型支持，可要求返回更详细的结构）：
```
你是一位专业的旅行规划师。请根据以下用户需求，生成详细的旅行行程：

目的地：{destination}
出发日期：{departureDate}
返回日期：{returnDate}
预算：{budget}元
同行人数：{travelers}人
旅行偏好：{preferences}

请生成包含以下内容的详细行程：
1. 每天的详细安排（交通、景点、餐厅、住宿、购物、娱乐等）
2. 每个活动的具体时间、持续时间、地点、详细地址、费用、注意事项
3. 住宿信息（名称、位置、地址、价格、评分）
4. 总预算分析和费用分类明细
5. 实用的旅行建议和注意事项

请严格按照以下JSON格式返回，确保所有必需字段都存在，可选字段尽量提供：
{
  "summary": "行程总览（1-2句话，简要描述整个行程的亮点）",
  "days": [
    {
      "day": 1,
      "date": "YYYY-MM-DD",
      "title": "第一天：...",
      "weather": "天气信息（可选）",
      "activities": [
        {
          "time": "HH:mm",
          "duration": "持续时间（可选）",
          "type": "transport|attraction|restaurant|accommodation|shopping|entertainment|other",
          "title": "活动标题",
          "description": "活动描述",
          "location": "地点名称",
          "address": "详细地址（可选）",
          "cost": 数字,
          "costUnit": "货币单位（可选，如JPY、CNY）",
          "costNote": "费用说明（可选，如每人、每间）",
          "notes": "注意事项或建议（可选）",
          "icon": "图标emoji（可选）"
        }
      ],
      "accommodation": {
        "name": "酒店名称",
        "location": "位置",
        "address": "详细地址（可选）",
        "cost": 数字,
        "costUnit": "货币单位（可选）",
        "costNote": "费用说明（可选）",
        "rating": 评分0-5（可选）,
        "notes": "备注（可选）"
      },
      "totalCost": 数字,
      "costUnit": "货币单位（可选）"
    }
  ],
  "totalBudget": 数字,
  "estimatedCost": 数字,
  "costUnit": "货币单位（可选）",
  "costBreakdown": {
    "transport": 数字,
    "accommodation": 数字,
    "food": 数字,
    "attractions": 数字
  },
  "tips": ["提示1", "提示2"],
  "currency": "货币代码（可选）"
}

重要要求：
1. 必须返回有效的JSON格式，不要包含markdown代码块标记
2. 所有费用数字使用整数，单位为元（或根据目的地使用当地货币）
3. 时间格式必须为 "HH:mm"（24小时制）
4. 日期格式必须为 "YYYY-MM-DD"
5. 活动类型必须从指定类型中选择
6. 确保总费用不超过预算
7. 每天的活动要合理安排时间，避免时间冲突
```

# 大模型API调用


调用示例：

注意要允许docker build阶段不注入环境变量（使用runtime-env）
在docker run阶段使用--env-file指定文件注入


```
import OpenAI from "openai";

const openai = new OpenAI(
    {
        apiKey: process.env.DASHSCOPE_API_KEY,
        baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1"
    }
);

async function main() {
    const completion = await openai.chat.completions.create({
        model: "qwen-flash",
        messages: [
            { role: "system", content: "You are a helpful assistant." },
            { role: "user", content: "你是谁？" }
        ],
    });
    console.log(JSON.stringify(completion))
}

main();
```

示例返回
```
{"choices":[{"message":{"role":"assistant","content":"你好！我是通义千问（Qwen），是阿里巴巴集团旗下的通义实验室自主研发的超大规模语言模型。我能够回答问题、创作文字，比如写故事、写公文、写邮件、写剧本、逻辑推理、编程等等，还能表达观点，玩游戏等。如果你有任何问题或需要帮助，欢迎随时告诉我！"},"finish_reason":"stop","index":0,"logprobs":null}],"object":"chat.completion","usage":{"prompt_tokens":22,"completion_tokens":71,"total_tokens":93,"prompt_tokens_details":{"cached_tokens":0}},"created":1762886622,"system_fingerprint":null,"model":"qwen-flash","id":"chatcmpl-571bc08e-0ea6-4fe4-ac45-7dac2dd50dff"}
```