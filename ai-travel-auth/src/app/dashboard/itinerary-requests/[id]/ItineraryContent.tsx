'use client';

import { useEffect, useState } from 'react';

import type { ItineraryContent, ActivityType } from '@/types/itinerary';

// 活动类型的中文名称和图标
const activityTypeConfig: Record<ActivityType, { label: string; icon: string; color: string }> = {
	transport: { label: '交通', icon: '🚗', color: 'bg-blue-100 text-blue-800' },
	attraction: { label: '景点', icon: '🏛️', color: 'bg-purple-100 text-purple-800' },
	restaurant: { label: '餐厅', icon: '🍽️', color: 'bg-orange-100 text-orange-800' },
	accommodation: { label: '住宿', icon: '🏨', color: 'bg-green-100 text-green-800' },
	shopping: { label: '购物', icon: '🛍️', color: 'bg-pink-100 text-pink-800' },
	entertainment: { label: '娱乐', icon: '🎭', color: 'bg-yellow-100 text-yellow-800' },
	other: { label: '其他', icon: '📍', color: 'bg-gray-100 text-gray-800' },
};

interface ItineraryContentProps {
	content: ItineraryContent;
}

type GeoResult =
	| { status: 'idle' }
	| { status: 'loading' }
	| {
			status: 'success';
			location: string;
			mapUrl: string;
			rawResponse: unknown;
	  }
	| {
			status: 'error';
			message: string;
			rawResponse?: unknown;
	  };

export default function ItineraryContent({ content }: ItineraryContentProps) {
	const formatCurrency = (amount: number, unit?: string) => {
		const currencySymbol = unit === 'JPY' ? '¥' : unit === 'USD' ? '$' : '¥';
		return `${currencySymbol}${amount.toLocaleString()}`;
	};

	const [amapKey, setAmapKey] = useState<string | null>(null);
	const [amapKeyStatus, setAmapKeyStatus] = useState<'loading' | 'success' | 'error'>('loading');
	const [geoResults, setGeoResults] = useState<Record<number, GeoResult>>({});

	useEffect(() => {
		let cancelled = false;

		const loadAmapKey = async () => {
			try {
				const res = await fetch('/api/amap-key', { cache: 'no-store' });
				if (!res.ok) {
					throw new Error('AMap key not configured.');
				}
				const data: { key?: string } = await res.json();
				if (!cancelled) {
					setAmapKey(data.key ?? null);
					setAmapKeyStatus(data.key ? 'success' : 'error');
				}
			} catch (error) {
				if (!cancelled) {
					setAmapKey(null);
					setAmapKeyStatus('error');
				}
			}
		};

		void loadAmapKey();

		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (amapKeyStatus !== 'success' || !amapKey) {
			return;
		}

		let cancelled = false;
		const daysWithAddress = content.days.filter((day) => day.accommodation?.address?.trim());

		if (daysWithAddress.length === 0) {
			return;
		}

		setGeoResults((prev) => {
			const next = { ...prev };
			daysWithAddress.forEach((day) => {
				const existing = next[day.day];
				if (!existing || existing.status === 'error') {
					next[day.day] = { status: 'loading' };
				}
			});
			return next;
		});

		const fetchGeocode = async (day: (typeof daysWithAddress)[number]) => {
			const address = day.accommodation?.address?.trim();
			if (!address) {
				setGeoResults((prev) => ({
					...prev,
					[day.day]: {
						status: 'error',
						message: '缺少住宿地址，无法调用地理编码 API。',
					},
				}));
				return;
			}

			try {
				const params = new URLSearchParams({
					key: amapKey,
					output: 'json',
					address,
				});

				const response = await fetch(`https://restapi.amap.com/v3/geocode/geo?${params.toString()}`);
				const data = await response.json();

				if (cancelled) {
					return;
				}

				if (response.ok && data.status === '1') {
					const firstGeocode = Array.isArray(data.geocodes) ? data.geocodes[0] : undefined;
					const location = firstGeocode?.location;

					if (location) {
						const encodedLocation = encodeURIComponent(location);
						const mapUrl = `https://restapi.amap.com/v3/staticmap?location=${encodedLocation}&zoom=16&size=750*300&markers=mid,,H:${encodedLocation}&key=${amapKey}`;

						setGeoResults((prev) => ({
							...prev,
							[day.day]: {
								status: 'success',
								location,
								mapUrl,
								rawResponse: data,
							},
						}));
					} else {
						setGeoResults((prev) => ({
							...prev,
							[day.day]: {
								status: 'error',
								message: '地理编码结果缺少坐标信息。',
								rawResponse: data,
							},
						}));
					}
				} else {
					setGeoResults((prev) => ({
						...prev,
						[day.day]: {
							status: 'error',
							message: data.info || '地理编码返回错误',
							rawResponse: data,
						},
					}));
				}
			} catch (error) {
				if (cancelled) {
					return;
				}

				setGeoResults((prev) => ({
					...prev,
					[day.day]: {
						status: 'error',
						message: error instanceof Error ? error.message : '请求异常',
						rawResponse: error instanceof Error ? { message: error.message, stack: error.stack } : error,
					},
				}));
			}
		};

		daysWithAddress.forEach((day) => {
			void fetchGeocode(day);
		});

		return () => {
			cancelled = true;
		};
	}, [amapKeyStatus, amapKey, content.days]);

	return (
		<div className="space-y-6">
			{/* 总览 */}
			{content.summary && (
				<div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
					<h3 className="text-sm font-semibold text-blue-900 mb-1">行程总览</h3>
					<p className="text-sm text-gray-700">{content.summary}</p>
				</div>
			)}

			{/* 每天的行程 */}
			<div className="space-y-4">
				{content.days.map((day) => {
					const typeConfig = activityTypeConfig;
					const accommodationLocation = day.accommodation?.location?.trim();
					const accommodationAddress = day.accommodation?.address?.trim();
					const shouldShowLocationBlock = Boolean(accommodationAddress);

					return (
						<div
							key={day.day}
							className="border border-gray-200 rounded-lg p-5 bg-white shadow-sm"
						>
							{/* 日期标题 */}
							<div className="mb-4 pb-3 border-b border-gray-200">
								<h4 className="text-lg font-semibold text-gray-900">{day.title}</h4>
								<div className="flex items-center gap-3 mt-1 text-sm text-gray-600">
									<span>{day.date}</span>
									{day.weather && (
										<>
											<span>•</span>
											<span>天气：{day.weather}</span>
										</>
									)}
								</div>
							</div>

							{/* 活动列表 */}
							<div className="space-y-3 mb-4">
								{day.activities.map((activity, idx) => {
									const config = typeConfig[activity.type] || typeConfig.other;
									return (
										<div
											key={idx}
											className="flex items-start gap-3 p-3 bg-gray-50 rounded-md hover:bg-gray-100 transition-colors"
										>
											{/* 时间 */}
											<div className="flex-shrink-0 w-16 text-sm font-mono text-gray-600 text-center pt-1">
												{activity.time}
												{activity.duration && (
													<div className="text-xs text-gray-400 mt-0.5">
														{activity.duration}
													</div>
												)}
											</div>

											{/* 活动内容 */}
											<div className="flex-1 min-w-0">
												<div className="flex items-center gap-2 mb-1 flex-wrap">
													<span
														className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded ${config.color}`}
													>
														<span>{activity.icon || config.icon}</span>
														<span>{config.label}</span>
													</span>
													<span className="font-semibold text-gray-900">{activity.title}</span>
												</div>

												{activity.description && (
													<p className="text-sm text-gray-700 mb-1">{activity.description}</p>
												)}

												<div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
													{activity.location && (
														<span className="flex items-center gap-1">
															<span>📍</span>
															<span>{activity.location}</span>
														</span>
													)}
													{activity.address && (
														<span className="text-gray-500">{activity.address}</span>
													)}
													{activity.cost > 0 && (
														<span className="font-medium text-gray-900">
															{formatCurrency(activity.cost, activity.costUnit || content.costUnit)}
															{activity.costNote && (
																<span className="text-gray-500 ml-1">
																	({activity.costNote})
																</span>
															)}
														</span>
													)}
												</div>

												{activity.notes && (
													<div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
														💡 {activity.notes}
													</div>
												)}
											</div>
										</div>
									);
								})}
							</div>

							{/* 住宿信息 */}
							{day.accommodation && (
								<div className="mt-4 pt-4 border-t border-gray-200">
									<div className="flex items-start gap-2 p-3 bg-green-50 rounded-md">
										<span className="text-lg">🏨</span>
										<div className="flex-1">
											<div className="font-semibold text-gray-900 mb-1">
												{day.accommodation.name}
											</div>
											<div className="text-sm text-gray-600 space-y-1">
												{day.accommodation.location && (
													<div>
														<span>📍 </span>
														{day.accommodation.location}
														{day.accommodation.address && (
															<span className="text-gray-500 ml-2">
																{day.accommodation.address}
															</span>
														)}
													</div>
												)}
												<div className="flex items-center gap-3">
													{day.accommodation.cost > 0 && (
														<span className="font-medium text-gray-900">
															{formatCurrency(
																day.accommodation.cost,
																day.accommodation.costUnit || content.costUnit
															)}
															{day.accommodation.costNote && (
																<span className="text-gray-500 ml-1">
																	({day.accommodation.costNote})
																</span>
															)}
														</span>
													)}
													{day.accommodation.rating !== undefined && (
														<span className="text-yellow-600">
															{'⭐'.repeat(Math.floor(day.accommodation.rating))}
															{day.accommodation.rating % 1 >= 0.5 && '⭐'}
															<span className="text-gray-600 ml-1">
																({day.accommodation.rating.toFixed(1)})
															</span>
														</span>
													)}
												</div>
												{day.accommodation.notes && (
													<div className="text-xs text-gray-500 mt-1">
														{day.accommodation.notes}
													</div>
												)}
											</div>
										</div>
									</div>
								</div>
							)}

							{shouldShowLocationBlock && (
								<div className="mt-4 pt-4 border-t border-dashed border-gray-200">
									{amapKeyStatus === 'error' && (
										<div className="text-xs text-red-500 mt-2">
											未检测到 `NEXT_PUBLIC_AMAP_KEY`，请先配置高德 Web 服务 Key。
										</div>
									)}
									{amapKeyStatus === 'loading' && (
										<div className="mt-2 text-xs text-gray-400">正在加载地图配置...</div>
									)}
									{(() => {
										const geoInfo = geoResults[day.day];

										if (!geoInfo || geoInfo.status === 'idle') {
											return null;
										}

										if (geoInfo.status === 'loading') {
											return <div className="mt-2 text-xs text-gray-400">正在获取地理编码...</div>;
										}

										if (geoInfo.status === 'error') {
											return (
												<div className="mt-2 text-xs text-red-500">
													地理编码失败：{geoInfo.message}
												</div>
											);
										}

										return (
											<img
												src={geoInfo.mapUrl}
												alt={`Map preview for ${geoInfo.location}`}
												className="mt-2 w-full max-w-xl rounded border border-gray-200"
											/>
										);
									})()}
								</div>
							)}

							{/* 当天总费用 */}
							{day.totalCost > 0 && (
								<div className="mt-3 pt-3 border-t border-gray-200 text-sm">
									<div className="flex justify-between items-center">
										<span className="text-gray-600">当天总费用：</span>
										<span className="font-semibold text-gray-900">
											{formatCurrency(day.totalCost, day.costUnit || content.costUnit)}
										</span>
									</div>
								</div>
							)}
						</div>
					);
				})}
			</div>

			{/* 预算信息 */}
			<div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
				<h3 className="text-sm font-semibold text-gray-900 mb-3">预算分析</h3>
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
					<div>
						<span className="text-sm text-gray-600">预算：</span>
						<span className="ml-2 font-semibold text-gray-900">
							{formatCurrency(content.totalBudget, content.costUnit)}
						</span>
					</div>
					<div>
						<span className="text-sm text-gray-600">预估费用：</span>
						<span className="ml-2 font-semibold text-gray-900">
							{formatCurrency(content.estimatedCost, content.costUnit)}
						</span>
					</div>
				</div>

				{/* 费用分类明细 */}
				{content.costBreakdown && (
					<div className="mt-3 pt-3 border-t border-gray-300">
						<h4 className="text-xs font-semibold text-gray-700 mb-2">费用分类：</h4>
						<div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
							{content.costBreakdown.transport !== undefined && (
								<div>
									<span className="text-gray-600">交通：</span>
									<span className="ml-1 font-medium">
										{formatCurrency(content.costBreakdown.transport, content.costUnit)}
									</span>
								</div>
							)}
							{content.costBreakdown.accommodation !== undefined && (
								<div>
									<span className="text-gray-600">住宿：</span>
									<span className="ml-1 font-medium">
										{formatCurrency(
											content.costBreakdown.accommodation,
											content.costUnit
										)}
									</span>
								</div>
							)}
							{content.costBreakdown.food !== undefined && (
								<div>
									<span className="text-gray-600">餐饮：</span>
									<span className="ml-1 font-medium">
										{formatCurrency(content.costBreakdown.food, content.costUnit)}
									</span>
								</div>
							)}
							{content.costBreakdown.attractions !== undefined && (
								<div>
									<span className="text-gray-600">景点：</span>
									<span className="ml-1 font-medium">
										{formatCurrency(
											content.costBreakdown.attractions,
											content.costUnit
										)}
									</span>
								</div>
							)}
						</div>
					</div>
				)}
			</div>

			{/* 提示 */}
			{content.tips && content.tips.length > 0 && (
				<div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
					<h3 className="text-sm font-semibold text-yellow-900 mb-2">温馨提示</h3>
					<ul className="space-y-1 text-sm text-gray-700">
						{content.tips.map((tip, idx) => (
							<li key={idx} className="flex items-start gap-2">
								<span className="text-yellow-600 mt-0.5">💡</span>
								<span>{tip}</span>
							</li>
						))}
					</ul>
				</div>
			)}
		</div>
	);
}

