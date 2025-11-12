'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import type {
	ItineraryRequest,
	GetItineraryRequestResponse,
	ItineraryStatus,
} from '@/types/itinerary';
import { authenticatedFetch } from '@/lib/apiClient';
import ItineraryContent from './ItineraryContent';

export default function ItineraryRequestDetailPage() {
	const params = useParams();
	const id = params.id as string;

	const [request, setRequest] = useState<ItineraryRequest | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

	const loadRequest = useCallback(async () => {
		if (!id) return;

		setError(null);
		try {
			const response = await authenticatedFetch(`/api/itinerary-requests/${id}`);
			const result: GetItineraryRequestResponse = await response.json();

			if (!response.ok || result.error) {
				setError(result.error || '加载失败，请稍后重试');
				return;
			}

			if (!result.data) {
				setError('未找到该行程需求');
				return;
			}

			setRequest(result.data);
		} catch (err: any) {
			setError(err?.message || '网络错误，请稍后重试');
		} finally {
			setLoading(false);
		}
	}, [id]);

	// 获取状态标签的样式和文本
	const getStatusBadge = (status: ItineraryStatus | null) => {
		switch (status) {
			case 'generating':
				return {
					text: '生成中',
					className: 'bg-yellow-100 text-yellow-800 border-yellow-300',
					icon: '⏳',
				};
			case 'completed':
				return {
					text: '已完成',
					className: 'bg-green-100 text-green-800 border-green-300',
					icon: '✅',
				};
			case 'failed':
				return {
					text: '生成失败',
					className: 'bg-red-100 text-red-800 border-red-300',
					icon: '❌',
				};
			case 'pending':
			default:
				return {
					text: '待生成',
					className: 'bg-gray-100 text-gray-800 border-gray-300',
					icon: '⏸️',
				};
		}
	};

	// 初始加载
	useEffect(() => {
		if (!id) {
			setError('缺少行程需求ID');
			setLoading(false);
			return;
		}

		loadRequest();
	}, [id, loadRequest]);

	// 如果状态为 generating，设置轮询
	useEffect(() => {
		// 清理之前的轮询
		if (pollingIntervalRef.current) {
			clearInterval(pollingIntervalRef.current);
			pollingIntervalRef.current = null;
		}

		// 如果状态为 generating，开始轮询
		if (request?.itinerary_status === 'generating') {
			pollingIntervalRef.current = setInterval(() => {
				loadRequest();
			}, 3000); // 每3秒轮询一次
		}

		// 清理函数
		return () => {
			if (pollingIntervalRef.current) {
				clearInterval(pollingIntervalRef.current);
				pollingIntervalRef.current = null;
			}
		};
	}, [request?.itinerary_status, loadRequest]);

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
			<div className="mx-auto max-w-4xl p-6">
				<div className="mt-8 p-4 text-center text-gray-600">
					<p>加载中...</p>
				</div>
			</div>
		);
	}

	if (error) {
		return (
			<div className="mx-auto max-w-4xl p-6">
				<div className="mt-8 p-4 bg-red-50 border border-red-200 rounded-md">
					<p className="text-red-800 text-sm mb-4">{error}</p>
					<div className="flex gap-2">
						<button
							onClick={loadRequest}
							className="px-4 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700"
						>
							重试
						</button>
						<Link
							href="/dashboard"
							className="px-4 py-2 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
						>
							返回列表
						</Link>
					</div>
				</div>
			</div>
		);
	}

	if (!request) {
		return (
			<div className="mx-auto max-w-4xl p-6">
				<div className="mt-8 p-4 text-center text-gray-500 border border-gray-200 rounded-md">
					<p>未找到该行程需求</p>
					<Link
						href="/dashboard"
						className="mt-4 inline-block text-sm text-blue-600 hover:underline"
					>
						返回列表
					</Link>
				</div>
			</div>
		);
	}

	const statusBadge = getStatusBadge(request.itinerary_status);
	const isVoice = request.input_mode === 'voice';
	const displayDestination =
		request.destination || (isVoice ? '语音输入行程' : '未设置目的地');

	return (
		<div className="mx-auto max-w-4xl p-6">
			{/* 头部导航 */}
			<div className="mb-6">
				<Link
					href="/dashboard"
					className="text-blue-600 hover:underline text-sm mb-4 inline-block"
				>
					← 返回列表
				</Link>
				<div className="flex items-center justify-between mt-2">
					<div className="flex items-center gap-2">
						<h1 className="text-2xl font-semibold text-gray-900">行程需求详情</h1>
						{isVoice && (
							<span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded border border-blue-200">
								语音输入
							</span>
						)}
					</div>
					<span
						className={`inline-flex items-center gap-1 px-3 py-1 text-sm font-medium rounded border ${statusBadge.className}`}
					>
						<span>{statusBadge.icon}</span>
						<span>{statusBadge.text}</span>
					</span>
				</div>
			</div>

			{/* 需求信息 */}
			<div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
				<h2 className="text-lg font-semibold text-gray-900 mb-4">需求信息</h2>
				{isVoice ? (
					<div className="space-y-3 text-sm">
						<div>
							<span className="font-medium text-gray-600">创建时间：</span>
							<span className="ml-2 text-gray-900">{formatDateTime(request.created_at)}</span>
						</div>
						<div className="pt-3 border-t border-gray-200">
							<span className="block font-medium text-gray-600 mb-2">语音描述：</span>
							<p className="text-gray-800 whitespace-pre-line">
								{request.raw_prompt || '（未记录语音内容）'}
							</p>
						</div>
					</div>
				) : (
					<>
						<div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
							<div>
								<span className="font-medium text-gray-600">目的地：</span>
								<span className="ml-2 text-gray-900">{displayDestination}</span>
							</div>
							<div>
								<span className="font-medium text-gray-600">出发日期：</span>
								<span className="ml-2 text-gray-900">{formatDate(request.departure_date)}</span>
							</div>
							<div>
								<span className="font-medium text-gray-600">返回日期：</span>
								<span className="ml-2 text-gray-900">{formatDate(request.return_date)}</span>
							</div>
							<div>
								<span className="font-medium text-gray-600">预算：</span>
								<span className="ml-2 text-gray-900">
									{typeof request.budget === 'number' ? `¥${request.budget.toLocaleString()}` : '—'}
								</span>
							</div>
							<div>
								<span className="font-medium text-gray-600">同行人数：</span>
								<span className="ml-2 text-gray-900">
									{typeof request.travelers === 'number' ? `${request.travelers} 人` : '—'}
								</span>
							</div>
							<div>
								<span className="font-medium text-gray-600">创建时间：</span>
								<span className="ml-2 text-gray-900">{formatDateTime(request.created_at)}</span>
							</div>
						</div>
						{request.notes && (
							<div className="mt-4 pt-4 border-t border-gray-200">
								<span className="font-medium text-gray-600">旅行偏好：</span>
								<p className="mt-2 text-gray-700">{request.notes}</p>
							</div>
						)}
					</>
				)}
			</div>

			{/* 生成状态内容 */}
			{request.itinerary_status === 'generating' && (
				<div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-6">
					<div className="flex items-center gap-3">
						<div className="animate-spin text-2xl">⏳</div>
						<div>
							<h3 className="text-lg font-semibold text-yellow-900 mb-1">正在生成行程...</h3>
							<p className="text-sm text-yellow-700">
								我们正在为您生成个性化的旅行行程，请稍候。页面将自动刷新。
							</p>
						</div>
					</div>
				</div>
			)}

			{request.itinerary_status === 'failed' && (
				<div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
					<h3 className="text-lg font-semibold text-red-900 mb-2">生成失败</h3>
					<p className="text-sm text-red-700 mb-4">
						{request.itinerary_error_message || '生成行程时发生未知错误'}
					</p>
					<button
						onClick={loadRequest}
						className="px-4 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700"
					>
						重新加载
					</button>
				</div>
			)}

			{request.itinerary_status === 'completed' && request.itinerary_content && (
				<div className="mb-6">
					<h2 className="text-lg font-semibold text-gray-900 mb-4">生成的行程</h2>
					{request.itinerary_completed_at && (
						<p className="text-sm text-gray-600 mb-4">
							生成时间：{formatDateTime(request.itinerary_completed_at)}
						</p>
					)}
					<ItineraryContent content={request.itinerary_content} />
				</div>
			)}

			{request.itinerary_status === 'pending' && (
				<div className="bg-gray-50 border border-gray-200 rounded-lg p-6 mb-6">
					<h3 className="text-lg font-semibold text-gray-900 mb-2">待生成</h3>
					<p className="text-sm text-gray-600">
						行程生成尚未开始，请稍候或刷新页面查看最新状态。
					</p>
				</div>
			)}
		</div>
	);
}

