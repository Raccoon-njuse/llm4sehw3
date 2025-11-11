'use client';

import Link from 'next/link';
import ItineraryRequestForm from './ItineraryRequestForm';

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-3 text-gray-600">
        填写您的行程需求，我们将为您生成个性化旅行计划。
      </p>
      <div className="mt-8">
        <ItineraryRequestForm />
      </div>
      <div className="mt-6">
        <Link href="/" className="text-blue-600 hover:underline">
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}


