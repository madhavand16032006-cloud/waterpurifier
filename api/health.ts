import { applyCors, type ApiRequest, type ApiResponse } from './_shared.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const configured = Boolean(keyId && secret);

  res.status(200).json({
    status: 'ok',
    service: 'AquaPure Commerce API',
    razorpayConfigured: configured,
    razorpayMode: !configured
      ? 'not_configured'
      : keyId.startsWith('rzp_live_')
      ? 'razorpay_live'
      : 'razorpay_test_api',
  });
}
