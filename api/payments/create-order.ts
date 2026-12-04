import {
  applyCors,
  getRazorpayKeyId,
  getRazorpaySecret,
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

  if (!caller.emailVerified) {
    res.status(403).json({ error: 'Please verify your email address before initiating payment.' });
    return;
  }

  const { amountInr, receiptId } = (req.body || {}) as {
    amountInr?: unknown;
    receiptId?: unknown;
  };

  if (typeof amountInr !== 'number' || !Number.isFinite(amountInr) || amountInr <= 0 || amountInr > 10_000_000) {
    res.status(400).json({ error: 'Invalid order amount' });
    return;
  }
  if (typeof receiptId !== 'string' || receiptId.length < 3 || receiptId.length > 60) {
    res.status(400).json({ error: 'Invalid receiptId' });
    return;
  }

  const liveKeyId = getRazorpayKeyId();
  const liveSecret = getRazorpaySecret();

  if (!liveKeyId || !liveSecret) {
    res.status(503).json({
      error:
        'Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on Vercel yet. Add them in Vercel Project Settings -> Environment Variables and redeploy.',
    });
    return;
  }

  const amountPaise = Math.round(amountInr * 100);
  const keyType = liveKeyId.startsWith('rzp_live_') ? 'live' : 'test';
  const credentials = Buffer.from(`${liveKeyId}:${liveSecret}`).toString('base64');

  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: receiptId,
      notes: { uid: caller.uid, keyType },
    }),
  });

  if (!rzpRes.ok) {
    if (rzpRes.status === 401) {
      res.status(502).json({
        error:
          'Razorpay rejected the configured Key ID or Key Secret (401 Unauthorized). Re-enter active Razorpay Test or Live keys in Vercel Project Settings -> Environment Variables and redeploy.',
      });
      return;
    }
    const errText = await rzpRes.text();
    res.status(502).json({ error: `Razorpay order creation failed (${rzpRes.status}): ${errText}` });
    return;
  }

  const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
  res.status(200).json({
    razorpayOrderId: rzpOrder.id,
    amountPaise: rzpOrder.amount,
    currency: rzpOrder.currency,
    keyId: liveKeyId,
    keyType,
    mode: 'razorpay_checkout',
  });
}
