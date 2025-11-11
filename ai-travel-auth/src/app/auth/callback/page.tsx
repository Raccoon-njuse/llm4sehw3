import { Suspense } from 'react';

import { CallbackClient } from './CallbackClient';

export default function AuthCallbackPage() {
	return (
		<Suspense
			fallback={
				<main style={{ maxWidth: 420, margin: '48px auto', padding: 16 }}>
					<h1 style={{ fontSize: 18, marginBottom: 8 }}>正在登录，请稍候…</h1>
					<p style={{ color: '#666' }}>正在处理邮箱验证并建立会话。</p>
				</main>
			}
		>
			<CallbackClient />
		</Suspense>
	);
}




