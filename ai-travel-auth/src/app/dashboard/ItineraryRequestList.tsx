'use client';

import { useState, useEffect } from 'react';
import type { ItineraryRequest, GetItineraryRequestsResponse } from '@/types/itinerary';
import { authenticatedFetch } from '@/lib/apiClient';

export default function ItineraryRequestList() {
  const [requests, setRequests] = useState<ItineraryRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch('/api/itinerary-requests?limit=10');
      const result: GetItineraryRequestsResponse = await response.json();

      if (!response.ok || result.error) {
        setError(result.error || '加载失败，请稍后重试');
        return;
      }

      setRequests(result.data || []);
    } catch (err: any) {
      setError(err?.message || '网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="mt-8 p-4 text-center text-gray-600">
        <p>加载中...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-8 p-4 bg-red-50 border border-red-200 rounded-md">
        <p className="text-red-800 text-sm">{error}</p>
        <button
          onClick={loadRequests}
          className="mt-2 text-sm text-red-600 hover:underline"
        >
          重试
        </button>
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="mt-8 p-4 text-center text-gray-500 border border-gray-200 rounded-md">
        <p>暂无历史记录，提交第一个行程需求后即可在此查看。</p>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">历史行程需求</h2>
        <button
          onClick={loadRequests}
          className="text-sm text-blue-600 hover:underline"
          disabled={loading}
        >
          {loading ? '刷新中...' : '刷新'}
        </button>
      </div>

      <div className="space-y-4">
        {requests.map((request) => (
          <div
            key={request.id}
            className="p-4 bg-white border border-gray-200 rounded-md hover:shadow-md transition-shadow"
          >
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2">
              <div className="flex-1">
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {request.destination}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">出发日期：</span>
                    {formatDate(request.departure_date)}
                  </div>
                  <div>
                    <span className="font-medium">返回日期：</span>
                    {formatDate(request.return_date)}
                  </div>
                  <div>
                    <span className="font-medium">预算：</span>
                    ¥{request.budget.toLocaleString()}
                  </div>
                  <div>
                    <span className="font-medium">同行人数：</span>
                    {request.travelers} 人
                  </div>
                </div>
                {request.notes && (
                  <div className="mt-2 text-sm text-gray-600">
                    <span className="font-medium">偏好：</span>
                    <p className="mt-1 text-gray-500">{request.notes}</p>
                  </div>
                )}
              </div>
              <div className="text-xs text-gray-400 mt-2 md:mt-0">
                {formatDateTime(request.created_at)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

