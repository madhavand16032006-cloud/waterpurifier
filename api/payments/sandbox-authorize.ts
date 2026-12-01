import crypto from 'node:crypto';
import {
  applyCors,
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

  const { razorpayOrderId, outcome } = (req.body || {}) as {
    razorpayOrderId?: unknown;
    outcome?: unknown;
  };

  if (typeof razorpayOrderId !== 'string' || !razorpayOrderId.startsWith('order_test_')) {
    res.status(400).json({ error: 'Invalid sandbox payment order ID' });
    return;
  }

  if (outcome !== 'success') {
    res.status(402).json({
      authorized: false,
      errorCode: 'BAD_REQUEST_PAYMENT_DECLINED',
      error: 'Test bank declined the transaction (Razorpay Test Mode failure simulation).',
    });
    return;
  }

  const paymentId = `pay_test_${crypto.randomBytes(8).toString('hex')}`;
  const signature = signHmac(`${razorpayOrderId}|${paymentId}`);

  res.status(200).json({
    authorized: true,
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  });
}
