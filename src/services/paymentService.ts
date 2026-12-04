import { auth } from '../firebase';

export interface CreatedPaymentOrder {
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  keyType?: 'live' | 'test';
  mode: 'razorpay_checkout' | 'razorpay_live_test' | 'sandbox_test';
}

export interface VerifiedPaymentResult {
  verified: boolean;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentVerificationToken: string;
  verifiedAt: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
    };
  }
}

const FALLBACK_API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL?.trim()) ||
  'https://waterpurifier-hazel.vercel.app';

let preferredPaymentBase: string | null = null;

async function getBearerHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required for payment processing.');
  }
  if (!user.emailVerified) {
    await user.reload().catch(() => undefined);
  }
  const token = await user.getIdToken(true);
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

function tryParseJson(raw: string): Record<string, unknown> | null {
  if (!raw || !raw.trim()) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function getApiTargets(endpointPath: string, pinnedBase?: string | null): Array<{ base: string; url: string }> {
  if (pinnedBase !== undefined && pinnedBase !== null) {
    return [{ base: pinnedBase, url: `${pinnedBase}${endpointPath}` }];
  }

  const isBrowser = typeof window !== 'undefined';
  const isGitHubPages = isBrowser && window.location.hostname.endsWith('github.io');
  let isSameAsFallbackOrigin = false;
  if (isBrowser) {
    try {
      isSameAsFallbackOrigin = new URL(FALLBACK_API_BASE).origin === window.location.origin;
    } catch {
      isSameAsFallbackOrigin = false;
    }
  }

  if (isGitHubPages) {
    return [{ base: FALLBACK_API_BASE, url: `${FALLBACK_API_BASE}${endpointPath}` }];
  }
  if (isSameAsFallbackOrigin) {
    return [{ base: '', url: endpointPath }];
  }
  return [
    { base: '', url: endpointPath },
    { base: FALLBACK_API_BASE, url: `${FALLBACK_API_BASE}${endpointPath}` },
  ];
}

async function postApiJson<T>(
  endpointPath: string,
  body: Record<string, unknown>,
  options?: { pinnedBase?: string | null; rememberBase?: boolean }
): Promise<T> {
  const headers = await getBearerHeaders();
  const targets = getApiTargets(endpointPath, options?.pinnedBase);

  let lastErrorMessage = 'Unable to reach payment server.';
  let serverErrorFromPrimary: string | null = null;

  for (let i = 0; i < targets.length; i += 1) {
    const { base, url } = targets[i];
    const hasNextFallback = i < targets.length - 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const rawText = await res.text();
      const parsed = tryParseJson(rawText);

      // If static preview/host returned HTML (e.g. "<!doctype html>") or 404/405/502/503, fallback to Vercel API
      if (parsed === null) {
        lastErrorMessage = `Payment endpoint returned non-JSON response (HTTP ${res.status}).`;
        if (hasNextFallback) continue;
        throw new Error(
          'Payment backend is unavailable on this preview URL. Open the deployed Vercel site or configure Vercel API.'
        );
      }

      if ((res.status === 404 || res.status === 405 || res.status === 502 || res.status === 503) && hasNextFallback) {
        const msg =
          (typeof parsed.error === 'string' && parsed.error) ||
          `HTTP ${res.status} on ${url}`;
        serverErrorFromPrimary = msg;
        lastErrorMessage = msg;
        continue;
      }

      if (!res.ok) {
        throw new Error(
          (typeof parsed.error === 'string' && parsed.error) ||
            `Payment request failed (HTTP ${res.status}).`
        );
      }

      if (options?.rememberBase) {
        preferredPaymentBase = base;
      }

      return parsed as unknown as T;
    } catch (err) {
      const isNetworkOrTimeout =
        err instanceof TypeError || (err instanceof Error && err.name === 'AbortError');
      if (hasNextFallback && isNetworkOrTimeout) {
        lastErrorMessage =
          err instanceof Error && err.name === 'AbortError'
            ? 'Payment server timed out.'
            : 'Network error calling primary payment API.';
        continue;
      }
      if (isNetworkOrTimeout) {
        if (serverErrorFromPrimary) {
          throw new Error(serverErrorFromPrimary);
        }
        throw new Error(
          'Could not connect to the payment server. Refresh the preview page, check your internet connection, and ensure Vercel is deployed.'
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(lastErrorMessage);
}

export async function createServerPaymentOrder(
  amountInr: number,
  receiptId: string
): Promise<CreatedPaymentOrder> {
  preferredPaymentBase = null;
  return postApiJson<CreatedPaymentOrder>(
    '/api/payments/create-order',
    {
      amountInr,
      receiptId,
    },
    { rememberBase: true }
  );
}

export async function verifyServerPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<VerifiedPaymentResult> {
  const data = await postApiJson<VerifiedPaymentResult & { error?: string }>(
    '/api/payments/verify',
    payload,
    { pinnedBase: preferredPaymentBase }
  );
  if (!data.verified) {
    throw new Error(data.error || 'Server payment signature verification failed.');
  }
  return data;
}

async function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load Razorpay Checkout script.')),
        { once: true }
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Razorpay Checkout script.'));
    document.body.appendChild(script);
  });
}

export async function launchRazorpayWebCheckout(params: {
  amountInr: number;
  receiptId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  onSuccess: (verified: VerifiedPaymentResult) => Promise<void> | void;
  onFailure: (reason: string, razorpayOrderId?: string) => Promise<void> | void;
  onDismiss?: () => void;
}): Promise<void> {
  const [order] = await Promise.all([
    createServerPaymentOrder(params.amountInr, params.receiptId),
    loadRazorpayCheckoutScript(),
  ]);

  if (order.mode === 'sandbox_test' || order.keyId === 'rzp_test_aquapure_sandbox') {
    throw new Error(
      'Razorpay keys are not set on Vercel yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel Environment Variables and redeploy.'
    );
  }

  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK is unavailable in this browser.');
  }

  const rzp = new window.Razorpay({
    key: order.keyId,
    amount: order.amountPaise,
    currency: order.currency || 'INR',
    name: 'AquaPure Commerce',
    description: `Order ${order.razorpayOrderId}`,
    order_id: order.razorpayOrderId,
    prefill: {
      name: params.customerName,
      email: params.customerEmail,
      contact: params.customerPhone || '',
    },
    theme: {
      color: '#0284C7',
    },
    handler: async (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      try {
        const verified = await verifyServerPayment(response);
        await params.onSuccess(verified);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Payment verification failed.';
        await params.onFailure(msg, order.razorpayOrderId);
      }
    },
    modal: {
      ondismiss: () => {
        params.onDismiss?.();
      },
    },
  });

  rzp.on('payment.failed', (resp) => {
    const msg = resp?.error?.description || 'Payment failed in Razorpay Checkout.';
    void params.onFailure(msg, order.razorpayOrderId);
  });

  rzp.open();
}

export async function uploadProductImageCloudinary(file: File): Promise<string> {
  const sigData = await postApiJson<{
    configured?: boolean;
    error?: string;
    cloudName: string;
    apiKey: string;
    timestamp: number;
    signature: string;
    folder: string;
  }>('/api/media/signature', { folder: 'aquapure/products' });
  if (!sigData.configured) {
    throw new Error(sigData.error || 'Cloudinary upload is not configured on the server.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sigData.apiKey);
  formData.append('timestamp', String(sigData.timestamp));
  formData.append('signature', sigData.signature);
  formData.append('folder', sigData.folder);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(sigData.cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );
  const uploadJson = await uploadRes.json();
  if (!uploadRes.ok || !uploadJson.secure_url) {
    throw new Error(uploadJson.error?.message || 'Cloudinary image upload failed.');
  }
  return String(uploadJson.secure_url);
}

export interface NotificationDispatchPayload {
  eventType:
    | 'order_placed'
    | 'order_status'
    | 'dealer_applied'
    | 'dealer_status'
    | 'service_booked'
    | 'service_status'
    | 'admin_broadcast';
  title: string;
  message: string;
  recipientEmail?: string;
  recipientPhone?: string;
  notifyAdmin?: boolean;
  metadata?: Record<string, string | number>;
}

export interface NotificationDispatchResponse {
  ok: boolean;
  email: { sent: boolean; provider: string; reason?: string };
  sms: { sent: boolean; provider: string; reason?: string };
  adminAlert: { sent: boolean; reason?: string };
}

export interface NotificationChannelHealth {
  emailConfigured: boolean;
  emailProvider: 'resend' | 'brevo' | 'none';
  smsConfigured: boolean;
  smsProvider: 'twilio' | 'fast2sms' | 'none';
}

export async function dispatchEmailSmsNotification(
  payload: NotificationDispatchPayload
): Promise<NotificationDispatchResponse | null> {
  try {
    return await postApiJson<NotificationDispatchResponse>(
      '/api/notifications/dispatch',
      payload as unknown as Record<string, unknown>
    );
  } catch {
    return null;
  }
}

export async function getNotificationServerStatus(): Promise<NotificationChannelHealth | null> {
  const targets = getApiTargets('/api/health');
  for (const { url } of targets) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { method: 'GET', signal: controller.signal });
      if (!res.ok) continue;
      const raw = await res.text();
      const parsed = tryParseJson(raw);
      if (!parsed || typeof parsed.emailConfigured !== 'boolean') continue;
      return {
        emailConfigured: Boolean(parsed.emailConfigured),
        emailProvider:
          parsed.emailProvider === 'resend' || parsed.emailProvider === 'brevo'
            ? parsed.emailProvider
            : 'none',
        smsConfigured: Boolean(parsed.smsConfigured),
        smsProvider:
          parsed.smsProvider === 'twilio' || parsed.smsProvider === 'fast2sms'
            ? parsed.smsProvider
            : 'none',
      };
    } catch {
      // Try next target
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

