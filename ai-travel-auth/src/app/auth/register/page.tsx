'use client';

import { useState } from 'react';
import { getSupabaseClient } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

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
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) {
        setMessage(error.message);
      } else {
        // 注册成功后跳转到登录页
        router.replace('/auth/login');
        return;
      }
    } catch (err: any) {
      setMessage(err?.message ?? '未知错误');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ maxWidth: 420, margin: '48px auto', padding: 16 }}>
      <h1 style={{ fontSize: 24, marginBottom: 16 }}>注册</h1>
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
          {loading ? '注册中…' : '注册'}
        </button>
      </form>
      {message && (
        <p style={{ marginTop: 12, color: '#444' }}>{message}</p>
      )}
    </main>
  );
}


