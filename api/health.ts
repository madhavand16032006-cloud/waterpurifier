import { applyCors, type ApiRequest, type ApiResponse } from './_shared.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;
  const hasLiveTestKeys = Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
  );

  res.status(200).json({
    status: 'ok',
    service: 'AquaPure Commerce API',
    razorpayMode: hasLiveTestKeys ? 'razorpay_test_api' : 'razorpay_test_sandbox',
  });
}
