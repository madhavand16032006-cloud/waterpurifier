import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function getFirebaseApiKey(): string {
  const envKey = process.env.VITE_FIREBASE_API_KEY?.trim() || process.env.FIREBASE_API_KEY?.trim();
  if (envKey) return envKey;

  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(moduleDir, '../firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const raw = fs.readFileSync(candidate, 'utf-8');
      const parsed = JSON.parse(raw) as { apiKey?: string };
      if (parsed.apiKey) return parsed.apiKey;
    }
  }

  throw new Error('Firebase configuration missing on server');
}

export function getRazorpayKeyId(): string {
  return (
    process.env.RAZORPAY_KEY_ID?.trim() ||
    process.env.RAZORPAY_API_KEY?.trim() ||
    process.env.VITE_RAZORPAY_KEY_ID?.trim() ||
    ''
  );
}

export function getRazorpaySecret(): string {
  return process.env.RAZORPAY_KEY_SECRET?.trim() || process.env.RAZORPAY_API_SECRET?.trim() || '';
}

export function applyCors(req: ApiRequest, res: ApiResponse): boolean {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

export async function verifyFirebaseCaller(
  req: ApiRequest,
  res: ApiResponse
): Promise<VerifiedCaller | null> {
  const rawHeader = req.headers.authorization || req.headers.Authorization;
  const authHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token' });
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({ error: 'Invalid Authorization token' });
    return null;
  }

  try {
    const apiKey = getFirebaseApiKey();
    const verifyUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(verifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });

    if (!response.ok) {
      res.status(401).json({ error: 'Firebase ID token verification failed' });
      return null;
    }

    const data = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) {
      res.status(401).json({ error: 'Unauthenticated Firebase user' });
      return null;
    }

    return {
      uid: user.localId,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
    };
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Internal auth verification error' });
    return null;
  }
}

export function signHmac(value: string): string {
  return crypto.createHmac('sha256', getRazorpaySecret()).update(value).digest('hex');
}
