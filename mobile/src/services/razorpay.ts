import { API_BASE_URL, auth } from './firebase';

export async function createMobileRazorpayOrder(amountInr: number, receiptId: string) {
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
  return data;
}

export async function verifyMobileRazorpayPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) {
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
