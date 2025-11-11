'use client';

import { useState } from 'react';
import Link from 'next/link';
import ItineraryRequestForm from './ItineraryRequestForm';
import ItineraryRequestList from './ItineraryRequestList';

export default function DashboardPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleFormSuccess = () => {
    // 通过改变 key 来强制重新加载列表
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-3 text-gray-600">
        填写您的行程需求，我们将为您生成个性化旅行计划。
      </p>
      <div className="mt-8">
        <ItineraryRequestForm onSuccess={handleFormSuccess} />
      </div>
      <div key={refreshKey}>
        <ItineraryRequestList />
      </div>
      <div className="mt-6">
        <Link href="/" className="text-blue-600 hover:underline">
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}


