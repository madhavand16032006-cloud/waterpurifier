import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Briefcase, Minus, PackageCheck, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react-native';
import { ProductVisualFrame, ScreenContainer } from '../../components/MobileUI';
import { useMobileApp } from '../../context/MobileAppContext';
import { MOBILE_COUPONS } from '../../data/catalog';
import {
  auth,
  db,
  ensureMobileUserProfile,
  submitDealerApplication,
  submitMobileOrder,
} from '../../services/firebase';
import {
  authorizeMobileSandboxPayment,
  createMobileRazorpayOrder,
  verifyMobileRazorpayPayment,
} from '../../services/razorpay';
import { SPACING } from '../../theme/tokens';

export const DealerWholesaleScreen: React.FC<{ onBackToCustomer: () => void }> = ({
  onBackToCustomer,
}) => {
  const {
    firebaseUser,
    dealerProfile,
    refreshAuthUser,
    products,
    dealerCart,
    addToDealerCart,
    updateDealerCartQty,
    clearDealerCart,
    darkMode,
    colors,
  } = useMobileApp();

  const [tab, setTab] = useState<'catalog' | 'cart' | 'orders'>('catalog');
  const [search, setSearch] = useState('');

  // Separate Dealer Auth state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [contactName, setContactName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Dealer Partner Onboarding state
  const [businessName, setBusinessName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [applying, setApplying] = useState(false);

  // Dealer Bulk Checkout state
  const [couponInput, setCouponInput] = useState('DEALERBULK15');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [razorpayModal, setRazorpayModal] = useState<{ razorpayOrderId: string; amountInr: number } | null>(null);
  const [dealerOrders, setDealerOrders] = useState<Array<{ id: string; orderNumber: string; totalAmount: number; orderStatus: string; paymentStatus: string }>>([]);

  useEffect(() => {
    if (!firebaseUser) {
      setDealerOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('userId', '==', firebaseUser.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as any)
          .filter((o) => o.orderType === 'dealer')
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setDealerOrders(list);
      },
      () => setDealerOrders([])
    );
  }, [firebaseUser]);

  const handleDealerAuth = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Invalid Credentials', 'Enter dealer email and password (min 6 characters).');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (contactName.trim()) await updateProfile(cred.user, { displayName: contactName.trim() });
        await sendEmailVerification(cred.user);
        await ensureMobileUserProfile(cred.user, 'dealer', contactName.trim());
        Alert.alert('Dealer Account Created', 'Verify your email inbox, then submit your GST dealership profile.');
      }
    } catch (err) {
      Alert.alert('Dealer Auth Failed', err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleApplyDealer = async () => {
    if (!businessName.trim() || !gstNumber.trim() || !contactPerson.trim() || !phone.trim() || !businessAddress.trim()) {
      Alert.alert('Missing Fields', 'Please complete Business Name, GSTIN, Contact Person, Phone, and Address.');
      return;
    }
    setApplying(true);
    try {
      await submitDealerApplication({
        businessName,
        gstNumber,
        contactPerson,
        phone,
        businessAddress,
        city,
        state: stateName,
        postalCode,
      });
      Alert.alert('Application Submitted', 'Your dealership application is pending Admin approval.');
    } catch (err) {
      Alert.alert('Submission Failed', err instanceof Error ? err.message : 'Could not submit application');
    } finally {
      setApplying(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  }, [products, search]);

  const subtotal = dealerCart.reduce((acc, item) => acc + item.product.wholesalePrice * item.quantity, 0);
  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const match = MOBILE_COUPONS.find(
      (c) => c.code === appliedCoupon && (c.applicableRole === 'all' || c.applicableRole === 'dealer')
    );
    if (!match || subtotal < match.minOrderAmount) return 0;
    const raw = match.discountType === 'percentage' ? (subtotal * match.discountValue) / 100 : match.discountValue;
    return Math.min(match.maxDiscount, Math.round(raw));
  }, [appliedCoupon, subtotal]);
  const totalAmount = Math.max(1, subtotal - discountAmount);

  const finalizeDealerOrder = async (paymentInfo?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    paymentVerificationToken: string;
  }) => {
    if (!dealerProfile) return;
    const { orderNumber } = await submitMobileOrder({
      orderType: 'dealer',
      items: dealerCart.map((c) => ({
        productId: c.product.id,
        sku: c.product.sku,
        name: c.product.name,
        quantity: c.quantity,
        unitPrice: c.product.wholesalePrice,
        lineTotal: c.product.wholesalePrice * c.quantity,
      })),
      subtotal,
      deliveryFee: 0,
      discountAmount,
      totalAmount,
      couponCode: appliedCoupon || undefined,
      paymentMethod,
      paymentStatus: paymentInfo ? 'paid' : 'pending',
      razorpayOrderId: paymentInfo?.razorpayOrderId,
      razorpayPaymentId: paymentInfo?.razorpayPaymentId,
      paymentVerificationToken: paymentInfo?.paymentVerificationToken,
      shippingAddress: {
        fullName: dealerProfile.businessName,
        phone: dealerProfile.phone,
        line1: dealerProfile.businessAddress,
        city: dealerProfile.city || 'Dispatch Hub',
        state: dealerProfile.state || 'India',
        postalCode: dealerProfile.postalCode || '560001',
      },
    });
    clearDealerCart();
    setTab('orders');
    Alert.alert('Bulk Order Placed!', `Wholesale Order ${orderNumber} recorded.`);
  };

  const handleBulkCheckout = async () => {
    setSubmittingOrder(true);
    try {
      if (paymentMethod === 'cod') {
        await finalizeDealerOrder();
      } else {
        const orderRes = await createMobileRazorpayOrder(totalAmount, `dlr_${Date.now()}`);
        setRazorpayModal({ razorpayOrderId: orderRes.razorpayOrderId, amountInr: totalAmount });
      }
    } catch (err) {
      Alert.alert('Wholesale Checkout Error', err instanceof Error ? err.message : 'Unable to place bulk order');
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (!firebaseUser) {
    return (
      <ScreenContainer backgroundColor={colors.card}>
        <View style={{ padding: SPACING.md, backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>Dealer B2B Login</Text>
          <Pressable onPress={onBackToCustomer}>
            <Text style={{ color: colors.aqua, fontWeight: '700' }}>Customer App</Text>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
          <View style={{ backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Briefcase color={colors.aqua} size={20} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary }}>Authorized Dealer Access</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['login', 'signup'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setAuthMode(m)}
                  style={{ flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: authMode === m ? colors.aqua : colors.surfaceAlt, alignItems: 'center' }}
                >
                  <Text style={{ fontWeight: '700', color: authMode === m ? '#FFFFFF' : colors.textSecondary }}>
                    {m === 'login' ? 'Dealer Sign In' : 'Dealer Sign Up'}
                  </Text>
                </Pressable>
              ))}
            </View>
            {authMode === 'signup' && (
              <TextInput
                value={contactName}
                onChangeText={setContactName}
                placeholder="Authorized Representative Name"
                placeholderTextColor={colors.textMuted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, color: colors.textPrimary }}
              />
            )}
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Dealer Email"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, color: colors.textPrimary }}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, color: colors.textPrimary }}
            />
            <Pressable
              disabled={authBusy}
              onPress={handleDealerAuth}
              style={{ backgroundColor: colors.aqua, paddingVertical: 13, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                {authBusy ? 'Signing In...' : authMode === 'login' ? 'Sign In to Dealer Portal' : 'Register Dealer Account'}
              </Text>
            </Pressable>
            {authMode === 'login' && (
              <Pressable
                onPress={() => {
                  if (!email.trim()) {
                    Alert.alert('Enter Email', 'Type your dealer email above first, then tap Forgot / Set Password.');
                    return;
                  }
                  sendPasswordResetEmail(auth, email.trim())
                    .then(() => Alert.alert('Password Email Sent', `Check ${email.trim()} to set or reset your password.`))
                    .catch((e) => Alert.alert('Reset Failed', e instanceof Error ? e.message : 'Unable to send reset email'));
                }}
                style={{ alignItems: 'center', paddingVertical: 6 }}
              >
                <Text style={{ color: colors.aqua, fontSize: 12, fontWeight: '600' }}>
                  Forgot Password / Set Password for Google Email?
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </ScreenContainer>
    );
  }

  if (!dealerProfile) {
    return (
      <ScreenContainer backgroundColor={colors.card}>
        <View style={{ padding: SPACING.md, backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>Apply as Authorized Dealer</Text>
          <Pressable onPress={onBackToCustomer}>
            <Text style={{ color: colors.aqua, fontWeight: '700' }}>Customer App</Text>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 10 }}>
          {!firebaseUser.emailVerified && (
            <View style={{ backgroundColor: colors.warningSoft, padding: 12, borderRadius: 10, gap: 8 }}>
              <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 13 }}>
                Verify your email ({firebaseUser.email}) before submitting dealer KYC.
              </Text>
              <Pressable onPress={() => refreshAuthUser()} style={{ backgroundColor: colors.card, padding: 8, borderRadius: 6, alignSelf: 'flex-start' }}>
                <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 12 }}>Refresh Email Status</Text>
              </Pressable>
            </View>
          )}
          <View style={{ backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 10 }}>
            {[
              { val: businessName, set: setBusinessName, ph: 'Registered Business / Firm Name' },
              { val: gstNumber, set: setGstNumber, ph: 'GSTIN Number (e.g. 29ABCDE1234F1Z5)' },
              { val: contactPerson, set: setContactPerson, ph: 'Contact Person Name' },
              { val: phone, set: setPhone, ph: 'Business Phone' },
              { val: businessAddress, set: setBusinessAddress, ph: 'Warehouse / Shop Address' },
              { val: city, set: setCity, ph: 'City' },
              { val: stateName, set: setStateName, ph: 'State' },
              { val: postalCode, set: setPostalCode, ph: 'Pincode' },
            ].map((f, idx) => (
              <TextInput
                key={idx}
                value={f.val}
                onChangeText={f.set}
                placeholder={f.ph}
                placeholderTextColor={colors.textMuted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, color: colors.textPrimary }}
              />
            ))}
            <Pressable
              disabled={applying}
              onPress={handleApplyDealer}
              style={{ backgroundColor: colors.aqua, paddingVertical: 14, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                {applying ? 'Submitting...' : 'Submit Dealer Application'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </ScreenContainer>
    );
  }

  if (dealerProfile.status !== 'approved') {
    return (
      <ScreenContainer backgroundColor={colors.canvas} style={{ justifyContent: 'center', paddingHorizontal: SPACING.lg }}>
        <View style={{ padding: SPACING.lg, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, gap: 12 }}>
          <Text style={{ fontSize: 19, fontWeight: '800', color: colors.navy }}>Dealer Verification Gate</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, lineHeight: 20 }}>
            {dealerProfile.businessName} ({dealerProfile.gstNumber}) — Current Status:{' '}
            <Text style={{ fontWeight: '800', color: colors.warning }}>{dealerProfile.status.toUpperCase()}</Text>.
            {"\n"}Wholesale pricing and bulk MOQ ordering unlock automatically once approved in the Admin Panel.
          </Text>
          <Pressable onPress={onBackToCustomer} style={{ backgroundColor: colors.navy, padding: 14, borderRadius: 10, alignItems: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Return to Customer App</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer backgroundColor={colors.card}>
      <View style={{ padding: SPACING.md, backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.border, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>Dealer B2B Wholesale</Text>
            <Text style={{ fontSize: 12, color: colors.success, fontWeight: '600' }}>
              {dealerProfile.businessName} · Approved Partner
            </Text>
          </View>
          <Pressable onPress={onBackToCustomer}>
            <Text style={{ color: colors.aqua, fontWeight: '700' }}>Exit B2B</Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[
            { key: 'catalog' as const, label: 'Wholesale' },
            { key: 'cart' as const, label: `Bulk Cart (${dealerCart.length})` },
            { key: 'orders' as const, label: `Orders (${dealerOrders.length})` },
          ].map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: 8,
                backgroundColor: tab === t.key ? colors.aqua : colors.surfaceAlt,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: tab === t.key ? '#FFFFFF' : colors.textSecondary }}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {tab === 'catalog' && (
        <View style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: SPACING.md, paddingTop: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10 }}>
              <Search color={colors.textMuted} size={16} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search wholesale SKUs..."
                placeholderTextColor={colors.textMuted}
                style={{ flex: 1, paddingVertical: 8, color: colors.textPrimary }}
              />
            </View>
          </View>
          <FlatList
            data={filteredProducts}
            keyExtractor={(p) => p.id}
            contentContainerStyle={{ padding: SPACING.md, gap: 12 }}
            renderItem={({ item }) => {
              const marginPct = Math.round(((item.retailPrice - item.wholesalePrice) / item.retailPrice) * 100);
              return (
                <View style={{ flexDirection: 'row', gap: 12, padding: 12, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}>
                  <ProductVisualFrame
                    product={item}
                    width={82}
                    height={82}
                    borderRadius={10}
                    darkMode={darkMode}
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {item.sku} · Min MOQ: {item.minBulkQty} · Save {marginPct}%
                    </Text>
                    <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.aqua }}>
                      ₹{item.wholesalePrice.toLocaleString('en-IN')}{' '}
                      <Text style={{ fontSize: 12, color: colors.textMuted, textDecorationLine: 'line-through' }}>
                        ₹{item.retailPrice.toLocaleString('en-IN')}
                      </Text>
                    </Text>
                    <Pressable
                      onPress={() => {
                        addToDealerCart(item, item.minBulkQty);
                        Alert.alert('Bulk MOQ Added', `Added ${item.minBulkQty}x ${item.name} to Bulk Cart.`);
                      }}
                      style={{ alignSelf: 'flex-start', backgroundColor: colors.navy, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, marginTop: 2 }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                        + Add MOQ ({item.minBulkQty})
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
        </View>
      )}

      {tab === 'cart' && (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
          {dealerCart.length === 0 ? (
            <View style={{ padding: 36, alignItems: 'center', gap: 10 }}>
              <ShoppingBag color={colors.textMuted} size={40} />
              <Text style={{ color: colors.textMuted }}>Bulk cart is empty. Add MOQ units from Wholesale catalog.</Text>
            </View>
          ) : (
            <>
              {dealerCart.map((c) => (
                <View key={c.product.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}>
                  <ProductVisualFrame
                    product={c.product}
                    width={54}
                    height={54}
                    borderRadius={8}
                    darkMode={darkMode}
                  />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontWeight: '700', color: colors.textPrimary }}>{c.product.name}</Text>
                    <Text style={{ fontSize: 12, color: colors.aqua, fontWeight: '700' }}>
                      ₹{c.product.wholesalePrice.toLocaleString('en-IN')} × {c.quantity} (MOQ {c.product.minBulkQty})
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Pressable onPress={() => updateDealerCartQty(c.product.id, c.quantity - 1)} style={{ padding: 6, backgroundColor: colors.surfaceAlt, borderRadius: 6 }}>
                      <Minus color={colors.textPrimary} size={14} />
                    </Pressable>
                    <Text style={{ fontWeight: '700', color: colors.textPrimary }}>{c.quantity}</Text>
                    <Pressable onPress={() => updateDealerCartQty(c.product.id, c.quantity + 1)} style={{ padding: 6, backgroundColor: colors.surfaceAlt, borderRadius: 6 }}>
                      <Plus color={colors.textPrimary} size={14} />
                    </Pressable>
                    <Pressable onPress={() => updateDealerCartQty(c.product.id, 0)} style={{ padding: 6 }}>
                      <Trash2 color={colors.danger} size={16} />
                    </Pressable>
                  </View>
                </View>
              ))}

              <View style={{ backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 10 }}>
                <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Wholesale Coupon</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={couponInput}
                    onChangeText={setCouponInput}
                    placeholder="DEALERBULK15"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 9, color: colors.textPrimary }}
                  />
                  <Pressable
                    onPress={() => {
                      const code = couponInput.trim().toUpperCase();
                      if (code === 'DEALERBULK15' && subtotal >= 50000) {
                        setAppliedCoupon(code);
                        Alert.alert('Bulk Coupon Applied', '15% wholesale discount unlocked!');
                      } else {
                        Alert.alert('Coupon Requirements', 'DEALERBULK15 requires Rs 50,000+ wholesale subtotal.');
                      }
                    }}
                    style={{ backgroundColor: colors.navy, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 8 }}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Apply</Text>
                  </Pressable>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {(['razorpay', 'cod'] as const).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setPaymentMethod(m)}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: paymentMethod === m ? colors.aqua : colors.border,
                        backgroundColor: paymentMethod === m ? colors.aquaSoft : colors.surfaceAlt,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: paymentMethod === m ? colors.aqua : colors.textSecondary }}>
                        {m === 'razorpay' ? 'Razorpay Test B2B' : 'Credit / Dispatch COD'}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.navy }}>
                  Net Bulk Payable: ₹{totalAmount.toLocaleString('en-IN')}
                </Text>

                <Pressable
                  disabled={submittingOrder}
                  onPress={handleBulkCheckout}
                  style={{ backgroundColor: colors.aqua, paddingVertical: 14, borderRadius: 10, alignItems: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                    {submittingOrder ? 'Placing Bulk Order...' : 'Submit Wholesale Bulk Order'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      )}

      {tab === 'orders' && (
        <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
          {dealerOrders.length === 0 ? (
            <View style={{ padding: 36, alignItems: 'center', gap: 10 }}>
              <PackageCheck color={colors.textMuted} size={40} />
              <Text style={{ color: colors.textMuted }}>No wholesale bulk orders placed yet.</Text>
            </View>
          ) : (
            dealerOrders.map((o) => (
              <View key={o.id} style={{ padding: 14, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 6 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>{o.orderNumber}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  Status: {o.orderStatus.toUpperCase()} · Payment: {o.paymentStatus.toUpperCase()}
                </Text>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.aqua }}>
                  ₹{o.totalAmount.toLocaleString('en-IN')}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      )}
      </View>

      <Modal visible={Boolean(razorpayModal)} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>Razorpay B2B Test Mode</Text>
            <Text style={{ color: colors.textSecondary }}>
              Order {razorpayModal?.razorpayOrderId} · ₹{razorpayModal?.amountInr.toLocaleString('en-IN')}
            </Text>
            <Pressable
              onPress={async () => {
                if (!razorpayModal) return;
                const authRes = await authorizeMobileSandboxPayment(razorpayModal.razorpayOrderId, 'success');
                const verified = await verifyMobileRazorpayPayment(authRes);
                setRazorpayModal(null);
                await finalizeDealerOrder({
                  razorpayOrderId: verified.razorpayOrderId,
                  razorpayPaymentId: verified.razorpayPaymentId,
                  paymentVerificationToken: verified.paymentVerificationToken,
                });
              }}
              style={{ backgroundColor: colors.success, paddingVertical: 14, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Authorize Bulk Payment</Text>
            </Pressable>
            <Pressable onPress={() => setRazorpayModal(null)} style={{ alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ color: colors.textMuted }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};
