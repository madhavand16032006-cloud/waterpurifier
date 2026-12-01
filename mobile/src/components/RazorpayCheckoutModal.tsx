import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { X } from 'lucide-react-native';
import { useMobileApp } from '../context/MobileAppContext';
import {
  authorizeMobileSandboxPayment,
  verifyMobileRazorpayPayment,
  type MobileRazorpayOrderResult,
} from '../services/razorpay';

export interface MobileRazorpaySession extends MobileRazorpayOrderResult {
  amountInr: number;
}

interface RazorpayCheckoutModalProps {
  session: MobileRazorpaySession | null;
  title?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  onVerified: (verified: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    paymentVerificationToken: string;
  }) => Promise<void> | void;
  onFailed: (message: string) => void;
  onClose: () => void;
}

export const RazorpayCheckoutModal: React.FC<RazorpayCheckoutModalProps> = ({
  session,
  title = 'Razorpay Test Mode Gateway',
  customerName = 'AquaPure Customer',
  customerEmail = '',
  customerPhone = '',
  onVerified,
  onFailed,
  onClose,
}) => {
  const { colors } = useMobileApp();
  const [busy, setBusy] = useState(false);

  const checkoutHtml = useMemo(() => {
    if (!session || session.mode !== 'razorpay_live_test') return '';
    const optionsJson = JSON.stringify({
      key: session.keyId,
      amount: session.amountPaise,
      currency: session.currency || 'INR',
      name: 'AquaPure Commerce',
      description: `Order ${session.razorpayOrderId}`,
      order_id: session.razorpayOrderId,
      prefill: {
        name: customerName,
        email: customerEmail,
        contact: customerPhone,
      },
      theme: {
        color: '#0284C7',
      },
    });

    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
    <style>
      body {
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        background: #0B1F3A;
        color: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        padding: 24px;
        text-align: center;
      }
      .card { max-width: 320px; }
      .muted { color: #94A3B8; font-size: 13px; margin-top: 8px; }
      button {
        margin-top: 16px;
        background: #0284C7;
        color: #fff;
        border: 0;
        padding: 12px 20px;
        border-radius: 10px;
        font-weight: 700;
        font-size: 14px;
      }
    </style>
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  </head>
  <body>
    <div class="card">
      <div style="font-size:17px;font-weight:700;">Opening Razorpay Checkout...</div>
      <div class="muted" id="status">Please complete payment in the secure test sheet.</div>
      <button id="retryBtn" style="display:none;" onclick="openCheckout()">Retry Razorpay Checkout</button>
    </div>
    <script>
      function postMsg(obj) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(obj));
        }
      }
      function openCheckout() {
        try {
          if (typeof Razorpay === 'undefined') {
            document.getElementById('status').innerText = 'Unable to load Razorpay Checkout script.';
            document.getElementById('retryBtn').style.display = 'inline-block';
            return;
          }
          var opts = ${optionsJson};
          opts.handler = function(response) {
            postMsg({ type: 'success', payload: response });
          };
          opts.modal = {
            ondismiss: function() {
              postMsg({ type: 'dismissed' });
            }
          };
          var rzp = new Razorpay(opts);
          rzp.on('payment.failed', function(resp) {
            var reason = (resp && resp.error && resp.error.description) || 'Payment failed in Razorpay Checkout.';
            postMsg({ type: 'failed', error: reason });
          });
          rzp.open();
        } catch (err) {
          postMsg({ type: 'failed', error: (err && err.message) || 'Checkout initialization error' });
        }
      }
      window.addEventListener('load', openCheckout);
    </script>
  </body>
</html>`;
  }, [session, customerName, customerEmail, customerPhone]);

  const handleSandboxOutcome = async (outcome: 'success' | 'failure') => {
    if (!session) return;
    setBusy(true);
    try {
      const authRes = await authorizeMobileSandboxPayment(session.razorpayOrderId, outcome);
      const verified = await verifyMobileRazorpayPayment(authRes);
      await onVerified({
        razorpayOrderId: verified.razorpayOrderId,
        razorpayPaymentId: verified.razorpayPaymentId,
        paymentVerificationToken: verified.paymentVerificationToken,
      });
    } catch (err) {
      onFailed(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setBusy(false);
    }
  };

  if (!session) return null;

  if (session.mode === 'razorpay_live_test') {
    return (
      <Modal visible={Boolean(session)} animationType="slide" onRequestClose={onClose}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#0B1F3A' }} edges={['top', 'bottom']}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
              paddingVertical: 12,
              backgroundColor: '#0B1F3A',
              borderBottomWidth: 1,
              borderColor: 'rgba(255,255,255,0.12)',
            }}
          >
            <View>
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>{title}</Text>
              <Text style={{ color: '#94A3B8', fontSize: 12 }}>
                Order {session.razorpayOrderId} · ₹{session.amountInr.toLocaleString('en-IN')}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={busy}
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: 'rgba(255,255,255,0.12)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X color="#FFFFFF" size={18} />
            </Pressable>
          </View>

          <View style={{ flex: 1 }}>
            <WebView
              originWhitelist={['*']}
              source={{ html: checkoutHtml, baseUrl: 'https://waterpurifier-hazel.vercel.app' }}
              javaScriptEnabled
              domStorageEnabled
              thirdPartyCookiesEnabled
              mixedContentMode="always"
              onShouldStartLoadWithRequest={(req) => {
                const url = req.url || '';
                if (
                  url.startsWith('http://') ||
                  url.startsWith('https://') ||
                  url.startsWith('about:blank') ||
                  url.startsWith('data:')
                ) {
                  return true;
                }
                Linking.openURL(url).catch(() => undefined);
                return false;
              }}
              onMessage={async (event) => {
                try {
                  const msg = JSON.parse(event.nativeEvent.data) as {
                    type?: string;
                    error?: string;
                    payload?: {
                      razorpay_order_id: string;
                      razorpay_payment_id: string;
                      razorpay_signature: string;
                    };
                  };
                  if (msg.type === 'dismissed') {
                    onClose();
                    return;
                  }
                  if (msg.type === 'failed') {
                    onClose();
                    onFailed(msg.error || 'Payment declined in Razorpay Checkout.');
                    return;
                  }
                  if (msg.type === 'success' && msg.payload) {
                    setBusy(true);
                    const verified = await verifyMobileRazorpayPayment(msg.payload);
                    await onVerified({
                      razorpayOrderId: verified.razorpayOrderId,
                      razorpayPaymentId: verified.razorpayPaymentId,
                      paymentVerificationToken: verified.paymentVerificationToken,
                    });
                  }
                } catch (err) {
                  onClose();
                  onFailed(err instanceof Error ? err.message : 'Payment verification failed');
                } finally {
                  setBusy(false);
                }
              }}
            />

            {busy && (
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  backgroundColor: 'rgba(11,31,58,0.88)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 12,
                }}
              >
                <ActivityIndicator size="large" color="#38BDF8" />
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
                  Verifying Razorpay signature...
                </Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    );
  }

  return (
    <Modal visible={Boolean(session)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' }}>
        <View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 20,
            paddingBottom: 32,
            gap: 14,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>{title}</Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>
            Order ID: {session.razorpayOrderId} · Amount: ₹{session.amountInr.toLocaleString('en-IN')}
          </Text>
          <Pressable
            disabled={busy}
            onPress={() => handleSandboxOutcome('success')}
            style={{
              backgroundColor: colors.success,
              paddingVertical: 14,
              borderRadius: 10,
              alignItems: 'center',
              opacity: busy ? 0.65 : 1,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
              {busy ? 'Verifying Payment...' : 'Authorize Test Payment (Success)'}
            </Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => handleSandboxOutcome('failure')}
            style={{
              backgroundColor: colors.dangerSoft,
              paddingVertical: 12,
              borderRadius: 10,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: '700' }}>Simulate Bank Decline</Text>
          </Pressable>
          <Pressable onPress={onClose} disabled={busy} style={{ alignItems: 'center', paddingVertical: 8 }}>
            <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};
