import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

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

// Ephemeral server-only secret for Razorpay Sandbox Test Mode when RAZORPAY_KEY_SECRET is unset
const EPHEMERAL_TEST_HMAC_KEY = crypto.randomBytes(32).toString('hex');
const getRazorpaySecret = (): string => process.env.RAZORPAY_KEY_SECRET?.trim() || EPHEMERAL_TEST_HMAC_KEY;
const getRazorpayKeyId = (): string => process.env.RAZORPAY_KEY_ID?.trim() || 'rzp_test_aquapure_sandbox';

interface TrackedPaymentOrder {
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  uid: string;
  mode: 'razorpay_live_test' | 'sandbox_test';
  createdAt: number;
  testPaymentId?: string;
  testSignature?: string;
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
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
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
    razorpayMode: !hasKeys
      ? 'not_configured'
      : keyId.startsWith('rzp_live_')
      ? 'razorpay_live'
      : 'razorpay_test_api',
    cloudinaryConfigured,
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

    const liveKeyId = process.env.RAZORPAY_KEY_ID?.trim();
    const liveSecret = process.env.RAZORPAY_KEY_SECRET?.trim();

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
      const errText = await rzpRes.text();
      res.status(502).json({ error: `Razorpay order creation failed: ${errText}` });
      return;
    }

    const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    pendingOrders.set(rzpOrder.id, {
      razorpayOrderId: rzpOrder.id,
      amountPaise: rzpOrder.amount,
      currency: rzpOrder.currency,
      uid: req.caller!.uid,
      mode: 'razorpay_live_test',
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

// Sandbox test mode step: produces a server-signed Razorpay test payment response for success, or decline error for failure
app.post('/api/payments/sandbox-authorize', verifyFirebaseCaller, (req: AuthenticatedRequest, res: Response) => {
  const { razorpayOrderId, outcome } = req.body as { razorpayOrderId?: unknown; outcome?: unknown };

  if (typeof razorpayOrderId !== 'string' || !pendingOrders.has(razorpayOrderId)) {
    res.status(404).json({ error: 'Payment order not found' });
    return;
  }

  const order = pendingOrders.get(razorpayOrderId)!;
  if (order.uid !== req.caller!.uid) {
    res.status(403).json({ error: 'Order ownership mismatch' });
    return;
  }
  if (order.mode !== 'sandbox_test') {
    res.status(400).json({ error: 'Sandbox authorization only applies to sandbox test orders' });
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
  const signature = crypto
    .createHmac('sha256', getRazorpaySecret())
    .update(`${razorpayOrderId}|${paymentId}`)
    .digest('hex');

  order.testPaymentId = paymentId;
  order.testSignature = signature;

  res.json({
    authorized: true,
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  });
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
