// 服务器端 Supabase 客户端工具函数
// 用于在 Next.js App Router 的 Route Handlers 中获取认证用户

import { createClient } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';

export async function createServerSupabaseClient(request?: NextRequest) {
	const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

	if (!supabaseUrl || !supabaseAnonKey) {
		throw new Error('Missing Supabase environment variables');
	}

	// 从请求头中获取 Authorization token
	let accessToken: string | undefined;
	if (request) {
		const authHeader = request.headers.get('authorization');
		if (authHeader?.startsWith('Bearer ')) {
			accessToken = authHeader.substring(7);
		}
	}

	const supabase = createClient(supabaseUrl, supabaseAnonKey, {
		global: {
			headers: accessToken
				? {
						Authorization: `Bearer ${accessToken}`,
					}
				: {},
		},
	});

	return supabase;
}

// 获取当前认证用户
export async function getCurrentUser(request?: NextRequest) {
	try {
		const supabase = await createServerSupabaseClient(request);
		const {
			data: { user },
			error,
		} = await supabase.auth.getUser();

		if (error || !user) {
			return null;
		}

		return user;
	} catch (error) {
		console.error('Error getting current user:', error);
		return null;
	}
}

// 创建使用 Service Role 的 Supabase 客户端（用于后台任务，绕过 RLS）
// 注意：仅在服务器端使用，不要暴露给客户端
export function createServiceRoleSupabaseClient() {
	const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

	if (!supabaseUrl || !serviceRoleKey) {
		return null; // 返回 null 而不是抛出错误，允许降级使用 access token
	}

	// 使用 service role key 创建客户端，这会绕过 RLS
	const supabase = createClient(supabaseUrl, serviceRoleKey, {
		auth: {
			autoRefreshToken: false,
			persistSession: false,
		},
	});

	return supabase;
}

// 使用 access token 创建 Supabase 客户端（用于后台任务，需要用户权限）
export function createSupabaseClientWithToken(accessToken: string) {
	const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

	if (!supabaseUrl || !supabaseAnonKey) {
		throw new Error('Missing Supabase environment variables');
	}

	const supabase = createClient(supabaseUrl, supabaseAnonKey, {
		global: {
			headers: {
				Authorization: `Bearer ${accessToken}`,
			},
		},
		auth: {
			autoRefreshToken: false,
			persistSession: false,
		},
	});

	return supabase;
}

