'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { ItineraryRequest, GetItineraryRequestsResponse, ItineraryStatus } from '@/types/itinerary';
import { authenticatedFetch } from '@/lib/apiClient';

export default function ItineraryRequestList() {
  const router = useRouter();
  const [requests, setRequests] = useState<ItineraryRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const loadRequests = async () => {
    setError(null);
    try {
      const response = await authenticatedFetch('/api/itinerary-requests');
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

  // 获取状态标签的样式和文本
  const getStatusBadge = (status: ItineraryStatus | null) => {
    switch (status) {
      case 'generating':
        return {
          text: '生成中',
          className: 'bg-yellow-100 text-yellow-800 border-yellow-300',
        };
      case 'completed':
        return {
          text: '已完成',
          className: 'bg-green-100 text-green-800 border-green-300',
        };
      case 'failed':
        return {
          text: '生成失败',
          className: 'bg-red-100 text-red-800 border-red-300',
        };
      case 'pending':
      default:
        return {
          text: '待生成',
          className: 'bg-gray-100 text-gray-800 border-gray-300',
        };
    }
  };

  // 检查是否有正在生成中的记录
  const hasGeneratingRequests = () => {
    return requests.some((req) => req.itinerary_status === 'generating');
  };

  // 初始加载
  useEffect(() => {
    loadRequests();
  }, []);

  // 当请求列表变化时，检查是否需要轮询
  useEffect(() => {
    // 清理之前的轮询
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }

    // 如果有正在生成的记录，开始轮询
    if (hasGeneratingRequests()) {
      pollingIntervalRef.current = setInterval(() => {
        loadRequests();
      }, 3000); // 每3秒轮询一次
    }

    // 清理函数
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [requests]);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '—';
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
        {requests.map((request) => {
          const statusBadge = getStatusBadge(request.itinerary_status);
          const isVoice = request.input_mode === 'voice';
          return (
            <div
              key={request.id}
              onClick={() => router.push(`/dashboard/itinerary-requests/${request.id}`)}
              className="p-4 bg-white border border-gray-200 rounded-md hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-medium text-gray-900">
                        {request.destination || (isVoice ? '语音输入行程' : '未设置目的地')}
                      </h3>
                      {isVoice && (
                        <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded border border-blue-200">
                          语音
                        </span>
                      )}
                    </div>
                    <span
                      className={`px-2 py-1 text-xs font-medium rounded border ${statusBadge.className}`}
                    >
                      {statusBadge.text}
                    </span>
                  </div>
                  {isVoice ? (
                    <div className="mt-2 text-sm text-gray-600">
                      <span className="font-medium">语音内容：</span>
                      <p className="mt-1 text-gray-500 overflow-hidden text-ellipsis whitespace-nowrap">
                        {request.raw_prompt || '（未记录语音内容）'}
                      </p>
                    </div>
                  ) : (
                    <>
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
                          {typeof request.budget === 'number' ? `¥${request.budget.toLocaleString()}` : '—'}
                        </div>
                        <div>
                          <span className="font-medium">同行人数：</span>
                          {typeof request.travelers === 'number' ? `${request.travelers} 人` : '—'}
                        </div>
                      </div>
                      {request.notes && (
                        <div className="mt-2 text-sm text-gray-600">
                          <span className="font-medium">偏好：</span>
                          <p className="mt-1 text-gray-500">{request.notes}</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div className="text-xs text-gray-400 mt-2 md:mt-0">
                  {formatDateTime(request.created_at)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

