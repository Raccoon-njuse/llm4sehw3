// AI 行程生成函数
// 调用 LLM API 生成行程内容

import OpenAI from 'openai';
import type { CreateItineraryRequestRequest, ItineraryContent } from '@/types/itinerary';
import { createServiceRoleSupabaseClient, createSupabaseClientWithToken } from '@/lib/supabaseServer';

// 初始化 OpenAI 客户端（使用通义千问）
function getOpenAIClient() {
	const apiKey = process.env.DASHSCOPE_API_KEY;
	// const apiKey = "sk-c41c3503c4544936a3d0ff4c542377ca";
	if (!apiKey) {
		throw new Error('DASHSCOPE_API_KEY environment variable is not set');
	}

	return new OpenAI({
		apiKey,
		baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
	});
}

const SYSTEM_PROMPT = `你是一位专业的旅行规划师，擅长根据用户的自然语言描述或结构化需求生成详细、实用的旅行行程。无论输入方式如何，都请严格遵守以下要求：

1. 产出必须是合法 JSON，且不要使用 Markdown 代码块包裹。
2. JSON 结构模板如下（不要遗漏关键字段，可选字段在缺失信息时可以省略）：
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
          "costUnit": "货币单位（可选，如CNY）",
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
3. 费用数值使用整数，货币默认 CNY（如有特别说明可覆盖）。
4. 时间格式统一为 24 小时制 "HH:mm"，日期为 "YYYY-MM-DD"。
5. 活动排布要合理，避免时间冲突。
6. 若用户未提供全部信息，你可以在合理范围内补全，并在行程中给出假设说明。`;

function buildUserMessage(requestData: CreateItineraryRequestRequest): string {
	if (requestData.inputMode === 'voice') {
		return requestData.voicePrompt;
	}

	const { destination, departureDate, returnDate, budget, travelers, preferences } =
		requestData;

	return `请根据以下结构化需求生成行程：
目的地：${destination}
出发日期：${departureDate}
返回日期：${returnDate}
预算：${budget}元
同行人数：${travelers}人
旅行偏好或补充：${preferences || '无'}

如果发现信息不足，可以结合常识做出合理假设。`;
}

// 解析AI返回的JSON内容
function parseAIResponse(content: string): ItineraryContent {
	try {
		// 尝试提取JSON（可能包含markdown代码块）
		let jsonStr = content.trim();

		// 如果包含markdown代码块，提取JSON部分
		const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
		if (jsonMatch) {
			jsonStr = jsonMatch[1].trim();
		}

		// 解析JSON
		const parsed = JSON.parse(jsonStr) as ItineraryContent;

		// 验证必需字段
		if (!parsed.summary || !parsed.days || !Array.isArray(parsed.days)) {
			throw new Error('Invalid JSON structure: missing required fields');
		}

		// 添加生成时间
		parsed.generatedAt = new Date().toISOString();

		return parsed;
	} catch (error) {
		throw new Error(`Failed to parse AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
	}
}

// 异步生成行程
export async function generateItineraryAsync(
	requestId: string,
	requestData: CreateItineraryRequestRequest,
	accessToken?: string
): Promise<void> {
	// 获取 Supabase 客户端：优先使用 service role，否则使用 access token
	const getSupabaseClient = () => {
		const serviceRoleClient = createServiceRoleSupabaseClient();
		if (serviceRoleClient) {
			return serviceRoleClient;
		}
		if (accessToken) {
			return createSupabaseClientWithToken(accessToken);
		}
		throw new Error('无法创建 Supabase 客户端：缺少 service role key 或 access token');
	};
	
	try {
		// 更新状态为生成中
		const supabase = getSupabaseClient();
		const { error: updateError } = await supabase
			.from('itinerary_requests')
			.update({ itinerary_status: 'generating' })
			.eq('id', requestId);

		if (updateError) {
			throw new Error(`更新状态失败: ${updateError.message}`);
		}

		// 调用LLM API
		const openai = getOpenAIClient();
		const userMessage = buildUserMessage(requestData);

		const completion = await openai.chat.completions.create({
			model: 'qwen-flash',
			messages: [
				{
					role: 'system',
					content: SYSTEM_PROMPT,
				},
				{
					role: 'user',
					content: userMessage,
				},
			],
		});

		const rawContent = completion.choices[0]?.message?.content;
		if (!rawContent) {
			throw new Error('AI returned empty response');
		}

		// 解析返回内容
		const itineraryContent = parseAIResponse(rawContent);

		// 更新数据库
		const updateData = {
			itinerary_status: 'completed',
			itinerary_content: itineraryContent,
			itinerary_raw_content: rawContent,
			itinerary_completed_at: new Date().toISOString(),
		};

		const { error: finalUpdateError } = await supabase
			.from('itinerary_requests')
			.update(updateData)
			.eq('id', requestId);

		if (finalUpdateError) {
			throw new Error(`更新完成状态失败: ${finalUpdateError.message}`);
		}
	} catch (error) {
		// 更新为失败状态
		try {
			const supabase = getSupabaseClient();
			await supabase
				.from('itinerary_requests')
				.update({
					itinerary_status: 'failed',
					itinerary_error_message:
						error instanceof Error ? error.message : '生成行程时发生未知错误',
				})
				.eq('id', requestId);
		} catch (failError) {
			// 静默处理失败状态更新错误
		}
	}
}

