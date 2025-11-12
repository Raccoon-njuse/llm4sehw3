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

// 构建提示词
function buildPrompt(requestData: CreateItineraryRequestRequest): string {
	const { destination, departureDate, returnDate, budget, travelers, preferences } =
		requestData;

	return `你是一位专业的旅行规划师。请根据以下用户需求，生成详细的旅行行程：

目的地：${destination}
出发日期：${departureDate}
返回日期：${returnDate}
预算：${budget}元
同行人数：${travelers}人
旅行偏好：${preferences || '无特殊偏好'}

请生成包含以下内容的详细行程：
1. 每天的详细安排（交通、景点、餐厅、住宿等）
2. 每个活动的具体时间、地点、费用
3. 总预算分析和建议

请严格按照以下JSON格式返回，不要添加任何其他文字说明：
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

重要要求：
1. 必须返回有效的JSON格式，不要包含markdown代码块标记
2. 所有费用数字使用整数，单位为元（CNY）
3. 时间格式必须为 "HH:mm"（24小时制）
4. 日期格式必须为 "YYYY-MM-DD"
5. 活动类型必须从指定类型中选择
6. 确保总费用不超过预算
7. 每天的活动要合理安排时间，避免时间冲突`;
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
		const prompt = buildPrompt(requestData);

		const completion = await openai.chat.completions.create({
			model: 'qwen-flash',
			messages: [
				{
					role: 'system',
					content: '你是一位专业的旅行规划师，擅长根据用户需求生成详细、实用的旅行行程。请严格按照JSON格式返回结果。',
				},
				{
					role: 'user',
					content: prompt,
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

