import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  dispatchEmailAndSms,
  getNotificationChannelStatus,
  type NotificationDispatchInput,
} from './api/_notifications.js';

dotenv.config({ override: true });

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as FirebaseAppletConfig;
  return parsed;
}

const firebaseConfig = loadFirebaseConfig();

const getRazorpayKeyId = (): string =>
  process.env.RAZORPAY_KEY_ID?.trim() ||
  process.env.RAZORPAY_API_KEY?.trim() ||
  process.env.VITE_RAZORPAY_KEY_ID?.trim() ||
  '';
const getRazorpaySecret = (): string =>
  process.env.RAZORPAY_KEY_SECRET?.trim() || process.env.RAZORPAY_API_SECRET?.trim() || '';

interface TrackedPaymentOrder {
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  uid: string;
  mode: 'razorpay_checkout';
  createdAt: number;
}

const pendingOrders = new Map<string, TrackedPaymentOrder>();

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthenticatedRequest extends Request {
  caller?: VerifiedCaller;
}

async function verifyFirebaseCaller(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Authorization Bearer token' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken || idToken.length > 4096) {
      res.status(401).json({ error: 'Invalid Authorization token' });
      return;
    }

    const verifyUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const response = await fetch(verifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });

    if (!response.ok) {
      res.status(401).json({ error: 'Firebase ID token verification failed' });
      return;
    }

    const data = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) {
      res.status(401).json({ error: 'Unauthenticated Firebase user' });
      return;
    }

    req.caller = {
      uid: user.localId,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
    };
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Internal auth verification error' });
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  const keyId = getRazorpayKeyId();
  const secret = getRazorpaySecret();
  const hasKeys = Boolean(keyId && secret);
  const cloudinaryConfigured = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );

  res.json({
    status: 'ok',
    service: 'AquaPure Commerce API',
    razorpayConfigured: hasKeys,
    hasKeyId: Boolean(keyId),
    hasKeySecret: Boolean(secret),
    razorpayMode: !hasKeys
      ? 'not_configured'
      : keyId.startsWith('rzp_live_')
      ? 'razorpay_live'
      : 'razorpay_test_api',
    cloudinaryConfigured,
    ...getNotificationChannelStatus(),
  });
});

const ORDER_TTL_MS = 30 * 60 * 1000;
function pruneExpiredPendingOrders(): void {
  const cutoff = Date.now() - ORDER_TTL_MS;
  for (const [orderId, entry] of pendingOrders.entries()) {
    if (entry.createdAt < cutoff) {
      pendingOrders.delete(orderId);
    }
  }
}

app.post('/api/payments/create-order', verifyFirebaseCaller, async (req: AuthenticatedRequest, res: Response) => {
  try {
    pruneExpiredPendingOrders();
    if (!req.caller?.emailVerified) {
      res.status(403).json({ error: 'Please verify your email address before initiating payment.' });
      return;
    }

    const { amountInr, receiptId } = req.body as { amountInr?: unknown; receiptId?: unknown };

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
          'Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server.',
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
        notes: { uid: req.caller!.uid, keyType },
      }),
    });

    if (!rzpRes.ok) {
      if (rzpRes.status === 401) {
        res.status(502).json({
          error:
            'Razorpay rejected the configured Key ID or Key Secret (401 Unauthorized). Re-enter valid Razorpay Test or Live keys in environment variables.',
        });
        return;
      }
      const errText = await rzpRes.text();
      res.status(502).json({ error: `Razorpay order creation failed (${rzpRes.status}): ${errText}` });
      return;
    }

    const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    pendingOrders.set(rzpOrder.id, {
      razorpayOrderId: rzpOrder.id,
      amountPaise: rzpOrder.amount,
      currency: rzpOrder.currency,
      uid: req.caller!.uid,
      mode: 'razorpay_checkout',
      createdAt: Date.now(),
    });

    res.json({
      razorpayOrderId: rzpOrder.id,
      amountPaise: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: liveKeyId,
      keyType,
      mode: 'razorpay_checkout',
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Unable to create payment order' });
  }
});

app.post('/api/payments/verify', verifyFirebaseCaller, (req: AuthenticatedRequest, res: Response) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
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

  if (!getRazorpaySecret()) {
    res.status(503).json({
      verified: false,
      error: 'Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server.',
    });
    return;
  }

  const trackedOrder = pendingOrders.get(razorpay_order_id);
  if (!trackedOrder) {
    res.status(404).json({ verified: false, error: 'Payment order session expired or unknown' });
    return;
  }
  if (trackedOrder.uid !== req.caller!.uid) {
    res.status(403).json({ verified: false, error: 'Payment order belongs to another account' });
    return;
  }

  const expectedSignature = crypto
    .createHmac('sha256', getRazorpaySecret())
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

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

  pendingOrders.delete(razorpay_order_id);

  // Issue server-signed payment verification token stored on Firestore order
  const paymentVerificationToken = crypto
    .createHmac('sha256', getRazorpaySecret())
    .update(`verified:${razorpay_order_id}:${razorpay_payment_id}:${req.caller!.uid}`)
    .digest('hex');

  res.json({
    verified: true,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    paymentVerificationToken,
    verifiedAt: new Date().toISOString(),
  });
});

app.post('/api/media/signature', verifyFirebaseCaller, (req: AuthenticatedRequest, res: Response) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    res.status(503).json({
      configured: false,
      error: 'Cloudinary credentials are not configured on the server.',
    });
    return;
  }

  const folder = typeof req.body?.folder === 'string' && /^[a-zA-Z0-9_/-]{1,64}$/.test(req.body.folder)
    ? req.body.folder
    : 'aquapure/products';
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHash('sha1')
    .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
    .digest('hex');

  res.json({
    configured: true,
    cloudName,
    apiKey,
    folder,
    timestamp,
    signature,
  });
});

app.post('/api/notifications/dispatch', verifyFirebaseCaller, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.caller?.emailVerified) {
    res.status(403).json({ error: 'Email verification required before dispatching notifications.' });
    return;
  }

  const body = (req.body || {}) as Partial<NotificationDispatchInput>;
  const allowedEvents = new Set([
    'order_placed',
    'order_status',
    'dealer_applied',
    'dealer_status',
    'service_booked',
    'service_status',
    'admin_broadcast',
  ]);
  const adminOnlyEvents = new Set(['order_status', 'dealer_status', 'service_status', 'admin_broadcast']);

  if (typeof body.eventType !== 'string' || !allowedEvents.has(body.eventType)) {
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

  const isAdminCaller = req.caller.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  if (adminOnlyEvents.has(body.eventType) && !isAdminCaller) {
    res.status(403).json({ error: 'Only administrators may dispatch status or broadcast notifications.' });
    return;
  }

  const recipientEmail = isAdminCaller
    ? typeof body.recipientEmail === 'string'
      ? body.recipientEmail.trim()
      : ''
    : req.caller.email;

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

  res.json({ ok: true, ...result });
});

app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found or method not allowed' });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/')) {
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error' });
    return;
  }
  next(err);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AquaPure Commerce server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
