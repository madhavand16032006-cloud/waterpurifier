import { auth } from '../firebase';

export interface CreatedPaymentOrder {
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  mode: 'razorpay_live_test' | 'sandbox_test';
}

export interface VerifiedPaymentResult {
  verified: boolean;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentVerificationToken: string;
  verifiedAt: string;
}

async function getBearerHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required for payment processing.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function createServerPaymentOrder(
  amountInr: number,
  receiptId: string
): Promise<CreatedPaymentOrder> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers,
    body: JSON.stringify({ amountInr, receiptId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to create Razorpay Test Mode order.');
  }
  return data as CreatedPaymentOrder;
}

export async function authorizeSandboxTestPayment(
  razorpayOrderId: string,
  outcome: 'success' | 'failure'
): Promise<{
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/payments/sandbox-authorize', {
    method: 'POST',
    headers,
    body: JSON.stringify({ razorpayOrderId, outcome }),
  });
  const data = await res.json();
  if (!res.ok || !data.authorized) {
    throw new Error(data.error || 'Payment declined in Razorpay Test Mode.');
  }
  return data;
}

export async function verifyServerPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<VerifiedPaymentResult> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/payments/verify', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.verified) {
    throw new Error(data.error || 'Server payment signature verification failed.');
  }
  return data as VerifiedPaymentResult;
}

export async function uploadProductImageCloudinary(file: File): Promise<string> {
  const headers = await getBearerHeaders();
  const sigRes = await fetch('/api/media/signature', {
    method: 'POST',
    headers,
    body: JSON.stringify({ folder: 'aquapure/products' }),
  });
  const sigData = await sigRes.json();
  if (!sigRes.ok || !sigData.configured) {
    throw new Error(sigData.error || 'Cloudinary upload is not configured on the server.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sigData.apiKey);
  formData.append('timestamp', String(sigData.timestamp));
  formData.append('signature', sigData.signature);
  formData.append('folder', sigData.folder);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(sigData.cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );
  const uploadJson = await uploadRes.json();
  if (!uploadRes.ok || !uploadJson.secure_url) {
    throw new Error(uploadJson.error?.message || 'Cloudinary image upload failed.');
  }
  return String(uploadJson.secure_url);
}
