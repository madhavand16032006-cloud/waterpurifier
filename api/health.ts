import { getNotificationChannelStatus } from './_notifications.js';
import { applyCors, getRazorpayKeyId, getRazorpaySecret, type ApiRequest, type ApiResponse } from './_shared.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;
  const keyId = getRazorpayKeyId();
  const secret = getRazorpaySecret();
  const configured = Boolean(keyId && secret);
  const notifStatus = getNotificationChannelStatus();

  res.status(200).json({
    status: 'ok',
    service: 'AquaPure Commerce API',
    razorpayConfigured: configured,
    hasKeyId: Boolean(keyId),
    hasKeySecret: Boolean(secret),
    razorpayMode: !configured
      ? 'not_configured'
      : keyId.startsWith('rzp_live_')
      ? 'razorpay_live'
      : 'razorpay_test_api',
    ...notifStatus,
  });
}
