import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, getCurrentUser } from '@/lib/supabaseServer';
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

		// 插入数据库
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
			})
			.select()
			.single();

		if (error) {
			console.error('Supabase insert error:', error);
			return NextResponse.json<CreateItineraryRequestResponse>(
				{ data: null, error: `保存失败：${error.message}` },
				{ status: 500 }
			);
		}

		return NextResponse.json<CreateItineraryRequestResponse>(
			{ data: data as ItineraryRequest, error: null },
			{ status: 201 }
		);
	} catch (error: any) {
		console.error('POST /api/itinerary-requests error:', error);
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

		// 获取查询参数
		const searchParams = request.nextUrl.searchParams;
		const limit = parseInt(searchParams.get('limit') || '10', 10);

		// 查询数据库
		const supabase = await createServerSupabaseClient(request);
		const { data, error } = await supabase
			.from('itinerary_requests')
			.select('*')
			.eq('user_id', user.id)
			.order('created_at', { ascending: false })
			.limit(limit);

		if (error) {
			console.error('Supabase select error:', error);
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
		console.error('GET /api/itinerary-requests error:', error);
		return NextResponse.json<GetItineraryRequestsResponse>(
			{ data: [], error: error?.message || '服务器错误' },
			{ status: 500 }
		);
	}
}

