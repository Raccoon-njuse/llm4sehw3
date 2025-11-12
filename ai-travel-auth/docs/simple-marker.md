## 每日静态 Marker 地图（MVP 方案）

目标：在行程详情页 `src/app/dashboard/itinerary-requests/[id]/ItineraryContent.tsx` 中逐步上线“每日地图”能力。按照“先展示文本 > 再补经纬度 > 最后生成静态地图”三步推进，便于快速验证与迭代。[@静态地图 API](https://lbs.amap.com/api/webservice/guide/api/staticmaps) [@地理/逆地理编码 API](https://lbs.amap.com/api/webservice/guide/api/georegeo)

---

### 1. 项目基础配置（已经完成）
1. 在高德开放平台创建 Web 服务应用，获取 `key`。
2. 进入仓库根目录 `/Users/raccoon/Developer/se/llm2/ai-travel-auth`，在 `.env.local` 写入：

```bash
NEXT_PUBLIC_AMAP_KEY=替换为自己的Key
```

Next.js 会在构建时透传 `NEXT_PUBLIC_` 前缀变量，使其在客户端与服务端组件中均可访问。

---

### 2. 阶段一：行程详情页打印地点信息

目标：不引入任何外部 API，仅在 UI 中预留“地图”区域，并将当天所有 `activity` 和 `accommodation` 的地点文案集中展示，辅助验证数据结构。

实施步骤：
1. 打开 `src/app/dashboard/itinerary-requests/[id]/ItineraryContent.tsx`，定位每日循环渲染节点（`content.days.map` 部分）。
2. 在“住宿信息”块后面追加一个“待上线地图”区域，例如：

```tsx
{(day.activities.some((act) => act.location || act.address) ||
  day.accommodation?.location ||
  day.accommodation?.address) && (
  <div className="mt-4 pt-4 border-t border-dashed border-gray-200 text-sm text-gray-600">
    <h5 className="font-semibold text-gray-900 mb-2">地图占位（暂展示地点文案）</h5>
    <ul className="space-y-1">
      {day.activities.map((act, idx) =>
        act.location || act.address ? (
          <li key={idx}>
            活动：{act.title} — {act.location ?? '无地点'} {act.address && `(${act.address})`}
          </li>
        ) : null
      )}
      {day.accommodation && (day.accommodation.location || day.accommodation.address) && (
        <li>
          住宿：{day.accommodation.name} — {day.accommodation.location ?? '无地点'}{' '}
          {day.accommodation.address && `(${day.accommodation.address})`}
        </li>
      )}
    </ul>
  </div>
)}
```

3. 该块确保展示所有与地图相关的原始字段，便于后续比对解析结果。
4. 完成后，部署或本地访问 `/dashboard/itinerary-requests/[id]`，确认信息显示正确，作为后续经纬度解析的输入参考。

---

### 3. 阶段二：补充经纬度解析流程

当前行程生成逻辑产出的 `itinerary_content` 主要是结构化文本，尚未包含经纬度。需要在 AI 成果落库前或详情页渲染时补充一层“地理编码”流程，将地点名转换为经纬度：

1. 在后端（建议 `src/app/api/itinerary-requests/[id]/route.ts` 的数据整理阶段）或任务 Worker 中，对每日 `activity.location/address` 与 `accommodation.location/address` 调用地理编码 API。
2. 示例请求：

```bash
curl "https://restapi.amap.com/v3/geocode/geo?address=东京塔&output=json&key=替换为自己的Key"
```

返回的 `geocodes[0].location` 为 `"lng,lat"` 字符串，需拆分并转为数字。若地址存在歧义，可传 `city` 参数或根据 AI 文案的城市信息过滤候选项。
3. 将经纬度写入新的字段，建议更新 `itinerary_content` 的日程节点结构，例如：

```ts
type DayPlace = { name: string; address?: string; lng: number; lat: number };

type ItineraryDay = {
  dayIndex: number;
  title: string;
  schedule: string[];
  destination: DayPlace;
  hotel?: DayPlace;
};
```

为避免重复调用，推荐在生成阶段就把经纬度持久化；若短期内无法变更生成逻辑，可在详情页的 React 组件中执行一次并缓存到 Supabase。阶段一中的“文案列表”可用于校验解析前后的映射关系。

---

### 4. 阶段三：生成静态地图

在 `/Users/raccoon/Developer/se/llm2/ai-travel-auth/src/lib` 新增 `amapStatic.ts`（或复用已有工具文件），封装 URL 生成逻辑：

```ts
type MarkerPoint = { name: string; lng: number; lat: number };

export function buildStaticMapUrl(
  key: string,
  destination: MarkerPoint,
  hotel?: MarkerPoint
) {
  const markers = [
    `mid,0xF43135,D:${destination.lng},${destination.lat}`,
    hotel ? `mid,0x2B7BFF,H:${hotel.lng},${hotel.lat}` : null,
  ]
    .filter(Boolean)
    .join("|");

  const center = `${destination.lng},${destination.lat}`;
  const size = "600*320"; // 可根据 UI 调整
  const zoom = 12; // 城市级推荐 11-13，自行按体验微调

  return `https://restapi.amap.com/v3/staticmap?location=${center}&zoom=${zoom}&size=${size}&markers=${markers}&key=${key}`;
}
```

说明：
- `markers` 使用 `mid` 默认图标，通过颜色区分目的地（红色）与酒店（蓝色）；字母 D/H 可替换为更多语义。
- 如需改变字号或添加文本标签，可使用 `labels` 参数；如要展示路线可拼接 `paths` 参数，详见官方文档。[@静态地图 API](https://lbs.amap.com/api/webservice/guide/api/staticmaps)

---

在完成阶段一占位与阶段二经纬度补全后，可将“地图占位”区域替换为真正的静态图片渲染：

### 4. UI 集成：替换为静态地图

1. 打开 `src/app/dashboard/itinerary-requests/[id]/ItineraryContent.tsx`。该组件负责渲染每日行程，可在日程循环中插入地图图片。
2. 引入工具函数与 `next/image`：

```tsx
import Image from "next/image";
import { buildStaticMapUrl } from "@/lib/amapStatic";
```

3. 在渲染每日详情的 JSX 中追加（伪代码）：

```tsx
{itinerary.days.map((day) => (
  <section key={day.dayIndex}>
    <h3>{day.title}</h3>
    {/* 原有行程描述 */}
    {day.destination && (
      <Image
        src={buildStaticMapUrl(
          process.env.NEXT_PUBLIC_AMAP_KEY!,
          day.destination,
          day.hotel
        )}
        alt={`${day.destination.name} 静态地图`}
        width={600}
        height={320}
        unoptimized
        className="mt-4 rounded-md border"
      />
    )}
  </section>
))}
```

4. 若采集中包含 `hotel`，地图上会同时出现 D/H 两个标签；若缺失 `hotel` 则只有目的地。

---

### 5. 缓存与调用控制

- 高德静态地图接口有配额与 QPS 限制，可在 `ItineraryContent` 组件外部（如 `getStaticProps`/`getServerSideProps` 等服务端调用）生成 URL 并缓存到数据库字段，详情页仅负责展示。
- 若采用服务端渲染，可考虑构建一层中间 API，例如 `src/app/api/maps/static/route.ts`，由该接口代理调用高德并带缓存策略，再由前端 `<Image>` 引用内部地址，便于统计与配额控制。
- 需处理经纬度缺失、API 请求失败等异常，最好在详情页中回退到文本提示：“暂未获取到地图定位”。

---

### 6. 验证清单
- 阶段一：在详情页确认“地图占位”块列出了当天所有活动与住宿的地点/地址字段。
- 阶段二：提交新行程，确认数据库中的日程节点已写入 `lng/lat`，并与阶段一列表逐条对应。
- 阶段三：在 `/dashboard/itinerary-requests/[id]` 中验证静态 PNG 图片显示成功，D/H 标签位置正确。
- 异常：模拟缺少酒店或经纬度的情况，观察占位文本或降级提示是否符合预期。

完成以上步骤，即可在现有 Next.js + Supabase 架构中快速上线“每日静态 Marker 地图”功能，为用户提供最小可行地点可视化能力。后续若需要迁移到交互式地图，只需替换展示层为高德 JS SDK，并复用同一套经纬度数据。[@静态地图 API](https://lbs.amap.com/api/webservice/guide/api/staticmaps)[@地理/逆地理编码 API](https://lbs.amap.com/api/webservice/guide/api/georegeo)

