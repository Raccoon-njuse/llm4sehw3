// API 客户端辅助函数
// 用于在客户端调用 API 时自动包含认证信息

import { getSupabaseClient } from './supabaseClient';

/**
 * 获取当前用户的访问令牌
 */
export async function getAccessToken(): Promise<string | null> {
	try {
		const supabase = await getSupabaseClient();
		const {
			data: { session },
		} = await supabase.auth.getSession();
		return session?.access_token || null;
	} catch (error) {
		console.error('Error getting access token:', error);
		return null;
	}
}

/**
 * 创建带认证的 fetch 请求
 */
export async function authenticatedFetch(
	url: string,
	options: RequestInit = {}
): Promise<Response> {
	const token = await getAccessToken();

	const headers = new Headers(options.headers);
	headers.set('Content-Type', 'application/json');

	if (token) {
		headers.set('Authorization', `Bearer ${token}`);
	}

	return fetch(url, {
		...options,
		headers,
		credentials: 'include', // 确保 cookies 也被发送
	});
}

