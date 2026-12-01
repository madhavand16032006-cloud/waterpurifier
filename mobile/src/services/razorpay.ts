import { API_BASE_URL, auth } from './firebase';

export interface MobileRazorpayOrderResult {
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  mode: 'razorpay_live_test' | 'sandbox_test';
}

export async function createMobileRazorpayOrder(
  amountInr: number,
  receiptId: string
): Promise<MobileRazorpayOrderResult> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  const idToken = await user.getIdToken();

  const res = await fetch(`${API_BASE_URL}/api/payments/create-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ amountInr, receiptId }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Payment order creation failed');
  return data as MobileRazorpayOrderResult;
}

export async function authorizeMobileSandboxPayment(
  razorpayOrderId: string,
  outcome: 'success' | 'failure' = 'success'
): Promise<{
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  const idToken = await user.getIdToken();

  const res = await fetch(`${API_BASE_URL}/api/payments/sandbox-authorize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ razorpayOrderId, outcome }),
  });

  const data = await res.json();
  if (!res.ok || !data.authorized) {
    throw new Error(data.error || 'Sandbox payment declined');
  }
  return data;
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
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  const idToken = await user.getIdToken();

  const res = await fetch(`${API_BASE_URL}/api/payments/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok || !data.verified) throw new Error(data.error || 'Payment verification failed');
  return data;
}
