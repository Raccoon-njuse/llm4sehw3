'use client';

import { useEffect, useRef, useState } from 'react';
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

const isDebug = process.env.NODE_ENV !== 'production';

export default function ItineraryRequestForm({ onSuccess }: ItineraryRequestFormProps) {
  const [formData, setFormData] = useState<ItineraryRequestPayload>(() => getInitialFormState());
	const [inputMode, setInputMode] = useState<'form' | 'voice'>('form');
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
	const [voiceSupported, setVoiceSupported] = useState(false);
	const [isListening, setIsListening] = useState(false);
	const [voiceTranscript, setVoiceTranscript] = useState('');
	const [voiceError, setVoiceError] = useState<string | null>(null);
	const recognitionRef = useRef<any>(null);
	const shouldRestartRef = useRef(false);

	useEffect(() => {
		if (typeof window === 'undefined') {
			return;
		}

		const SpeechRecognition =
			(window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

		if (isDebug) {
			console.info('[voice] SpeechRecognition availability', {
				hasSpeechRecognition: Boolean(SpeechRecognition),
				userAgent: window.navigator.userAgent,
			});
		}

		if (!SpeechRecognition) {
			setVoiceSupported(false);
			return;
		}

		const recognition = new SpeechRecognition();
		if (isDebug) {
			console.info('[voice] Created SpeechRecognition instance', recognition);
		}
		recognition.lang = 'zh-CN';
		recognition.continuous = false;
		recognition.interimResults = false;
		recognition.maxAlternatives = 1;

		recognition.onresult = (event: any) => {
			if (isDebug) {
				console.info('[voice] onresult event', {
					resultCount: event.results?.length,
					isFinal: event.results?.[event.results.length - 1]?.isFinal,
				});
			}
			const lastIndex = event.results.length - 1;
			const transcript = event.results?.[lastIndex]?.[0]?.transcript?.trim();
			if (transcript) {
				setVoiceTranscript((prev) => (prev ? `${prev} ${transcript}`.trim() : transcript));
			}
		};

		recognition.onerror = (event: any) => {
			const errorType = event?.error ?? 'unknown';
			const errorMessage =
				errorType === 'not-allowed'
					? '麦克风访问被拒绝'
					: errorType === 'no-speech'
						? '未检测到语音，请重试'
						: errorType === 'network'
							? '网络问题导致语音识别失败，请稍后再试'
							: '语音识别发生错误，请重试';

			if (isDebug) {
				console.error('[voice] onerror event', {
					rawEvent: event,
					errorType,
					message: event?.message,
					timeStamp: event?.timeStamp,
				});
			}

			if (errorType === 'aborted') {
				return;
			}

			if (errorType === 'no-speech') {
				setVoiceError('未检测到语音，请继续尝试说话');
				return;
			}

			setVoiceError(errorMessage);
			shouldRestartRef.current = false;
			setIsListening(false);
		};

		recognition.onend = () => {
			if (isDebug) {
				console.info('[voice] onend fired');
			}
			if (shouldRestartRef.current && recognitionRef.current) {
				try {
					if (isDebug) {
						console.info('[voice] auto-restarting recognition');
					}
					recognitionRef.current.start();
					return;
				} catch (err) {
					if (isDebug) {
						console.error('[voice] failed to auto-restart recognition', err);
					}
				}
			}
			setIsListening(false);
		};

		recognitionRef.current = recognition;
		setVoiceSupported(true);

		return () => {
			if (recognition) {
				try {
					if (isDebug) {
						console.info('[voice] Cleaning up recognition on unmount');
					}
					shouldRestartRef.current = false;
					recognition.stop();
				} catch (err) {
					// ignore
				}
			}
		};
	}, []);

	const startListening = () => {
		setVoiceError(null);
		if (isDebug) {
			console.info('[voice] startListening triggered', {
				hasRecognition: Boolean(recognitionRef.current),
				isListening,
			});
		}
		if (!recognitionRef.current) {
			setVoiceError('当前浏览器不支持语音识别');
			return;
		}
		try {
			setVoiceTranscript('');
			shouldRestartRef.current = true;
			recognitionRef.current.start();
			if (isDebug) {
				console.info('[voice] recognition.start called');
			}
			setIsListening(true);
		} catch (error) {
			if (isDebug) {
				console.error('[voice] Failed to start recognition', error);
			}
			setVoiceError('无法启动语音识别，请稍后重试');
			setIsListening(false);
			shouldRestartRef.current = false;
		}
	};

	const stopListening = () => {
		shouldRestartRef.current = false;
		if (recognitionRef.current && isListening) {
			try {
				if (isDebug) {
					console.info('[voice] stopListening triggered');
				}
				recognitionRef.current.stop();
				setIsListening(false);
			} catch (error) {
				// ignore
			}
		} else if (isDebug) {
			console.info('[voice] stopListening called but no active recognition', {
				hasRecognition: Boolean(recognitionRef.current),
				isListening,
			});
		}
	};

	const resetVoiceState = () => {
		stopListening();
		setVoiceTranscript('');
		setVoiceError(null);
		shouldRestartRef.current = false;
	};

	useEffect(() => {
		if (inputMode === 'form') {
			resetVoiceState();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [inputMode]);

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
		setSubmitMessage(null);

		if (inputMode === 'form') {
			if (!validate()) {
				return;
			}
		} else {
			stopListening();
			if (!voiceTranscript.trim()) {
				setVoiceError('请先通过语音输入您的旅行需求');
				return;
			}
		}

    setIsSubmitting(true);

    try {
      const response = await authenticatedFetch('/api/itinerary-requests', {
        method: 'POST',
				body:
					inputMode === 'voice'
						? JSON.stringify({
								inputMode: 'voice',
								voicePrompt: voiceTranscript.trim(),
						  })
						: JSON.stringify({
								destination: formData.destination,
								departureDate: formData.departureDate,
								returnDate: formData.returnDate,
								budget:
									typeof formData.budget === 'number'
										? formData.budget
										: parseFloat(String(formData.budget)),
								travelers:
									typeof formData.travelers === 'number'
										? formData.travelers
										: parseInt(String(formData.travelers), 10),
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
			if (inputMode === 'form') {
				setFormData(getInitialFormState());
			} else {
				resetVoiceState();
			}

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
			<div className="flex flex-wrap gap-2">
				<button
					type="button"
					onClick={() => setInputMode('form')}
					className={`px-4 py-2 rounded-md border ${
						inputMode === 'form'
							? 'bg-black text-white border-black'
							: 'bg-white text-gray-700 border-gray-300'
					}`}
					disabled={isSubmitting}
				>
					表单输入
				</button>
				<button
					type="button"
					onClick={() => setInputMode('voice')}
					className={`px-4 py-2 rounded-md border ${
						inputMode === 'voice'
							? 'bg-black text-white border-black'
							: 'bg-white text-gray-700 border-gray-300'
					}`}
					disabled={isSubmitting || !voiceSupported}
				>
					语音输入
				</button>
				{!voiceSupported && (
					<span className="text-sm text-gray-500">当前浏览器不支持语音识别</span>
				)}
			</div>

			<form onSubmit={handleSubmit} className="space-y-4">
				{inputMode === 'form' ? (
					<>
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
					</>
				) : (
					<div className="space-y-4">
						<p className="text-sm text-gray-600">
							点击开始录音，用自然语句描述您的旅行需求，例如“我想和父母一起去杭州三天，预算 6000 元，主要想吃美食”。
						</p>
						<div className="flex items-center gap-2">
							<button
								type="button"
								onClick={startListening}
								disabled={isListening || isSubmitting}
								className="px-4 py-2 bg-blue-600 text-white rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{isListening ? '正在录音...' : '开始录音'}
							</button>
							<button
								type="button"
								onClick={stopListening}
								disabled={!isListening}
								className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
							>
								停止
							</button>
						</div>
						<textarea
							value={voiceTranscript}
							onChange={(e) => setVoiceTranscript(e.target.value)}
							placeholder="语音识别文本将显示在此，您也可以手动补充或修改"
							rows={6}
							className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
						/>
						{voiceError && <p className="text-sm text-red-500">{voiceError}</p>}
					</div>
				)}

				<button
					type="submit"
					disabled={isSubmitting}
					className="w-full md:w-auto px-6 py-2 bg-black text-white rounded-md hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
				>
					{isSubmitting ? '提交中...' : inputMode === 'voice' ? '提交语音需求' : '提交需求'}
				</button>
			</form>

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