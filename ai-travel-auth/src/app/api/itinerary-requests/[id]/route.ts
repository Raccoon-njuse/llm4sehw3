// GET: 获取指定行程需求的详细信息（包含AI生成的内容）

import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, getCurrentUser } from '@/lib/supabaseServer';
import type {
	GetItineraryRequestResponse,
	ItineraryRequest,
} from '@/types/itinerary';

export async function GET(
	request: NextRequest,
	{ params }: { params: Promise<{ id: string }> }
) {
	try {
		// 检查用户认证
		const user = await getCurrentUser(request);
		if (!user) {
			return NextResponse.json<GetItineraryRequestResponse>(
				{ data: null, error: '未登录，请先登录' },
				{ status: 401 }
			);
		}

		// 获取路径参数
		const { id } = await params;
		if (!id) {
			return NextResponse.json<GetItineraryRequestResponse>(
				{ data: null, error: '缺少行程需求ID' },
				{ status: 400 }
			);
		}

		// 查询数据库
		const supabase = await createServerSupabaseClient(request);
		const { data, error } = await supabase
			.from('itinerary_requests')
			.select('*')
			.eq('id', id)
			.eq('user_id', user.id) // 确保只能访问自己的记录
			.single();

		if (error) {
			if (error.code === 'PGRST116') {
				// 记录不存在
				return NextResponse.json<GetItineraryRequestResponse>(
					{ data: null, error: '未找到该行程需求' },
					{ status: 404 }
				);
			}
			return NextResponse.json<GetItineraryRequestResponse>(
				{ data: null, error: `查询失败：${error.message}` },
				{ status: 500 }
			);
		}

		return NextResponse.json<GetItineraryRequestResponse>(
			{ data: data as ItineraryRequest, error: null },
			{ status: 200 }
		);
	} catch (error: any) {
		return NextResponse.json<GetItineraryRequestResponse>(
			{ data: null, error: error?.message || '服务器错误' },
			{ status: 500 }
		);
	}
}

