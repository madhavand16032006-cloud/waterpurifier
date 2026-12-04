export const BOOTSTRAPPED_ADMIN_EMAIL = 'madhavand734@gmail.com';

export interface NotificationDispatchInput {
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

export interface NotificationChannelStatus {
  emailConfigured: boolean;
  emailProvider: 'resend' | 'brevo' | 'none';
  smsConfigured: boolean;
  smsProvider: 'twilio' | 'fast2sms' | 'none';
}

export interface NotificationDispatchResult {
  email: { sent: boolean; provider: string; reason?: string };
  sms: { sent: boolean; provider: string; reason?: string };
  adminAlert: { sent: boolean; reason?: string };
}

export function getNotificationChannelStatus(): NotificationChannelStatus {
  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  const brevoKey = process.env.BREVO_API_KEY?.trim() || '';
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim() || '';
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim() || '';
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim() || '';
  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim() || '';

  const emailProvider = resendKey ? 'resend' : brevoKey ? 'brevo' : 'none';
  const smsProvider =
    twilioSid && twilioToken && twilioFrom ? 'twilio' : fast2smsKey ? 'fast2sms' : 'none';

  return {
    emailConfigured: emailProvider !== 'none',
    emailProvider,
    smsConfigured: smsProvider !== 'none',
    smsProvider,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizePhoneForSms(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) {
    return digits.length >= 11 && digits.length <= 16 ? digits : '';
  }
  const justDigits = digits.replace(/\D/g, '');
  if (justDigits.length === 10) return `+91${justDigits}`;
  if (justDigits.length >= 11 && justDigits.length <= 15) return `+${justDigits}`;
  return '';
}

function isValidEmail(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return trimmed.length >= 5 && trimmed.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 8000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildEmailHtml(title: string, message: string, metadata?: Record<string, string | number>): string {
  const rows = metadata
    ? Object.entries(metadata)
        .slice(0, 8)
        .map(
          ([k, v]) =>
            `<tr><td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-size:12px;">${escapeHtml(
              k
            )}</td><td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-weight:600;font-size:12px;">${escapeHtml(
              String(v)
            )}</td></tr>`
        )
        .join('')
    : '';

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0A1D37;color:#ffffff;padding:18px 22px;">
        <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#38bdf8;font-weight:700;">AquaPure Commerce</div>
        <div style="font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(title)}</div>
      </div>
      <div style="padding:20px 22px;background:#ffffff;color:#1e293b;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 14px 0;">${escapeHtml(message)}</p>
        ${
          rows
            ? `<table style="width:100%;border-collapse:collapse;margin-top:10px;background:#f8fafc;border-radius:8px;">${rows}</table>`
            : ''
        }
      </div>
      <div style="padding:12px 22px;background:#f8fafc;color:#64748b;font-size:11px;border-top:1px solid #e2e8f0;">
        AquaPure Commerce · Real-time Order, Dealer &amp; Service Alerts
      </div>
    </div>
  `;
}

async function sendEmailViaProvider(
  toEmail: string,
  subject: string,
  textBody: string,
  htmlBody: string
): Promise<{ sent: boolean; provider: string; reason?: string }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const fromEmail = process.env.NOTIFY_FROM_EMAIL?.trim() || 'AquaPure Commerce <onboarding@resend.dev>';

  if (resendKey) {
    try {
      const res = await fetchWithTimeout('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject,
          text: textBody,
          html: htmlBody,
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        return { sent: false, provider: 'resend', reason: `HTTP ${res.status}: ${err.slice(0, 120)}` };
      }
      return { sent: true, provider: 'resend' };
    } catch (err) {
      return { sent: false, provider: 'resend', reason: err instanceof Error ? err.message : 'Resend error' };
    }
  }

  if (brevoKey) {
    try {
      const senderEmail = process.env.NOTIFY_FROM_EMAIL?.trim() || BOOTSTRAPPED_ADMIN_EMAIL;
      const res = await fetchWithTimeout('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'AquaPure Commerce', email: senderEmail },
          to: [{ email: toEmail }],
          subject,
          textContent: textBody,
          htmlContent: htmlBody,
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        return { sent: false, provider: 'brevo', reason: `HTTP ${res.status}: ${err.slice(0, 120)}` };
      }
      return { sent: true, provider: 'brevo' };
    } catch (err) {
      return { sent: false, provider: 'brevo', reason: err instanceof Error ? err.message : 'Brevo error' };
    }
  }

  return { sent: false, provider: 'none', reason: 'not_configured' };
}

async function sendSmsViaProvider(
  toPhoneE164: string,
  smsText: string
): Promise<{ sent: boolean; provider: string; reason?: string }> {
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();

  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const form = new URLSearchParams({
        To: toPhoneE164,
        From: twilioFrom,
        Body: smsText.slice(0, 480),
      });
      const res = await fetchWithTimeout(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        return { sent: false, provider: 'twilio', reason: `HTTP ${res.status}: ${err.slice(0, 120)}` };
      }
      return { sent: true, provider: 'twilio' };
    } catch (err) {
      return { sent: false, provider: 'twilio', reason: err instanceof Error ? err.message : 'Twilio error' };
    }
  }

  if (fast2smsKey) {
    try {
      const indianTenDigit = toPhoneE164.replace(/^\+91/, '').replace(/\D/g, '').slice(-10);
      if (indianTenDigit.length !== 10) {
        return { sent: false, provider: 'fast2sms', reason: 'Invalid 10-digit mobile number' };
      }
      const res = await fetchWithTimeout('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2smsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: smsText.slice(0, 320),
          language: 'english',
          flash: 0,
          numbers: indianTenDigit,
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        return { sent: false, provider: 'fast2sms', reason: `HTTP ${res.status}: ${err.slice(0, 120)}` };
      }
      return { sent: true, provider: 'fast2sms' };
    } catch (err) {
      return { sent: false, provider: 'fast2sms', reason: err instanceof Error ? err.message : 'Fast2SMS error' };
    }
  }

  return { sent: false, provider: 'none', reason: 'not_configured' };
}

export async function dispatchEmailAndSms(
  input: NotificationDispatchInput
): Promise<NotificationDispatchResult> {
  const html = buildEmailHtml(input.title, input.message, input.metadata);
  const smsBody = `AquaPure: ${input.title} — ${input.message}`;

  let emailResult: { sent: boolean; provider: string; reason?: string } = {
    sent: false,
    provider: getNotificationChannelStatus().emailProvider,
    reason: 'no_recipient_email',
  };
  if (isValidEmail(input.recipientEmail)) {
    emailResult = await sendEmailViaProvider(
      input.recipientEmail!.trim(),
      `AquaPure: ${input.title}`,
      `${input.title}\n\n${input.message}`,
      html
    );
  }

  let smsResult: { sent: boolean; provider: string; reason?: string } = {
    sent: false,
    provider: getNotificationChannelStatus().smsProvider,
    reason: 'no_recipient_phone',
  };
  const normalizedPhone = normalizePhoneForSms(input.recipientPhone);
  if (normalizedPhone) {
    smsResult = await sendSmsViaProvider(normalizedPhone, smsBody);
  }

  let adminAlert: { sent: boolean; reason?: string } = { sent: false };
  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL?.trim() || BOOTSTRAPPED_ADMIN_EMAIL;
  if (input.notifyAdmin && isValidEmail(adminEmail) && adminEmail.toLowerCase() !== input.recipientEmail?.trim().toLowerCase()) {
    const adminRes = await sendEmailViaProvider(
      adminEmail,
      `[Admin Alert] ${input.title}`,
      `${input.title}\n\n${input.message}`,
      html
    );
    adminAlert = { sent: adminRes.sent, reason: adminRes.reason };
  }

  return {
    email: emailResult,
    sms: smsResult,
    adminAlert,
  };
}
