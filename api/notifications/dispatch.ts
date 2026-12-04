import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  dispatchEmailAndSms,
  type NotificationDispatchInput,
} from '../_notifications.js';
import { applyCors, verifyFirebaseCaller, type ApiRequest, type ApiResponse } from '../_shared.js';

const ALLOWED_EVENTS = new Set([
  'order_placed',
  'order_status',
  'dealer_applied',
  'dealer_status',
  'service_booked',
  'service_status',
  'admin_broadcast',
]);

const ADMIN_ONLY_EVENTS = new Set([
  'order_status',
  'dealer_status',
  'service_status',
  'admin_broadcast',
]);

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const caller = await verifyFirebaseCaller(req, res);
  if (!caller) return;

  if (!caller.emailVerified) {
    res.status(403).json({ error: 'Email verification required before dispatching notifications.' });
    return;
  }

  const body = (req.body || {}) as Partial<NotificationDispatchInput>;
  if (typeof body.eventType !== 'string' || !ALLOWED_EVENTS.has(body.eventType)) {
    res.status(400).json({ error: 'Invalid notification eventType' });
    return;
  }
  if (typeof body.title !== 'string' || body.title.trim().length < 2 || body.title.length > 140) {
    res.status(400).json({ error: 'Invalid notification title' });
    return;
  }
  if (typeof body.message !== 'string' || body.message.trim().length < 2 || body.message.length > 1000) {
    res.status(400).json({ error: 'Invalid notification message' });
    return;
  }

  const isAdminCaller = caller.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  if (ADMIN_ONLY_EVENTS.has(body.eventType) && !isAdminCaller) {
    res.status(403).json({ error: 'Only administrators may dispatch status or broadcast notifications.' });
    return;
  }

  const recipientEmail = isAdminCaller
    ? typeof body.recipientEmail === 'string'
      ? body.recipientEmail.trim()
      : ''
    : caller.email;

  const result = await dispatchEmailAndSms({
    eventType: body.eventType as NotificationDispatchInput['eventType'],
    title: body.title.trim(),
    message: body.message.trim(),
    recipientEmail,
    recipientPhone: typeof body.recipientPhone === 'string' ? body.recipientPhone.trim() : undefined,
    notifyAdmin: Boolean(body.notifyAdmin),
    metadata:
      body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
        ? (body.metadata as Record<string, string | number>)
        : undefined,
  });

  res.status(200).json({
    ok: true,
    ...result,
  });
}
