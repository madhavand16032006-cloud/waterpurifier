import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import {
  authorizeSandboxTestPayment,
  createServerPaymentOrder,
  verifyServerPayment,
  type VerifiedPaymentResult,
} from '../services/paymentService';

interface RazorpayTestModalProps {
  open: boolean;
  amountInr: number;
  receiptId: string;
  customerName: string;
  customerEmail: string;
  onSuccess: (verified: VerifiedPaymentResult) => void;
  onFailure: (reason: string, razorpayOrderId?: string) => void;
  onClose: () => void;
}

export const RazorpayTestModal: React.FC<RazorpayTestModalProps> = ({
  open,
  amountInr,
  receiptId,
  customerName,
  customerEmail,
  onSuccess,
  onFailure,
  onClose,
}) => {
  const [step, setStep] = useState<'ready' | 'processing' | 'error'>('ready');
  const [errorMsg, setErrorMsg] = useState('');
  const [activeOrderId, setActiveOrderId] = useState<string | undefined>();

  useEffect(() => {
    if (open) {
      setStep('ready');
      setErrorMsg('');
      setActiveOrderId(undefined);
    }
  }, [open]);

  if (!open) return null;

  const runPaymentFlow = async (outcome: 'success' | 'failure' | 'tamper') => {
    setStep('processing');
    setErrorMsg('');
    try {
      const order = await createServerPaymentOrder(amountInr, receiptId);
      setActiveOrderId(order.razorpayOrderId);

      if (outcome === 'failure') {
        try {
          await authorizeSandboxTestPayment(order.razorpayOrderId, 'failure');
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Payment declined by test bank.';
          setStep('error');
          setErrorMsg(msg);
          onFailure(msg, order.razorpayOrderId);
          return;
        }
      }

      const authResp = await authorizeSandboxTestPayment(order.razorpayOrderId, 'success');

      if (outcome === 'tamper') {
        try {
          await verifyServerPayment({
            ...authResp,
            razorpay_signature: 'tampered_invalid_signature_0000',
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Signature mismatch rejected by server.';
          setStep('error');
          setErrorMsg(msg);
          onFailure(msg, order.razorpayOrderId);
          return;
        }
      }

      const verified = await verifyServerPayment(authResp);
      onSuccess(verified);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment gateway error.';
      setStep('error');
      setErrorMsg(msg);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-xl">
        <div className="bg-[#0A1D37] text-white px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between shrink-0">
          <div>
            <p className="text-xs font-medium text-sky-300">Razorpay Test Mode</p>
            <h3 className="text-lg font-semibold mt-0.5">AquaPure Commerce Checkout</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="w-10 h-10 flex items-center justify-center text-slate-300 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">Payable Total</p>
              <p className="text-2xl font-bold text-[#0A1D37] font-mono tabular-nums mt-0.5">
                INR {amountInr.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs text-slate-500 min-w-0">
              <p className="font-medium text-slate-800 truncate">{customerName}</p>
              <p className="truncate">{customerEmail}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-sky-50/70 border border-sky-200 rounded-lg p-3">
            <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
            <p>
              Test Mode active. Orders are verified through server-side HMAC-SHA256 signature validation before fulfillment.
            </p>
          </div>

          {step === 'error' && (
            <div className="flex items-start gap-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Payment Verification Blocked</p>
                <p className="mt-0.5">{errorMsg}</p>
                {activeOrderId && (
                  <p className="font-mono mt-1 text-[11px] text-red-600">Ref: {activeOrderId}</p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={step === 'processing'}
              onClick={() => runPaymentFlow('success')}
              className="w-full py-3 px-4 bg-[#0A1D37] text-white text-sm font-semibold rounded-xl hover:bg-[#132B4D] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-sky-300" />
              {step === 'processing'
                ? 'Verifying Signature on Server...'
                : 'Complete Test Payment'}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={step === 'processing'}
                onClick={() => runPaymentFlow('failure')}
                className="py-2.5 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-xl hover:bg-slate-50 disabled:opacity-60 transition-colors"
              >
                Simulate Bank Decline
              </button>
              <button
                type="button"
                disabled={step === 'processing'}
                onClick={() => runPaymentFlow('tamper')}
                className="py-2.5 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-xl hover:bg-slate-50 disabled:opacity-60 transition-colors"
              >
                Test Invalid Signature
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <Lock className="w-3.5 h-3.5" />
            <span>No real funds are charged in Razorpay Test Mode</span>
          </div>
        </div>
      </div>
    </div>
  );
};
