// 行程需求相关的 TypeScript 类型定义

// 行程生成状态
export type ItineraryStatus = 'pending' | 'generating' | 'completed' | 'failed';

// 活动类型
export type ActivityType =
	| 'transport'
	| 'attraction'
	| 'restaurant'
	| 'accommodation'
	| 'shopping'
	| 'entertainment'
	| 'other';

// 活动项
export interface Activity {
	time: string;
	duration?: string;
	type: ActivityType;
	title: string;
	description: string;
	location: string;
	address?: string;
	cost: number;
	costUnit?: string;
	costNote?: string;
	notes?: string;
	icon?: string;
}

// 住宿信息
export interface Accommodation {
	name: string;
	location: string;
	address?: string;
	cost: number;
	costUnit?: string;
	costNote?: string;
	rating?: number;
	notes?: string;
}

// 一天的行程
export interface DayItinerary {
	day: number;
	date: string;
	title: string;
	weather?: string;
	activities: Activity[];
	accommodation?: Accommodation;
	totalCost: number;
	costUnit?: string;
}

// 行程内容结构（存储在itinerary_content字段中）
export interface ItineraryContent {
	summary: string;
	days: DayItinerary[];
	totalBudget: number;
	estimatedCost: number;
	costUnit?: string;
	costBreakdown?: {
		transport?: number;
		accommodation?: number;
		food?: number;
		attractions?: number;
	};
	tips?: string[];
	currency?: string;
	generatedAt?: string;
}

// 表单提交的数据结构（前端表单使用）
export interface ItineraryRequestPayload {
	destination: string;
	departureDate: string;
	returnDate: string;
	budget: number | '';
	travelers: number | '';
	preferences: string;
}

// 数据库中的行程需求记录（与 Supabase 表结构对应）
export interface ItineraryRequest {
	id: string;
	user_id: string;
	destination: string | null;
	departure_date: string | null; // ISO date string
	return_date: string | null; // ISO date string
	budget: number | null;
	travelers: number | null;
	notes: string | null;
	input_mode: 'form' | 'voice';
	raw_prompt: string | null;
	created_at: string; // ISO timestamp string
	updated_at: string; // ISO timestamp string

	// 新增字段：AI生成相关
	itinerary_status: ItineraryStatus | null;
	itinerary_content: ItineraryContent | null;
	itinerary_raw_content: string | null;
	itinerary_error_message: string | null;
	itinerary_completed_at: string | null; // ISO timestamp string
}

// API 请求/响应的类型
export type CreateItineraryRequestRequest =
	| {
			inputMode?: 'form';
			destination: string;
			departureDate: string;
			returnDate: string;
			budget: number;
			travelers: number;
			preferences?: string;
	  }
	| {
			inputMode: 'voice';
			voicePrompt: string;
	  };

export interface CreateItineraryRequestResponse {
  data: ItineraryRequest | null;
  error: string | null;
}

export interface GetItineraryRequestsResponse {
	data: ItineraryRequest[];
	error: string | null;
}

export interface GetItineraryRequestResponse {
	data: ItineraryRequest | null;
	error: string | null;
}

