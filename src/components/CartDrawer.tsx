import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MapPin, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { auth } from '../firebase';
import { createOrderInFirestore, makeId, updateUserAddresses } from '../services/firestoreService';
import { launchRazorpayWebCheckout, type VerifiedPaymentResult } from '../services/paymentService';
import type { Order, PaymentMethod, SavedAddress } from '../types';
import { resolveProductPresentation } from '../utils/productVisuals';
import { OpenStreetMapPicker } from './OpenStreetMapPicker';

interface CartDrawerProps {
  open: boolean;
  isDealerMode?: boolean;
  onClose: () => void;
  onOrderComplete: (orderNumber: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  isDealerMode = false,
  onClose,
  onOrderComplete,
}) => {
  const {
    firebaseUser,
    userProfile,
    dealerAccount,
    isAdmin,
    isApprovedDealer,
    cartItems,
    dealerCartItems,
    coupons,
    updateCartQty,
    removeFromCart,
    clearCart,
    openAuthModal,
    resendVerificationEmail,
    refreshVerificationStatus,
    showToast,
  } = useApp();

  const items = isDealerMode ? dealerCartItems : cartItems;
  const savedAddresses = userProfile?.addresses || [];

  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState<string>(savedAddresses[0]?.id || 'new');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('razorpay');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState('');
  const [pendingShippingAddress, setPendingShippingAddress] = useState<SavedAddress | null>(null);

  // New Address Form
  const [recipientName, setRecipientName] = useState(
    dealerAccount?.contactPerson || userProfile?.displayName || ''
  );
  const [phone, setPhone] = useState(dealerAccount?.phone || userProfile?.phone || '');
  const [line1, setLine1] = useState(dealerAccount?.businessAddress || '');
  const [city, setCity] = useState(dealerAccount?.city || '');
  const [stateName, setStateName] = useState(dealerAccount?.state || '');
  const [postalCode, setPostalCode] = useState(dealerAccount?.postalCode || '');
  const [lat, setLat] = useState(12.9716);
  const [lng, setLng] = useState(77.5946);
  const [showMap, setShowMap] = useState(false);

  const wasOpenRef = React.useRef(false);

  // Reset to cart step only when drawer transitions from closed -> open after a completed order
  useEffect(() => {
    if (open && !wasOpenRef.current && step === 'confirmed') {
      setStep('cart');
      setPendingShippingAddress(null);
    }
    wasOpenRef.current = open;
  }, [open, step]);

  // Sync saved address & user defaults after async auth/profile load (without overriding user's 'new' choice)
  const hasAutoSelectedAddressRef = React.useRef(false);
  useEffect(() => {
    if (savedAddresses.length > 0 && !hasAutoSelectedAddressRef.current) {
      hasAutoSelectedAddressRef.current = true;
      setSelectedAddressId(savedAddresses[0].id);
      return;
    }
    if (
      selectedAddressId !== 'new' &&
      !savedAddresses.some((a) => a.id === selectedAddressId) &&
      pendingShippingAddress?.id !== selectedAddressId
    ) {
      setSelectedAddressId(savedAddresses[0]?.id || 'new');
    }
  }, [savedAddresses, selectedAddressId, pendingShippingAddress]);

  useEffect(() => {
    const defaultName = (isDealerMode ? dealerAccount?.contactPerson : '') || userProfile?.displayName || '';
    const defaultPhone = (isDealerMode ? dealerAccount?.phone : '') || userProfile?.phone || '';
    if (!recipientName && defaultName) setRecipientName(defaultName);
    if (!phone && defaultPhone) setPhone(defaultPhone);
    if (isDealerMode && dealerAccount) {
      if (!line1 && dealerAccount.businessAddress) setLine1(dealerAccount.businessAddress);
      if (!city && dealerAccount.city) setCity(dealerAccount.city);
      if (!stateName && dealerAccount.state) setStateName(dealerAccount.state);
      if (!postalCode && dealerAccount.postalCode) setPostalCode(dealerAccount.postalCode);
    }
  }, [isDealerMode, dealerAccount, userProfile, recipientName, phone, line1, city, stateName, postalCode]);

  const subtotal = useMemo(
    () => items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0),
    [items]
  );

  const deliveryFee = useMemo(() => {
    if (subtotal === 0) return 0;
    if (isDealerMode) return subtotal >= 50000 ? 0 : 950;
    return subtotal >= 999 ? 0 : 199;
  }, [subtotal, isDealerMode]);

  const appliedCoupon = useMemo(
    () =>
      coupons.find(
        (c) =>
          c.isActive &&
          c.code === appliedCouponCode &&
          (c.applicableRole === 'all' ||
            c.applicableRole === (isDealerMode ? 'dealer' : 'customer')) &&
          subtotal >= c.minOrderAmount
      ),
    [coupons, appliedCouponCode, isDealerMode, subtotal]
  );

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.discountType === 'flat') {
      return Math.min(appliedCoupon.discountValue, subtotal);
    }
    const raw = Math.round((subtotal * appliedCoupon.discountValue) / 100);
    return appliedCoupon.maxDiscount ? Math.min(raw, appliedCoupon.maxDiscount) : raw;
  }, [appliedCoupon, subtotal]);

  const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);

  if (!open) return null;

  const handleApplyCoupon = () => {
    const clean = couponCode.trim().toUpperCase();
    const match = coupons.find((c) => c.isActive && c.code === clean);
    if (!match) {
      showToast('Invalid or expired coupon code', 'error');
      return;
    }
    if (
      match.applicableRole !== 'all' &&
      match.applicableRole !== (isDealerMode ? 'dealer' : 'customer')
    ) {
      showToast(`Coupon ${clean} is restricted to ${match.applicableRole} orders`, 'error');
      return;
    }
    if (subtotal < match.minOrderAmount) {
      showToast(
        `Minimum order INR ${match.minOrderAmount.toLocaleString('en-IN')} required for ${clean}`,
        'error'
      );
      return;
    }
    setAppliedCouponCode(clean);
    showToast(`Coupon ${clean} applied`, 'success');
  };

  const resolveShippingAddress = async (): Promise<SavedAddress | null> => {
    if (selectedAddressId !== 'new') {
      const existing = savedAddresses.find((a) => a.id === selectedAddressId);
      if (existing) return existing;
    }
    if (pendingShippingAddress && selectedAddressId === pendingShippingAddress.id) {
      return pendingShippingAddress;
    }
    if (!recipientName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !postalCode.trim()) {
      showToast('Please complete all delivery address fields', 'error');
      return null;
    }
    const newAddr: SavedAddress = {
      id: makeId('addr'),
      label: isDealerMode ? 'Warehouse' : 'Delivery',
      recipientName: recipientName.trim().slice(0, 120),
      phone: phone.trim().slice(0, 24),
      line1: line1.trim().slice(0, 200),
      city: city.trim().slice(0, 80),
      state: (stateName.trim() || 'IN').slice(0, 80),
      postalCode: postalCode.trim().slice(0, 20),
      latitude: lat,
      longitude: lng,
    };
    const activeUser = auth.currentUser || firebaseUser;
    if (activeUser?.emailVerified) {
      try {
        await updateUserAddresses(activeUser.uid, [newAddr, ...savedAddresses].slice(0, 10));
        setSelectedAddressId(newAddr.id);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to save address', 'error');
        return null;
      }
    }
    setPendingShippingAddress(newAddr);
    return newAddr;
  };

  const finalizeOrder = async (
    method: PaymentMethod,
    paymentStatus: Order['paymentStatus'],
    verifiedPayment?: VerifiedPaymentResult,
    failedOrderId?: string,
    preResolvedAddress?: SavedAddress
  ) => {
    if (!firebaseUser) {
      openAuthModal(isDealerMode ? 'dealer' : 'customer');
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Please verify your email address before placing an order.', 'error');
      return;
    }
    if (isDealerMode && !isApprovedDealer && !isAdmin) {
      showToast('Dealer account must be approved by an admin before placing bulk orders.', 'error');
      return;
    }

    const address = preResolvedAddress || pendingShippingAddress || (await resolveShippingAddress());
    if (!address) return;

    setPlacingOrder(true);
    try {
      const orderId = makeId('ord');
      const orderNumber = `AQP-${Date.now().toString().slice(-6)}`;
      await createOrderInFirestore({
        id: orderId,
        orderNumber,
        userId: firebaseUser.uid,
        customerEmail: firebaseUser.email || '',
        orderType: isDealerMode ? 'dealer' : 'customer',
        items: items.map((i) => ({
          productId: i.productId,
          sku: i.sku,
          name: i.name,
          imageUrl: i.imageUrl,
          unitPrice: i.unitPrice,
          quantity: i.quantity,
          lineTotal: i.unitPrice * i.quantity,
        })),
        subtotal,
        deliveryFee,
        discountAmount,
        totalAmount,
        couponCode: appliedCoupon?.code || '',
        paymentMethod: method,
        paymentStatus,
        razorpayOrderId: verifiedPayment?.razorpayOrderId || failedOrderId || '',
        razorpayPaymentId: verifiedPayment?.razorpayPaymentId || '',
        paymentVerificationToken: verifiedPayment?.paymentVerificationToken || '',
        orderStatus: 'placed',
        shippingAddress: address,
        trackingNote:
          paymentStatus === 'failed'
            ? 'Payment verification failed or declined'
            : method === 'cod'
            ? 'Order placed with Cash on Delivery'
            : 'Payment verified via Razorpay',
      });

      if (paymentStatus !== 'failed') {
        clearCart(isDealerMode);
        setPendingShippingAddress(null);
        setConfirmedOrderNumber(orderNumber);
        setStep('confirmed');
        onOrderComplete(orderNumber);
      } else {
        showToast(`Order ${orderNumber} recorded with failed payment status`, 'error');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save order', 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCheckoutSubmit = async () => {
    if (!firebaseUser) {
      openAuthModal(isDealerMode ? 'dealer' : 'customer');
      return;
    }
    await firebaseUser.reload().catch(() => undefined);
    await firebaseUser.getIdToken(true).catch(() => undefined);
    if (!firebaseUser.emailVerified) {
      showToast('Please verify your email address before placing an order.', 'error');
      return;
    }
    if (isDealerMode && !isApprovedDealer && !isAdmin) {
      showToast('Dealer account must be approved by an admin before placing bulk orders.', 'error');
      return;
    }
    const addr = await resolveShippingAddress();
    if (!addr) return;
    setPendingShippingAddress(addr);

    if (paymentMethod === 'cod') {
      await finalizeOrder('cod', 'pending', undefined, undefined, addr);
    } else {
      setPlacingOrder(true);
      try {
        await launchRazorpayWebCheckout({
          amountInr: totalAmount,
          receiptId: `rcpt_${Date.now()}`,
          customerName: addr.recipientName || userProfile?.displayName || 'AquaPure Customer',
          customerEmail: firebaseUser.email || '',
          customerPhone: addr.phone || '',
          onSuccess: async (verified) => {
            await finalizeOrder('razorpay', 'paid', verified, undefined, addr);
          },
          onFailure: async (reason, failedOrderId) => {
            showToast(reason, 'error');
            await finalizeOrder('razorpay', 'failed', undefined, failedOrderId, addr);
          },
          onDismiss: () => {
            setPlacingOrder(false);
          },
        });
      } catch (err) {
        setPlacingOrder(false);
        showToast(err instanceof Error ? err.message : 'Unable to launch Razorpay Checkout', 'error');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs flex justify-end">
      <div className="bg-white w-full max-w-lg h-dvh flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-[#0A1D37]">
              {step === 'confirmed'
                ? 'Order Confirmed'
                : step === 'checkout'
                ? isDealerMode
                  ? 'Dealer Bulk Checkout'
                  : 'Secure Checkout'
                : isDealerMode
                ? 'Dealer Wholesale Cart'
                : 'Your Shopping Cart'}
            </h2>
            <p className="text-xs text-slate-500">
              {items.reduce((s, i) => s + i.quantity, 0)} total units
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep('cart');
              onClose();
            }}
            aria-label="Close cart"
            className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {step === 'confirmed' ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-[#0284C7] mx-auto" />
              <h3 className="text-xl font-bold text-[#0A1D37]">Order {confirmedOrderNumber} Placed</h3>
              <p className="text-sm text-slate-600 max-w-sm mx-auto">
                Your order has been logged and our fulfillment team has been notified. Track real-time dispatch updates in your Orders tab.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  onClose();
                }}
                className="px-5 py-2.5 bg-[#0A1D37] text-white text-sm font-semibold rounded-xl hover:bg-[#132B4D]"
              >
                {isDealerMode ? 'Back to Dealer Portal' : 'View My Orders'}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-800">Your cart is empty</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Browse our RO purifiers, commercial systems, or replacement cartridges to get started.
              </p>
            </div>
          ) : step === 'cart' ? (
            <>
              <div className="space-y-3">
                {items.map((item) => {
                  const visual = resolveProductPresentation(item);
                  return (
                    <div
                      key={item.productId}
                      className="flex gap-3 p-3 border border-slate-200 rounded-xl"
                    >
                      <div className={`w-16 h-16 rounded-lg overflow-hidden bg-gradient-to-br ${visual.backdropClass} shrink-0 border border-slate-100`}>
                        <img
                          src={visual.imageUrl}
                          alt={item.name}
                          style={visual.imgStyle}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {item.sku} · INR {item.unitPrice.toLocaleString('en-IN')}/unit
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center border border-slate-300 rounded-lg">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                item.productId,
                                item.quantity <= item.minBulkQty ? 0 : item.quantity - 1,
                                isDealerMode
                              )
                            }
                            aria-label="Decrease quantity"
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.productId, item.quantity + 1, isDealerMode)
                            }
                            aria-label="Increase quantity"
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId, isDealerMode)}
                          className="p-2 text-slate-400 hover:text-red-600"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder={isDealerMode ? 'Promo code (e.g. DEALERBULK15)' : 'Promo code (e.g. AQUA10)'}
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 whitespace-nowrap"
                >
                  Apply
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              {firebaseUser && !firebaseUser.emailVerified && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
                  <p className="font-semibold">Email Verification Required Before Ordering</p>
                  <p className="text-amber-800">
                    Click the verification link sent to <span className="font-mono">{firebaseUser.email}</span>, then click Refresh Status.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => resendVerificationEmail()}
                      className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg font-medium hover:bg-amber-100"
                    >
                      Resend Verification Link
                    </button>
                    <button
                      type="button"
                      onClick={() => refreshVerificationStatus()}
                      className="px-3 py-1.5 bg-[#0A1D37] text-white rounded-lg font-semibold hover:bg-[#132B4D]"
                    >
                      I&apos;ve Verified — Refresh Status
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-[#0A1D37]">Delivery Address</h3>
                {savedAddresses.length > 0 && (
                  <div className="space-y-2">
                    {savedAddresses.map((addr) => (
                      <div
                        key={addr.id}
                        className={`flex items-start justify-between gap-2 p-3 border rounded-xl text-xs ${
                          selectedAddressId === addr.id
                            ? 'border-[#0284C7] bg-sky-50/50'
                            : 'border-slate-200'
                        }`}
                      >
                        <label className="flex-1 cursor-pointer min-w-0">
                          <input
                            type="radio"
                            name="addr"
                            checked={selectedAddressId === addr.id}
                            onChange={() => setSelectedAddressId(addr.id)}
                            className="mr-2"
                          />
                          <span className="font-semibold text-slate-900">{addr.recipientName}</span> ({addr.phone}) —{' '}
                          {addr.line1}, {addr.city} {addr.postalCode}
                        </label>
                        {firebaseUser?.emailVerified && (
                          <button
                            type="button"
                            aria-label="Remove saved address"
                            onClick={async () => {
                              try {
                                const next = savedAddresses.filter((a) => a.id !== addr.id);
                                await updateUserAddresses(firebaseUser.uid, next);
                                if (selectedAddressId === addr.id) {
                                  setSelectedAddressId(next[0]?.id || 'new');
                                }
                                showToast('Saved address removed', 'info');
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Unable to remove address', 'error');
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <label className="flex items-center text-xs text-[#0284C7] font-semibold cursor-pointer pt-1">
                      <input
                        type="radio"
                        name="addr"
                        checked={selectedAddressId === 'new'}
                        onChange={() => {
                          setSelectedAddressId('new');
                          setShowMap(true);
                        }}
                        className="mr-2"
                      />
                      Deliver to a new address
                    </label>
                  </div>
                )}

                {selectedAddressId === 'new' && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="Recipient / Business Name"
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Phone Number"
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <input
                      type="text"
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      placeholder="Street Address, Building, Floor"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City"
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        placeholder="State"
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="PIN Code"
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMap((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0284C7] bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      {showMap ? 'Hide OpenStreetMap Picker' : 'Pin & Auto-Fill Address on OpenStreetMap'}
                    </button>
                    {showMap && (
                      <OpenStreetMapPicker
                        latitude={lat}
                        longitude={lng}
                        onLocationChange={({ lat: newLat, lng: newLng, addressLabel, parsed }) => {
                          setLat(newLat);
                          setLng(newLng);
                          if (parsed) {
                            if (parsed.line1) setLine1(parsed.line1);
                            if (parsed.city) setCity(parsed.city);
                            if (parsed.state) setStateName(parsed.state);
                            if (parsed.postalCode) setPostalCode(parsed.postalCode);
                          } else if (addressLabel) {
                            setLine1(addressLabel.slice(0, 140));
                          }
                        }}
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-3 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-[#0A1D37]">Payment Method</h3>
                <label
                  className={`flex items-start gap-2.5 p-3 border rounded-xl cursor-pointer ${
                    paymentMethod === 'razorpay' ? 'border-[#0284C7] bg-sky-50/40' : 'border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">Razorpay Online (UPI, Cards &amp; NetBanking)</p>
                    <p className="text-xs text-slate-500">
                      Instant redirect to Razorpay Checkout with server-side HMAC verification.
                    </p>
                  </div>
                </label>
                <label
                  className={`flex items-start gap-2.5 p-3 border rounded-xl cursor-pointer ${
                    paymentMethod === 'cod' ? 'border-[#0284C7] bg-sky-50/40' : 'border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">Cash on Delivery (COD)</p>
                    <p className="text-xs text-slate-500">
                      Pay at doorstep upon verified installation or delivery inspection.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>

        {items.length > 0 && step !== 'confirmed' && (
          <div className="p-4 sm:p-6 border-t border-slate-200 bg-slate-50 space-y-3 shrink-0">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">INR {subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span className="font-mono tabular-nums">
                  {deliveryFee === 0 ? 'Free' : `INR ${deliveryFee.toLocaleString('en-IN')}`}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#0284C7] font-medium">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono tabular-nums">-INR {discountAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-[#0A1D37] pt-2 border-t border-slate-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">INR {totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => {
                  if (!firebaseUser) {
                    openAuthModal(isDealerMode ? 'dealer' : 'customer');
                    return;
                  }
                  setStep('checkout');
                }}
                className="w-full py-3 bg-[#0A1D37] text-white text-sm font-semibold rounded-xl hover:bg-[#132B4D] transition-colors"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={handleCheckoutSubmit}
                  className="flex-1 py-3 bg-[#0A1D37] text-white text-sm font-semibold rounded-xl hover:bg-[#132B4D] disabled:opacity-60 transition-colors"
                >
                  {placingOrder
                    ? 'Opening Razorpay...'
                    : paymentMethod === 'razorpay'
                    ? `Pay ₹${totalAmount.toLocaleString('en-IN')} via Razorpay`
                    : 'Place COD Order'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
