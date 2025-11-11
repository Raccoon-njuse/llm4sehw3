'use client';

import { useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabaseClient';

export function CallbackClient() {
	const router = useRouter();
	const searchParams = useSearchParams();

	// Support both hash fragment tokens (#access_token=...) and PKCE code (?code=...)
	const hashParams = useMemo(() => {
		if (typeof window === 'undefined') return null;
		if (!window.location.hash) return null;
		const hash = window.location.hash.startsWith('#')
			? window.location.hash.slice(1)
			: window.location.hash;
		const params = new URLSearchParams(hash);
		const access_token = params.get('access_token') ?? undefined;
		const refresh_token = params.get('refresh_token') ?? undefined;
		const token_type = params.get('token_type') ?? undefined;
		const type = params.get('type') ?? undefined;
		return { access_token, refresh_token, token_type, type };
	}, []);

	useEffect(() => {
		let cancelled = false;
		async function handleAuth() {
			try {
				const supabase = await getSupabaseClient();
				// Case 1: PKCE flow (?code=...)
				const code = searchParams.get('code');
				if (code) {
					const { error } = await supabase.auth.exchangeCodeForSession(code);
					if (error) throw error;
					if (!cancelled) router.replace('/');
					return;
				}

				// Case 2: Hash tokens (#access_token=...&refresh_token=...)
				if (hashParams?.access_token && hashParams?.refresh_token) {
					const { error } = await supabase.auth.setSession({
						access_token: hashParams.access_token,
						refresh_token: hashParams.refresh_token,
					});
					if (error) throw error;
					if (!cancelled) router.replace('/');
					return;
				}

				// Fallback: nothing to exchange; go home
				if (!cancelled) router.replace('/');
			} catch {
				if (!cancelled) router.replace('/');
			}
		}
		handleAuth();
		return () => {
			cancelled = true;
		};
	}, [hashParams, router, searchParams]);

	return (
		<main style={{ maxWidth: 420, margin: '48px auto', padding: 16 }}>
			<h1 style={{ fontSize: 18, marginBottom: 8 }}>正在登录，请稍候…</h1>
			<p style={{ color: '#666' }}>正在处理邮箱验证并建立会话。</p>
		</main>
	);
}


