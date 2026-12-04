import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { Briefcase, Eye, EyeOff, Minus, PackageCheck, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react-native';
import { ProductVisualFrame, ScreenContainer } from '../../components/MobileUI';
import {
  RazorpayCheckoutModal,
  type MobileRazorpaySession,
} from '../../components/RazorpayCheckoutModal';
import { useMobileApp } from '../../context/MobileAppContext';
import {
  auth,
  db,
  ensureMobileUserProfile,
  formatMobileAuthError,
  submitDealerApplication,
  submitMobileOrder,
} from '../../services/firebase';
import { createMobileRazorpayOrder } from '../../services/razorpay';
import { SPACING } from '../../theme/tokens';

export const DealerWholesaleScreen: React.FC<{ onBackToCustomer: () => void }> = ({
  onBackToCustomer,
}) => {
  const {
    firebaseUser,
    dealerProfile,
    refreshAuthUser,
    products,
    banners,
    coupons,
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
  const [showPassword, setShowPassword] = useState(false);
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
  const [razorpayModal, setRazorpayModal] = useState<MobileRazorpaySession | null>(null);
  const [dealerOrders, setDealerOrders] = useState<
    Array<{
      id: string;
      orderNumber: string;
      totalAmount: number;
      orderStatus: string;
      paymentStatus: string;
      paymentMethod?: string;
      trackingNote?: string;
      items?: Array<{ productId?: string; name: string; quantity: number; lineTotal?: number }>;
      shippingAddress?: { city?: string };
    }>
  >([]);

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
      Alert.alert('Dealer Auth Failed', formatMobileAuthError(err));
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

  const dealerBanners = useMemo(
    () => banners.filter((b) => b.isActive !== false && (b.audience === 'all' || b.audience === 'dealer')),
    [banners]
  );

  const dealerCoupons = useMemo(
    () =>
      coupons.filter(
        (c) =>
          (c as { isActive?: boolean }).isActive !== false &&
          (c.applicableRole === 'all' || c.applicableRole === 'dealer')
      ),
    [coupons]
  );

  const subtotal = dealerCart.reduce((acc, item) => acc + item.product.wholesalePrice * item.quantity, 0);
  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const match = dealerCoupons.find((c) => c.code === appliedCoupon);
    if (!match || subtotal < match.minOrderAmount) return 0;
    const raw = match.discountType === 'percentage' ? (subtotal * match.discountValue) / 100 : match.discountValue;
    const capped = match.maxDiscount && match.maxDiscount > 0 ? Math.min(match.maxDiscount, Math.round(raw)) : Math.round(raw);
    return capped;
  }, [appliedCoupon, dealerCoupons, subtotal]);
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
        setRazorpayModal({ ...orderRes, amountInr: totalAmount });
      }
    } catch (err) {
      Alert.alert('Wholesale Checkout Error', err instanceof Error ? err.message : 'Unable to place bulk order');
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (!firebaseUser) {
    return (
      <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
        <View style={{ padding: SPACING.md, backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>Dealer B2B Login</Text>
          <Pressable onPress={onBackToCustomer} style={{ paddingVertical: 6, paddingHorizontal: 8 }}>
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
                  style={{ flex: 1, paddingVertical: 10, borderRadius: 9, backgroundColor: authMode === m ? colors.aqua : colors.surfaceAlt, alignItems: 'center' }}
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
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
              />
            )}
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Dealer Email"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 9,
                paddingRight: 8,
              }}
            >
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                style={{ flex: 1, padding: 11, color: colors.textPrimary }}
              />
              <Pressable onPress={() => setShowPassword((s) => !s)} style={{ padding: 8 }}>
                {showPassword ? <EyeOff color={colors.textMuted} size={18} /> : <Eye color={colors.textMuted} size={18} />}
              </Pressable>
            </View>
            <Pressable
              disabled={authBusy}
              onPress={handleDealerAuth}
              style={{ backgroundColor: colors.aqua, paddingVertical: 14, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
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
      <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
        <View style={{ padding: SPACING.md, backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>Apply as Authorized Dealer</Text>
          <Pressable onPress={onBackToCustomer} style={{ paddingVertical: 6, paddingHorizontal: 8 }}>
            <Text style={{ color: colors.aqua, fontWeight: '700' }}>Customer App</Text>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 10, paddingBottom: 28 }}>
          {!firebaseUser.emailVerified && (
            <View style={{ backgroundColor: colors.warningSoft, padding: 12, borderRadius: 10, gap: 8 }}>
              <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 13 }}>
                Verify your email ({firebaseUser.email}) before submitting dealer KYC.
              </Text>
              <Pressable onPress={() => refreshAuthUser()} style={{ backgroundColor: colors.card, padding: 9, borderRadius: 7, alignSelf: 'flex-start' }}>
                <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 12 }}>Refresh Email Status</Text>
              </Pressable>
            </View>
          )}
          <View style={{ backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 10 }}>
            <TextInput
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="Registered Business / Firm Name"
              placeholderTextColor={colors.textMuted}
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
            />
            <TextInput
              value={gstNumber}
              onChangeText={setGstNumber}
              placeholder="GSTIN Number (e.g. 29ABCDE1234F1Z5)"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
            />
            <TextInput
              value={contactPerson}
              onChangeText={setContactPerson}
              placeholder="Contact Person Name"
              placeholderTextColor={colors.textMuted}
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
            />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Business Phone"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
            />
            <TextInput
              value={businessAddress}
              onChangeText={setBusinessAddress}
              placeholder="Warehouse / Shop Address"
              placeholderTextColor={colors.textMuted}
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="City"
                placeholderTextColor={colors.textMuted}
                style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
              />
              <TextInput
                value={stateName}
                onChangeText={setStateName}
                placeholder="State"
                placeholderTextColor={colors.textMuted}
                style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
              />
            </View>
            <TextInput
              value={postalCode}
              onChangeText={setPostalCode}
              placeholder="Pincode"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, color: colors.textPrimary }}
            />
            <Pressable
              disabled={applying}
              onPress={handleApplyDealer}
              style={{ backgroundColor: colors.aqua, paddingVertical: 14, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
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
          <Pressable
            onPress={() => {
              refreshAuthUser()
                .then(() =>
                  Alert.alert(
                    'Status Checked',
                    `Current status: ${dealerProfile.status.toUpperCase()}. Wholesale unlocks automatically once Admin approves your application.`
                  )
                )
                .catch(() => undefined);
            }}
            style={{ backgroundColor: colors.aqua, padding: 14, borderRadius: 10, alignItems: 'center' }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Refresh Approval Status</Text>
          </Pressable>
          <Pressable onPress={onBackToCustomer} style={{ backgroundColor: colors.navy, padding: 14, borderRadius: 10, alignItems: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Return to Customer App</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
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
            ListHeaderComponent={
              dealerBanners.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 4 }}>
                  {dealerBanners.map((b) => (
                    <View
                      key={b.id}
                      style={{
                        width: 270,
                        backgroundColor: '#0B1F3A',
                        borderRadius: 12,
                        padding: 12,
                        gap: 4,
                        borderWidth: 1,
                        borderColor: '#1E3A5F',
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }} numberOfLines={1}>
                        {b.title}
                      </Text>
                      {b.subtitle ? (
                        <Text style={{ color: '#CBD5E1', fontSize: 12 }} numberOfLines={2}>
                          {b.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </ScrollView>
              ) : null
            }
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
                <View key={c.product.id} style={{ padding: 12, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <ProductVisualFrame
                      product={c.product}
                      width={58}
                      height={58}
                      borderRadius={8}
                      darkMode={darkMode}
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text numberOfLines={2} style={{ fontWeight: '700', color: colors.textPrimary, fontSize: 14 }}>{c.product.name}</Text>
                      <Text style={{ fontSize: 12, color: colors.aqua, fontWeight: '700' }}>
                        ₹{c.product.wholesalePrice.toLocaleString('en-IN')} × {c.quantity} (MOQ {c.product.minBulkQty})
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Pressable onPress={() => updateDealerCartQty(c.product.id, c.quantity - 1)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
                        <Minus color={colors.textPrimary} size={16} />
                      </Pressable>
                      <Text style={{ fontWeight: '800', color: colors.textPrimary, fontSize: 15 }}>{c.quantity}</Text>
                      <Pressable onPress={() => updateDealerCartQty(c.product.id, c.quantity + 1)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
                        <Plus color={colors.textPrimary} size={16} />
                      </Pressable>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Text style={{ fontWeight: '800', color: colors.navy, fontSize: 15 }}>
                        ₹{(c.product.wholesalePrice * c.quantity).toLocaleString('en-IN')}
                      </Text>
                      <Pressable onPress={() => updateDealerCartQty(c.product.id, 0)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, borderRadius: 8 }}>
                        <Trash2 color={colors.danger} size={16} />
                      </Pressable>
                    </View>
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
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 10, color: colors.textPrimary }}
                  />
                  <Pressable
                    onPress={() => {
                      const code = couponInput.trim().toUpperCase();
                      const match = dealerCoupons.find((c) => c.code === code);
                      if (!match) {
                        const list = dealerCoupons.map((c) => c.code).join(', ');
                        Alert.alert('Invalid Coupon', list ? `Active B2B coupons: ${list}` : 'No active B2B coupon matches.');
                        return;
                      }
                      if (subtotal < match.minOrderAmount) {
                        Alert.alert(
                          'Coupon Requirements',
                          `${code} requires Rs ${match.minOrderAmount.toLocaleString('en-IN')}+ wholesale subtotal.`
                        );
                        return;
                      }
                      setAppliedCoupon(code);
                      Alert.alert('Bulk Coupon Applied', `${code} wholesale discount unlocked!`);
                    }}
                    style={{ backgroundColor: colors.navy, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 9 }}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Apply</Text>
                  </Pressable>
                </View>
                {dealerCoupons.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {dealerCoupons.map((c) => (
                      <Pressable
                        key={c.code}
                        onPress={() => setCouponInput(c.code)}
                        style={{
                          backgroundColor: appliedCoupon === c.code ? colors.aquaSoft : colors.surfaceAlt,
                          borderWidth: 1,
                          borderColor: appliedCoupon === c.code ? colors.aqua : colors.border,
                          borderRadius: 7,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: appliedCoupon === c.code ? colors.aqua : colors.textSecondary }}>
                          {c.code} · {c.discountType === 'percentage' ? `${c.discountValue}% off` : `₹${c.discountValue} off`}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {(['razorpay', 'cod'] as const).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setPaymentMethod(m)}
                      style={{
                        flex: 1,
                        paddingVertical: 11,
                        paddingHorizontal: 8,
                        borderRadius: 9,
                        borderWidth: 1.5,
                        borderColor: paymentMethod === m ? colors.aqua : colors.border,
                        backgroundColor: paymentMethod === m ? colors.aquaSoft : colors.surfaceAlt,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: paymentMethod === m ? colors.aqua : colors.textSecondary, textAlign: 'center' }}>
                        {m === 'razorpay' ? 'Razorpay B2B (UPI / Cards)' : 'Credit / Dispatch COD'}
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
                  style={{ backgroundColor: colors.aqua, paddingVertical: 15, borderRadius: 10, alignItems: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>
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
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>{o.orderNumber}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.aqua }}>{o.orderStatus.toUpperCase()}</Text>
                </View>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  Payment: {(o.paymentMethod || 'razorpay').toUpperCase()} ({o.paymentStatus.toUpperCase()})
                  {o.shippingAddress?.city ? ` · ${o.shippingAddress.city}` : ''}
                </Text>
                {Array.isArray(o.items) && o.items.length > 0 && (
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    {o.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}
                  </Text>
                )}
                {o.trackingNote ? (
                  <Text style={{ fontSize: 11, color: colors.aqua, fontWeight: '600' }}>Update: {o.trackingNote}</Text>
                ) : null}
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.navy }}>
                  ₹{o.totalAmount.toLocaleString('en-IN')}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      )}
      </View>

      <RazorpayCheckoutModal
        session={razorpayModal}
        title="Razorpay B2B Checkout"
        customerName={dealerProfile?.businessName || 'Authorized Dealer'}
        customerEmail={firebaseUser?.email || ''}
        customerPhone={dealerProfile?.phone || ''}
        onVerified={async (verified) => {
          setRazorpayModal(null);
          try {
            await finalizeDealerOrder(verified);
          } catch (err) {
            Alert.alert('Wholesale Order Error', err instanceof Error ? err.message : 'Unable to save order');
          }
        }}
        onFailed={(msg) => {
          setRazorpayModal(null);
          Alert.alert('Payment Declined', msg);
        }}
        onClose={() => setRazorpayModal(null)}
      />
    </ScreenContainer>
  );
};
