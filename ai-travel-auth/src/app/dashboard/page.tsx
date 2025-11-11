'use client';

import Link from 'next/link';

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-3 text-gray-600">
        Welcome! This is your dashboard. You can customize this page later.
      </p>
      <div className="mt-6">
        <Link href="/" className="text-blue-600 hover:underline">
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}


