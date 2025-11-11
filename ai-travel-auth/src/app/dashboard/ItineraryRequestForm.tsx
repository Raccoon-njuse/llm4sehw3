'use client';

import { useState } from 'react';
import type { ItineraryRequestPayload } from '@/types/itinerary';
import type { CreateItineraryRequestResponse } from '@/types/itinerary';
import { authenticatedFetch } from '@/lib/apiClient';

interface FormErrors {
  destination?: string;
  departureDate?: string;
  returnDate?: string;
  budget?: string;
  travelers?: string;
  preferences?: string;
}

const formatDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getInitialFormState = (): ItineraryRequestPayload => {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  return {
    destination: '',
    departureDate: formatDate(today),
    returnDate: formatDate(tomorrow),
    budget: '',
    travelers: '',
    preferences: '',
  };
};

interface ItineraryRequestFormProps {
  onSuccess?: () => void; // 成功提交后的回调，用于刷新列表
}

export default function ItineraryRequestForm({ onSuccess }: ItineraryRequestFormProps) {
  const [formData, setFormData] = useState<ItineraryRequestPayload>(() => getInitialFormState());

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.destination.trim()) {
      newErrors.destination = '目的地不能为空';
    }

    if (!formData.departureDate) {
      newErrors.departureDate = '出发日期不能为空';
    }

    if (!formData.returnDate) {
      newErrors.returnDate = '返回日期不能为空';
    }

    if (formData.departureDate && formData.returnDate) {
      const departure = new Date(formData.departureDate);
      const returnDate = new Date(formData.returnDate);
      if (returnDate <= departure) {
        newErrors.returnDate = '返回日期必须晚于出发日期';
      }
    }

    if (formData.budget === '' || formData.budget === null) {
      newErrors.budget = '预算不能为空';
    } else if (typeof formData.budget === 'number' && formData.budget <= 0) {
      newErrors.budget = '预算必须大于 0';
    }

    if (formData.travelers === '' || formData.travelers === null) {
      newErrors.travelers = '同行人数不能为空';
    } else if (typeof formData.travelers === 'number' && formData.travelers <= 0) {
      newErrors.travelers = '同行人数必须大于 0';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    setSubmitMessage(null);

    try {
      const response = await authenticatedFetch('/api/itinerary-requests', {
        method: 'POST',
        body: JSON.stringify({
          destination: formData.destination,
          departureDate: formData.departureDate,
          returnDate: formData.returnDate,
          budget: typeof formData.budget === 'number' ? formData.budget : parseFloat(String(formData.budget)),
          travelers: typeof formData.travelers === 'number' ? formData.travelers : parseInt(String(formData.travelers), 10),
          preferences: formData.preferences || undefined,
        }),
      });

      const result: CreateItineraryRequestResponse = await response.json();

      if (!response.ok || result.error) {
        setSubmitMessage({
          type: 'error',
          text: result.error || '提交失败，请稍后重试',
        });
        return;
      }

      // 成功提交
      setSubmitMessage({
        type: 'success',
        text: '行程需求已成功保存！',
      });

      // 重置表单
      setFormData(getInitialFormState());

      // 触发父组件的刷新回调
      if (onSuccess) {
        onSuccess();
      }
    } catch (error: any) {
      setSubmitMessage({
        type: 'error',
        text: error?.message || '网络错误，请稍后重试',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (field: keyof ItineraryRequestPayload, value: string | number) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    // Clear error for this field when user starts typing
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="destination" className="block text-sm font-medium mb-1">
            目的地 <span className="text-red-500">*</span>
          </label>
          <input
            id="destination"
            type="text"
            value={formData.destination}
            onChange={(e) => handleChange('destination', e.target.value)}
            placeholder="例如：日本东京"
            className={`w-full px-3 py-2 border rounded-md ${
              errors.destination ? 'border-red-500' : 'border-gray-300'
            } focus:outline-none focus:ring-2 focus:ring-blue-500`}
          />
          {errors.destination && (
            <p className="mt-1 text-sm text-red-500">{errors.destination}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="departureDate" className="block text-sm font-medium mb-1">
              出发日期 <span className="text-red-500">*</span>
            </label>
            <input
              id="departureDate"
              type="date"
              value={formData.departureDate}
              onChange={(e) => handleChange('departureDate', e.target.value)}
              className={`w-full px-3 py-2 border rounded-md ${
                errors.departureDate ? 'border-red-500' : 'border-gray-300'
              } focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
            {errors.departureDate && (
              <p className="mt-1 text-sm text-red-500">{errors.departureDate}</p>
            )}
          </div>

          <div>
            <label htmlFor="returnDate" className="block text-sm font-medium mb-1">
              返回日期 <span className="text-red-500">*</span>
            </label>
            <input
              id="returnDate"
              type="date"
              value={formData.returnDate}
              onChange={(e) => handleChange('returnDate', e.target.value)}
              className={`w-full px-3 py-2 border rounded-md ${
                errors.returnDate ? 'border-red-500' : 'border-gray-300'
              } focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
            {errors.returnDate && (
              <p className="mt-1 text-sm text-red-500">{errors.returnDate}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="budget" className="block text-sm font-medium mb-1">
              预算（元） <span className="text-red-500">*</span>
            </label>
            <input
              id="budget"
              type="number"
              min="0"
              step="0.01"
              value={formData.budget}
              onChange={(e) => {
                const value = e.target.value === '' ? '' : parseFloat(e.target.value);
                handleChange('budget', value);
              }}
              placeholder="例如：10000"
              className={`w-full px-3 py-2 border rounded-md ${
                errors.budget ? 'border-red-500' : 'border-gray-300'
              } focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
            {errors.budget && (
              <p className="mt-1 text-sm text-red-500">{errors.budget}</p>
            )}
          </div>

          <div>
            <label htmlFor="travelers" className="block text-sm font-medium mb-1">
              同行人数 <span className="text-red-500">*</span>
            </label>
            <input
              id="travelers"
              type="number"
              min="1"
              value={formData.travelers}
              onChange={(e) => {
                const value = e.target.value === '' ? '' : parseInt(e.target.value, 10);
                handleChange('travelers', value);
              }}
              placeholder="例如：2"
              className={`w-full px-3 py-2 border rounded-md ${
                errors.travelers ? 'border-red-500' : 'border-gray-300'
              } focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
            {errors.travelers && (
              <p className="mt-1 text-sm text-red-500">{errors.travelers}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="preferences" className="block text-sm font-medium mb-1">
            旅行偏好
          </label>
          <textarea
            id="preferences"
            value={formData.preferences}
            onChange={(e) => handleChange('preferences', e.target.value)}
            placeholder="例如：喜欢美食、文化体验、购物等"
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full md:w-auto px-6 py-2 bg-black text-white rounded-md hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? '提交中...' : '提交需求'}
        </button>
      </form>

      {/* 提交消息提示 */}
      {submitMessage && (
        <div
          className={`mt-4 p-3 rounded-md ${
            submitMessage.type === 'success'
              ? 'bg-green-50 border border-green-200 text-green-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          <p className="text-sm">{submitMessage.text}</p>
        </div>
      )}
    </div>
  );
}

