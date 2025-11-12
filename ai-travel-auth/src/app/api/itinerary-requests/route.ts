import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, getCurrentUser } from '@/lib/supabaseServer';
import { generateItineraryAsync } from '@/lib/ai/generateItinerary';
import type {
	CreateItineraryRequestRequest,
	CreateItineraryRequestResponse,
	GetItineraryRequestsResponse,
	ItineraryRequest,
} from '@/types/itinerary';

// POST: 创建新的行程需求
export async function POST(request: NextRequest) {
	try {
		// 检查用户认证
		const user = await getCurrentUser(request);
		if (!user) {
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: '未登录，请先登录' },
				{ status: 401 }
			);
		}

		// 解析请求体
		const body = (await request.json()) as CreateItineraryRequestRequest;
		const inputMode = body.inputMode ?? 'form';

		const supabase = await createServerSupabaseClient(request);
		let insertedRequest: ItineraryRequest | null = null;

		if (inputMode === 'voice') {
			const voicePrompt = (body as Extract<CreateItineraryRequestRequest, { inputMode: 'voice' }>).voicePrompt?.trim();
			if (!voicePrompt) {
				return NextResponse.json<CreateItineraryRequestResponse>(
					{ data: null, error: '语音内容为空，请重试' },
					{ status: 400 }
				);
			}

			const { data, error } = await supabase
				.from('itinerary_requests')
				.insert({
					user_id: user.id,
					destination: null,
					departure_date: null,
					return_date: null,
					budget: null,
					travelers: null,
					notes: null,
					input_mode: 'voice',
					raw_prompt: voicePrompt,
					itinerary_status: 'generating',
				})
				.select()
				.single();

			if (error) {
				return NextResponse.json<CreateItineraryRequestResponse>(
					{ data: null, error: `保存失败：${error.message}` },
					{ status: 500 }
				);
			}

			insertedRequest = data as ItineraryRequest;

			// 异步调用AI生成行程
			const accessToken = await resolveAccessToken(request, supabase);
			generateItineraryAsync(
				insertedRequest.id,
				{ inputMode: 'voice', voicePrompt },
				accessToken
			).catch(() => {});
		} else {
			const formBody = body as Extract<CreateItineraryRequestRequest, { inputMode?: 'form' }>;

			// 验证必填字段
			if (!formBody.destination || !formBody.departureDate || !formBody.returnDate) {
				return NextResponse.json<CreateItineraryRequestResponse>(
					{ data: null, error: '缺少必填字段：目的地、出发日期、返回日期' },
					{ status: 400 }
				);
			}

			if (typeof formBody.budget !== 'number' || formBody.budget <= 0) {
				return NextResponse.json<CreateItineraryRequestResponse>(
					{ data: null, error: '预算必须大于 0' },
					{ status: 400 }
				);
			}

			if (typeof formBody.travelers !== 'number' || formBody.travelers <= 0) {
				return NextResponse.json<CreateItineraryRequestResponse>(
					{ data: null, error: '同行人数必须大于 0' },
					{ status: 400 }
				);
			}

			// 验证日期
			const departureDate = new Date(formBody.departureDate);
			const returnDate = new Date(formBody.returnDate);
			if (returnDate <= departureDate) {
				return NextResponse.json<CreateItineraryRequestResponse>(
					{ data: null, error: '返回日期必须晚于出发日期' },
					{ status: 400 }
				);
			}

			const { data, error } = await supabase
				.from('itinerary_requests')
				.insert({
					user_id: user.id,
					destination: formBody.destination.trim(),
					departure_date: formBody.departureDate,
					return_date: formBody.returnDate,
					budget: formBody.budget,
					travelers: formBody.travelers,
					notes: formBody.preferences?.trim() || null,
					input_mode: 'form',
					raw_prompt: null,
					itinerary_status: 'generating',
				})
				.select()
				.single();

			if (error) {
				return NextResponse.json<CreateItineraryRequestResponse>(
					{ data: null, error: `保存失败：${error.message}` },
					{ status: 500 }
				);
			}

			insertedRequest = data as ItineraryRequest;

			const accessToken = await resolveAccessToken(request, supabase);
			generateItineraryAsync(insertedRequest.id, formBody, accessToken).catch(() => {});
		}

		if (!insertedRequest) {
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: '保存失败：未知错误' },
				{ status: 500 }
			);
		}

		return NextResponse.json<CreateItineraryRequestResponse>(
			{ data: insertedRequest, error: null },
			{ status: 201 }
		);
	} catch (error: any) {
		return NextResponse.json<CreateItineraryRequestResponse>(
			{ data: null, error: error?.message || '服务器错误' },
			{ status: 500 }
		);
	}
}

async function resolveAccessToken(request: NextRequest, supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>) {
	let accessToken: string | undefined;
	const authHeader = request.headers.get('authorization');
	if (authHeader?.startsWith('Bearer ')) {
		accessToken = authHeader.substring(7);
	} else {
		const {
			data: { session },
		} = await supabase.auth.getSession();
		accessToken = session?.access_token;
	}
	return accessToken;
}

// GET: 获取当前用户的行程需求列表
export async function GET(request: NextRequest) {
	try {
		// 检查用户认证
		const user = await getCurrentUser(request);
		if (!user) {
			return NextResponse.json<GetItineraryRequestsResponse>(
				{ data: [], error: '未登录，请先登录' },
				{ status: 401 }
			);
		}

		// 查询数据库（移除limit限制，不返回大字段）
		const supabase = await createServerSupabaseClient(request);
		let query = supabase
			.from('itinerary_requests')
			.select(
				'id, user_id, destination, departure_date, return_date, budget, travelers, notes, input_mode, raw_prompt, created_at, updated_at, itinerary_status, itinerary_error_message, itinerary_completed_at'
			)
			.eq('user_id', user.id)
			.order('created_at', { ascending: false });

		// 如果传了limit参数，则应用（向后兼容）
		const searchParams = request.nextUrl.searchParams;
		const limitParam = searchParams.get('limit');
		if (limitParam) {
			const limit = parseInt(limitParam, 10);
			if (!isNaN(limit) && limit > 0) {
				query = query.limit(limit);
			}
		}

		const { data, error } = await query;

		if (error) {
			return NextResponse.json<GetItineraryRequestsResponse>(
				{ data: [], error: `查询失败：${error.message}` },
				{ status: 500 }
			);
		}

		return NextResponse.json<GetItineraryRequestsResponse>(
			{ data: (data || []) as ItineraryRequest[], error: null },
			{ status: 200 }
		);
	} catch (error: any) {
		return NextResponse.json<GetItineraryRequestsResponse>(
			{ data: [], error: error?.message || '服务器错误' },
			{ status: 500 }
		);
	}
}

