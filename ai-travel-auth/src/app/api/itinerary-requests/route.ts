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
		const body: CreateItineraryRequestRequest = await request.json();

		// 验证必填字段
		if (!body.destination || !body.departureDate || !body.returnDate) {
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: '缺少必填字段：目的地、出发日期、返回日期' },
				{ status: 400 }
			);
		}

		if (typeof body.budget !== 'number' || body.budget <= 0) {
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: '预算必须大于 0' },
				{ status: 400 }
			);
		}

		if (typeof body.travelers !== 'number' || body.travelers <= 0) {
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: '同行人数必须大于 0' },
				{ status: 400 }
			);
		}

		// 验证日期
		const departureDate = new Date(body.departureDate);
		const returnDate = new Date(body.returnDate);
		if (returnDate <= departureDate) {
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: '返回日期必须晚于出发日期' },
				{ status: 400 }
			);
		}

		// 插入数据库（设置初始状态为generating）
		const supabase = await createServerSupabaseClient(request);
		const { data, error } = await supabase
			.from('itinerary_requests')
			.insert({
				user_id: user.id,
				destination: body.destination.trim(),
				departure_date: body.departureDate,
				return_date: body.returnDate,
				budget: body.budget,
				travelers: body.travelers,
				notes: body.preferences?.trim() || null,
				itinerary_status: 'generating', // 立即设为生成中
			})
			.select()
			.single();

		if (error) {
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: `保存失败：${error.message}` },
				{ status: 500 }
			);
		}

		// 从 Supabase 客户端获取 access token（用于后台任务）
		// 优先从请求头获取，否则从 session 获取
		let accessToken: string | undefined;
		const authHeader = request.headers.get('authorization');
		if (authHeader?.startsWith('Bearer ')) {
			accessToken = authHeader.substring(7);
		} else {
			// 从 session 中获取 access token
			const { data: { session } } = await supabase.auth.getSession();
			accessToken = session?.access_token;
		}

		// 异步调用AI生成行程（不等待完成）
		generateItineraryAsync(data.id, body, accessToken).catch(() => {
			// 错误已在generateItineraryAsync中处理
		});

		// 立即返回（不等待AI完成）
		return NextResponse.json<CreateItineraryRequestResponse>(
			{ data: data as ItineraryRequest, error: null },
			{ status: 201 }
		);
	} catch (error: any) {
		return NextResponse.json<CreateItineraryRequestResponse>(
			{ data: null, error: error?.message || '服务器错误' },
			{ status: 500 }
		);
	}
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
				'id, user_id, destination, departure_date, return_date, budget, travelers, notes, created_at, updated_at, itinerary_status, itinerary_error_message, itinerary_completed_at'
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

