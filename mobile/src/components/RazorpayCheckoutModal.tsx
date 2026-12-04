import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { X } from 'lucide-react-native';
import { useMobileApp } from '../context/MobileAppContext';
import {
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
  title = 'Razorpay Checkout',
  customerName = 'AquaPure Customer',
  customerEmail = '',
  customerPhone = '',
  onVerified,
  onFailed,
  onClose,
}) => {
  const { colors } = useMobileApp();
  const [busy, setBusy] = useState(false);

  const isRealCheckout = Boolean(
    session &&
      (session.mode === 'razorpay_checkout' || session.mode === 'razorpay_live_test') &&
      session.keyId &&
      !session.keyId.includes('sandbox')
  );

  const checkoutHtml = useMemo(() => {
    if (!session || !isRealCheckout) return '';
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
      .muted { color: #94A3B8; font-size: 13px; margin-top: 8px; line-height: 1.45; }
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
      <div style="font-size:17px;font-weight:700;">Connecting to Razorpay...</div>
      <div class="muted" id="status">Loading UPI, Card &amp; NetBanking options.</div>
      <button id="retryBtn" style="display:none;" onclick="openCheckout()">Open Razorpay Checkout</button>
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
            document.getElementById('status').innerText = 'Unable to load Razorpay Checkout. Check your internet connection.';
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
  }, [session, isRealCheckout, customerName, customerEmail, customerPhone]);

  if (!session) return null;

  if (!isRealCheckout) {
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
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>
              Razorpay Server Keys Needed
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
              Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel Project Settings -&gt; Environment Variables and redeploy so payments open Razorpay directly.
            </Text>
            <Pressable
              onPress={onClose}
              style={{
                backgroundColor: colors.navy,
                paddingVertical: 13,
                borderRadius: 10,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={Boolean(session)} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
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
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>
                {title}
              </Text>
              <Text numberOfLines={1} style={{ color: '#94A3B8', fontSize: 12 }}>
                {session.razorpayOrderId} · ₹{session.amountInr.toLocaleString('en-IN')}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={busy}
              style={{
                width: 40,
                height: 40,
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
              javaScriptCanOpenWindowsAutomatically
              setSupportMultipleWindows={false}
              allowsInlineMediaPlayback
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
                if (url.startsWith('intent://')) {
                  const schemeMatch = url.match(/scheme=([^;]+)/i);
                  const fallbackMatch = url.match(/S\.browser_fallback_url=([^;]+)/i);
                  const scheme = schemeMatch?.[1] || 'upi';
                  const rewritten = `${scheme}://${url.slice('intent://'.length).split('#Intent')[0]}`;
                  Linking.openURL(rewritten).catch(() => {
                    if (fallbackMatch?.[1]) {
                      Linking.openURL(decodeURIComponent(fallbackMatch[1])).catch(() => undefined);
                    }
                  });
                  return false;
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
                  Confirming payment with Razorpay...
                </Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
};
