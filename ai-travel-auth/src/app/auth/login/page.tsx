'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getSupabaseClient } from '@/lib/supabaseClient';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Dev-only: print which Supabase project we are using to avoid env mismatch
  if (process.env.NODE_ENV !== 'production') {
    // Next.js will inline NEXT_PUBLIC_ envs on the client
    // Avoid printing full anon key; only show first 8 chars for quick sanity check
    // eslint-disable-next-line no-console
    console.info(
      '[Auth Debug] SUPABASE_URL:',
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      ' ANON_KEY_PREFIX:',
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').slice(0, 8)
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!email || !password) {
      setMessage('请填写邮箱和密码');
      return;
    }
    try {
      setLoading(true);
      const supabase = await getSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      if (data?.session) {
        router.replace('/dashboard');
        return;
      }
      setMessage('登录成功，但会话尚未建立，请稍后重试。');
    } catch (err: any) {
      setMessage(err?.message ?? '未知错误');
    } finally {
      setLoading(false);
    }
  };

  const onResetPassword = async () => {
    setMessage(null);
    if (!email) {
      setMessage('请输入邮箱以接收重置密码邮件');
      return;
    }
    try {
      setLoading(true);
      const supabase = await getSupabaseClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) {
        setMessage(error.message);
        return;
      }
      setMessage('已发送重置密码邮件，请检查邮箱收件箱或垃圾箱。');
    } catch (err: any) {
      setMessage(err?.message ?? '未知错误');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ maxWidth: 420, margin: '48px auto', padding: 16 }}>
      <h1 style={{ fontSize: 24, marginBottom: 16 }}>登录</h1>
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12 }}>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>邮箱</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            style={{ padding: 8, border: '1px solid #ddd', borderRadius: 6 }}
          />
        </label>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="不少于 6 位"
            required
            minLength={6}
            style={{ padding: 8, border: '1px solid #ddd', borderRadius: 6 }}
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: '10px 12px',
            borderRadius: 6,
            border: '1px solid #000',
            background: loading ? '#eee' : '#000',
            color: loading ? '#000' : '#fff',
          }}
        >
          {loading ? '登录中…' : '登录'}
        </button>
      </form>
      <p style={{ marginTop: 12 }}>
        还没有账号？{' '}
        <Link href="/auth/register" style={{ color: '#2563eb' }}>
          去注册
        </Link>
      </p>
      {message && (
        <p style={{ marginTop: 12, color: '#444' }}>{message}</p>
      )}
    </main>
  );
}


