// 行程需求相关的 TypeScript 类型定义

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
  destination: string;
  departure_date: string; // ISO date string
  return_date: string; // ISO date string
  budget: number;
  travelers: number;
  notes: string | null;
  created_at: string; // ISO timestamp string
  updated_at: string; // ISO timestamp string
}

// API 请求/响应的类型
export interface CreateItineraryRequestRequest {
  destination: string;
  departureDate: string;
  returnDate: string;
  budget: number;
  travelers: number;
  preferences?: string;
}

export interface CreateItineraryRequestResponse {
  data: ItineraryRequest | null;
  error: string | null;
}

export interface GetItineraryRequestsResponse {
  data: ItineraryRequest[];
  error: string | null;
}

