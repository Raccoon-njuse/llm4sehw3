-- 创建行程需求表
-- 用于存储用户提交的旅行计划需求

-- 创建表
CREATE TABLE IF NOT EXISTS public.itinerary_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    destination TEXT NOT NULL,
    departure_date DATE NOT NULL,
    return_date DATE NOT NULL,
    budget NUMERIC(12, 2) NOT NULL CHECK (budget > 0),
    travelers INTEGER NOT NULL CHECK (travelers > 0),
    notes TEXT, -- 对应表单中的 preferences 字段，可选
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建索引以优化查询性能
CREATE INDEX IF NOT EXISTS idx_itinerary_requests_user_id ON public.itinerary_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_itinerary_requests_created_at ON public.itinerary_requests(created_at DESC);

-- 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为表添加自动更新 updated_at 的触发器
CREATE TRIGGER update_itinerary_requests_updated_at
    BEFORE UPDATE ON public.itinerary_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 启用 Row Level Security (RLS)
ALTER TABLE public.itinerary_requests ENABLE ROW LEVEL SECURITY;

-- 创建 RLS Policies

-- Policy: 用户只能查看自己的行程需求
CREATE POLICY "Users can view their own itinerary requests"
    ON public.itinerary_requests
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: 用户只能创建自己的行程需求
CREATE POLICY "Users can insert their own itinerary requests"
    ON public.itinerary_requests
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policy: 用户只能更新自己的行程需求
CREATE POLICY "Users can update their own itinerary requests"
    ON public.itinerary_requests
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Policy: 用户只能删除自己的行程需求
CREATE POLICY "Users can delete their own itinerary requests"
    ON public.itinerary_requests
    FOR DELETE
    USING (auth.uid() = user_id);

-- 添加表注释
COMMENT ON TABLE public.itinerary_requests IS '存储用户的旅行计划需求';
COMMENT ON COLUMN public.itinerary_requests.destination IS '旅行目的地';
COMMENT ON COLUMN public.itinerary_requests.departure_date IS '出发日期';
COMMENT ON COLUMN public.itinerary_requests.return_date IS '返回日期';
COMMENT ON COLUMN public.itinerary_requests.budget IS '预算（元）';
COMMENT ON COLUMN public.itinerary_requests.travelers IS '同行人数';
COMMENT ON COLUMN public.itinerary_requests.notes IS '旅行偏好和补充说明';

