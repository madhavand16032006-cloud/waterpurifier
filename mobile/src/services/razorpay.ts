import { API_BASE_URL, auth } from './firebase';

export interface MobileRazorpayOrderResult {
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  keyType?: 'live' | 'test';
  mode: 'razorpay_checkout' | 'razorpay_live_test' | 'sandbox_test';
}

async function postPaymentApi<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in from the Account tab first.');
  if (!user.emailVerified) {
    await user.reload().catch(() => undefined);
  }
  const latestUser = auth.currentUser;
  if (!latestUser) throw new Error('Please sign in from the Account tab first.');
  const idToken = await latestUser.getIdToken(true);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      throw new Error(
        `Payment server returned HTTP ${res.status}. Please ensure latest backend is deployed on Vercel.`
      );
    }

    if (!res.ok) {
      throw new Error(
        (typeof data.error === 'string' && data.error) || `Payment request failed (${res.status})`
      );
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Payment server timed out. Check your internet connection and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function createMobileRazorpayOrder(
  amountInr: number,
  receiptId: string
): Promise<MobileRazorpayOrderResult> {
  return postPaymentApi<MobileRazorpayOrderResult>('/api/payments/create-order', {
    amountInr,
    receiptId,
  });
}

export async function verifyMobileRazorpayPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<{
  verified: boolean;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentVerificationToken: string;
}> {
  const data = await postPaymentApi<{
    verified?: boolean;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    paymentVerificationToken: string;
    error?: string;
  }>('/api/payments/verify', payload);

  if (!data.verified) {
    throw new Error(data.error || 'Payment verification failed');
  }
  return {
    verified: true,
    razorpayOrderId: data.razorpayOrderId,
    razorpayPaymentId: data.razorpayPaymentId,
    paymentVerificationToken: data.paymentVerificationToken,
  };
}
