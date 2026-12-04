import crypto from 'node:crypto';
import {
  applyCors,
  getRazorpaySecret,
  signHmac,
  verifyFirebaseCaller,
  type ApiRequest,
  type ApiResponse,
} from '../_shared.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const caller = await verifyFirebaseCaller(req, res);
  if (!caller) return;

  if (!getRazorpaySecret()) {
    res.status(503).json({
      verified: false,
      error: 'Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server.',
    });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = (req.body || {}) as {
    razorpay_order_id?: unknown;
    razorpay_payment_id?: unknown;
    razorpay_signature?: unknown;
  };

  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    res.status(400).json({ verified: false, error: 'Missing payment verification fields' });
    return;
  }

  const expectedSignature = signHmac(`${razorpay_order_id}|${razorpay_payment_id}`);
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const providedBuf = Buffer.from(razorpay_signature, 'utf8');

  const isValid =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isValid) {
    res.status(400).json({
      verified: false,
      error: 'Payment signature verification failed. Order cannot be marked paid.',
    });
    return;
  }

  const paymentVerificationToken = signHmac(
    `verified:${razorpay_order_id}:${razorpay_payment_id}:${caller.uid}`
  );

  res.status(200).json({
    verified: true,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    paymentVerificationToken,
    verifiedAt: new Date().toISOString(),
  });
}
