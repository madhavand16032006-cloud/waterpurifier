import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProductVisualFrame, ScreenContainer } from '../../components/MobileUI';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';
import {
  Bell,
  Briefcase,
  CheckCircle2,
  Droplets,
  Gift,
  MapPin,
  Minus,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Sun,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react-native';
import { useMobileApp } from '../../context/MobileAppContext';
import {
  MOBILE_CATEGORIES,
  MOBILE_COUPONS,
  resolveMobileProductGallery,
  type MobileProduct,
} from '../../data/catalog';
import {
  auth,
  cancelMobileOrder,
  db,
  ensureMobileUserProfile,
  submitMobileOrder,
  submitMobileServiceBooking,
} from '../../services/firebase';
import {
  authorizeMobileSandboxPayment,
  createMobileRazorpayOrder,
  verifyMobileRazorpayPayment,
} from '../../services/razorpay';
import { SPACING } from '../../theme/tokens';

export type { MobileProduct };

export const OnboardingScreen: React.FC<{
  onContinueCustomer: () => void;
  onContinueDealer: () => void;
}> = ({ onContinueCustomer, onContinueDealer }) => (
  <ScreenContainer backgroundColor="#0B1F3A" style={onboardingStyles.container}>
    <View style={onboardingStyles.body}>
      <View style={onboardingStyles.badge}>
        <Droplets color="#38BDF8" size={20} />
        <Text style={onboardingStyles.brandMark}>AquaPure Commerce</Text>
      </View>
      <Text style={onboardingStyles.title}>
        Precision Water Purification for Homes & Enterprises
      </Text>
      <Text style={onboardingStyles.subtitle}>
        Explore 52+ RO, UV-C, commercial systems, and OEM cartridges with OpenStreetMap service dispatch, Razorpay checkout, and B2B dealer wholesale pricing.
      </Text>
      <View style={onboardingStyles.actions}>
        <Pressable style={onboardingStyles.primaryBtn} onPress={onContinueCustomer}>
          <Text style={onboardingStyles.primaryBtnText}>Enter Customer Store</Text>
        </Pressable>
        <Pressable style={onboardingStyles.dealerBtn} onPress={onContinueDealer}>
          <Briefcase color="#38BDF8" size={18} />
          <Text style={onboardingStyles.dealerBtnText}>Dealer Wholesale Login</Text>
        </Pressable>
      </View>
    </View>
  </ScreenContainer>
);

const onboardingStyles = StyleSheet.create({
  container: { justifyContent: 'center', paddingHorizontal: SPACING.lg },
  body: { gap: 18 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { color: '#38BDF8', fontSize: 18, fontWeight: '700' },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', lineHeight: 35 },
  subtitle: { color: '#CBD5E1', fontSize: 15, lineHeight: 22 },
  actions: { gap: 12, marginTop: 8 },
  primaryBtn: { backgroundColor: '#0284C7', paddingVertical: 15, borderRadius: 12, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  dealerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16335C',
    borderWidth: 1,
    borderColor: '#38BDF8',
    paddingVertical: 14,
    borderRadius: 12,
  },
  dealerBtnText: { color: '#E0F2FE', fontWeight: '600', fontSize: 15 },
});

export const CustomerHomeScreen: React.FC<{ onGoToCart: () => void }> = ({ onGoToCart }) => {
  const { products, catalogLoading, addToCustomerCart, customerCart, colors, darkMode, toggleDarkMode } =
    useMobileApp();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeProduct, setActiveProduct] = useState<MobileProduct | null>(null);
  const [detailPhotoIdx, setDetailPhotoIdx] = useState(0);
  const [detailQty, setDetailQty] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const showAddedToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2400);
  };

  const cartCount = customerCart.reduce((acc, item) => acc + item.quantity, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = selectedCategory === 'all' || p.categoryId === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedCategory]);

  const openDetail = (p: MobileProduct) => {
    setActiveProduct(p);
    setDetailPhotoIdx(0);
    setDetailQty(1);
  };

  const activeGallery = activeProduct ? resolveMobileProductGallery(activeProduct) : [];

  return (
    <ScreenContainer backgroundColor={colors.card} forTab>
      <View
        style={{
          backgroundColor: colors.card,
          paddingHorizontal: SPACING.md,
          paddingTop: 10,
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderColor: colors.border,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.navy }}>AquaPure Store</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {filtered.length} of {products.length} purifiers & OEM spares
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Pressable
              onPress={toggleDarkMode}
              style={{
                padding: 9,
                borderRadius: 10,
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              {darkMode ? <Sun color={colors.warning} size={18} /> : <Moon color={colors.textPrimary} size={18} />}
            </Pressable>
            <Pressable
              onPress={onGoToCart}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 10,
                backgroundColor: colors.aquaSoft,
              }}
            >
              <ShoppingCart color={colors.aqua} size={18} />
              <Text style={{ fontWeight: '700', color: colors.aqua, fontSize: 13 }}>{cartCount}</Text>
            </Pressable>
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 10,
            paddingHorizontal: 10,
          }}
        >
          <Search color={colors.textMuted} size={17} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search RO, UV-C, dispensers, SKUs..."
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, paddingVertical: 9, fontSize: 14, color: colors.textPrimary }}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <X color={colors.textMuted} size={17} />
            </Pressable>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {MOBILE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 8,
                  backgroundColor: active ? colors.aqua : colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: active ? colors.aqua : colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: active ? '#FFFFFF' : colors.textSecondary,
                  }}
                >
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {catalogLoading && products.length === 0 ? (
          <ActivityIndicator size="large" color={colors.aqua} style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: SPACING.md, gap: 12, paddingBottom: toastMsg ? 76 : SPACING.md }}
            ListEmptyComponent={
              <View style={{ padding: 32, alignItems: 'center' }}>
                <Text style={{ color: colors.textMuted, fontSize: 14 }}>No matching products found.</Text>
              </View>
            }
            renderItem={({ item }) => {
              const highlightSpec =
                item.specifications?.flowRate || item.specifications?.storageCapacity || item.categoryName;
              return (
                <Pressable
                  onPress={() => openDetail(item)}
                  style={{
                    flexDirection: 'row',
                    gap: 12,
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 14,
                    padding: 12,
                  }}
                >
                  <ProductVisualFrame
                    product={item}
                    width={96}
                    height={96}
                    borderRadius={11}
                    darkMode={darkMode}
                  />
                  <View style={{ flex: 1, justifyContent: 'space-between', gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Text style={{ fontSize: 11, color: colors.aqua, fontWeight: '700' }}>
                          {item.sku}
                        </Text>
                        {highlightSpec ? (
                          <View
                            style={{
                              backgroundColor: colors.surfaceAlt,
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 5,
                            }}
                          >
                            <Text numberOfLines={1} style={{ fontSize: 10, color: colors.textSecondary, fontWeight: '600' }}>
                              {highlightSpec}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Star color="#F59E0B" fill="#F59E0B" size={12} />
                        <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                          {item.rating?.toFixed(1) || '4.7'}
                        </Text>
                      </View>
                    </View>

                    <Text
                      numberOfLines={2}
                      style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary, lineHeight: 19 }}
                    >
                      {item.name}
                    </Text>

                    <Text numberOfLines={1} style={{ fontSize: 11, color: colors.textMuted }}>
                      {item.specifications?.purificationStages ? `${item.specifications.purificationStages} · ` : ''}
                      {item.warrantyMonths} mo warranty
                    </Text>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.navy }}>
                        ₹{item.retailPrice.toLocaleString('en-IN')}
                      </Text>
                      <Pressable
                        onPress={() => {
                          addToCustomerCart(item, 1);
                          showAddedToast(`Added ${item.sku} to cart`);
                        }}
                        style={{
                          backgroundColor: colors.aqua,
                          paddingHorizontal: 13,
                          paddingVertical: 7,
                          borderRadius: 8,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>+ Add</Text>
                      </Pressable>
                    </View>
                  </View>
                </Pressable>
              );
            }}
          />
        )}

        {toastMsg ? (
          <Pressable
            onPress={onGoToCart}
            style={{
              position: 'absolute',
              left: SPACING.md,
              right: SPACING.md,
              bottom: 12,
              backgroundColor: '#0B1F3A',
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              elevation: 4,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <CheckCircle2 color="#2DD4BF" size={18} />
              <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600', flex: 1 }}>
                {toastMsg}
              </Text>
            </View>
            <Text style={{ color: '#38BDF8', fontSize: 13, fontWeight: '700' }}>View Cart →</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Product Detail Modal + Image Lightbox */}
      <Modal visible={Boolean(activeProduct)} animationType="slide" onRequestClose={() => setActiveProduct(null)}>
        <SafeAreaProvider>
          {activeProduct && (
            <ScreenContainer backgroundColor={colors.card} insideModal>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: SPACING.md,
                backgroundColor: colors.card,
                borderBottomWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.textPrimary }} numberOfLines={1}>
                {activeProduct.sku} · Details
              </Text>
              <Pressable onPress={() => setActiveProduct(null)} style={{ padding: 4 }}>
                <X color={colors.textPrimary} size={22} />
              </Pressable>
            </View>

            <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 16 }}>
              <Pressable onPress={() => { setLightboxZoomed(false); setLightboxOpen(true); }}>
                <ProductVisualFrame
                  product={activeProduct}
                  height={260}
                  borderRadius={14}
                  darkMode={darkMode}
                  photoIndex={detailPhotoIdx}
                />
                <View
                  style={{
                    position: 'absolute',
                    right: 12,
                    bottom: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 8,
                  }}
                >
                  <ZoomIn color="#FFFFFF" size={14} />
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '600' }}>Tap to Zoom</Text>
                </View>
              </Pressable>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                {activeGallery.map((_, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => setDetailPhotoIdx(idx)}
                    style={{
                      borderWidth: 2,
                      borderColor: detailPhotoIdx === idx ? colors.aqua : colors.border,
                      borderRadius: 10,
                      overflow: 'hidden',
                    }}
                  >
                    <ProductVisualFrame
                      product={activeProduct}
                      width={68}
                      height={68}
                      borderRadius={8}
                      darkMode={darkMode}
                      photoIndex={idx}
                    />
                  </Pressable>
                ))}
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, color: colors.aqua, fontWeight: '700' }}>
                  {activeProduct.categoryName}
                </Text>
                <Text style={{ fontSize: 21, fontWeight: '800', color: colors.textPrimary }}>
                  {activeProduct.name}
                </Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: colors.navy }}>
                  ₹{activeProduct.retailPrice.toLocaleString('en-IN')}
                </Text>
                <Text style={{ fontSize: 14, color: colors.textSecondary, lineHeight: 20, marginTop: 4 }}>
                  {activeProduct.description}
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 12,
                  padding: 14,
                  gap: 8,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}>
                  Technical Specifications
                </Text>
                {Object.entries(activeProduct.specifications || {}).map(([key, val]) => (
                  <View
                    key={key}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      paddingVertical: 5,
                      borderBottomWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }}>
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textPrimary, flex: 1, textAlign: 'right' }}>
                      {val}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: SPACING.md,
                backgroundColor: colors.card,
                borderTopWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 10,
                }}
              >
                <Pressable onPress={() => setDetailQty((q) => Math.max(1, q - 1))} style={{ padding: 10 }}>
                  <Minus color={colors.textPrimary} size={16} />
                </Pressable>
                <Text style={{ paddingHorizontal: 10, fontWeight: '700', color: colors.textPrimary }}>
                  {detailQty}
                </Text>
                <Pressable onPress={() => setDetailQty((q) => q + 1)} style={{ padding: 10 }}>
                  <Plus color={colors.textPrimary} size={16} />
                </Pressable>
              </View>
              <Pressable
                onPress={() => {
                  addToCustomerCart(activeProduct, detailQty);
                  showAddedToast(`Added ${detailQty}x ${activeProduct.sku} to cart`);
                  setActiveProduct(null);
                }}
                style={{
                  flex: 1,
                  backgroundColor: colors.aqua,
                  paddingVertical: 14,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
                  Add to Cart · ₹{(activeProduct.retailPrice * detailQty).toLocaleString('en-IN')}
                </Text>
              </Pressable>
            </View>
          </ScreenContainer>
        )}
        </SafeAreaProvider>
      </Modal>

      {/* Lightbox Image Zoom Modal */}
      <Modal visible={lightboxOpen} transparent animationType="fade" onRequestClose={() => setLightboxOpen(false)}>
        <SafeAreaProvider>
          <ScreenContainer backgroundColor="#020617" insideModal>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 }}>
              <Pressable
                onPress={() => setLightboxZoomed((z) => !z)}
                style={{ backgroundColor: '#1E293B', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                  {lightboxZoomed ? 'Reset 1x View' : 'Zoom 2x Inspect'}
                </Text>
              </Pressable>
              <Pressable onPress={() => setLightboxOpen(false)} style={{ padding: 8 }}>
                <X color="#FFFFFF" size={24} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}
              maximumZoomScale={3}
              minimumZoomScale={1}
              horizontal={lightboxZoomed}
            >
              {activeProduct && (
                <Image
                  source={activeGallery[detailPhotoIdx] || activeGallery[0]}
                  style={{
                    width: lightboxZoomed ? 640 : 340,
                    height: lightboxZoomed ? 640 : 340,
                  }}
                  resizeMode="contain"
                />
              )}
            </ScrollView>
          </ScreenContainer>
        </SafeAreaProvider>
      </Modal>
    </ScreenContainer>
  );
};

export const CustomerCartScreen: React.FC<{ onOrderSuccess: () => void; onGoStore: () => void }> = ({
  onOrderSuccess,
  onGoStore,
}) => {
  const {
    customerCart,
    updateCustomerCartQty,
    clearCustomerCart,
    appliedReferral,
    firebaseUser,
    userProfile,
    refreshAuthUser,
    darkMode,
    colors,
  } = useMobileApp();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [fullName, setFullName] = useState(userProfile?.displayName || firebaseUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  useEffect(() => {
    const candidate = userProfile?.displayName || firebaseUser?.displayName || '';
    if (candidate && !fullName.trim()) {
      setFullName(candidate);
    }
  }, [userProfile?.displayName, firebaseUser?.displayName, fullName]);

  const [razorpayModal, setRazorpayModal] = useState<{
    razorpayOrderId: string;
    amountInr: number;
    mode: string;
  } | null>(null);

  const subtotal = customerCart.reduce((sum, item) => sum + item.product.retailPrice * item.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 5000 ? 0 : 199;

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const match = MOBILE_COUPONS.find(
      (c) => c.code === appliedCoupon && (c.applicableRole === 'all' || c.applicableRole === 'customer')
    );
    if (!match || subtotal < match.minOrderAmount) return 0;
    const raw = match.discountType === 'percentage' ? (subtotal * match.discountValue) / 100 : match.discountValue;
    return Math.min(match.maxDiscount, Math.round(raw));
  }, [appliedCoupon, subtotal]);

  const referralDiscount = appliedReferral && subtotal >= 1000 ? 250 : 0;
  const discountAmount = couponDiscount + referralDiscount;
  const totalAmount = Math.max(1, subtotal + deliveryFee - discountAmount);

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const match = MOBILE_COUPONS.find(
      (c) => c.code === code && (c.applicableRole === 'all' || c.applicableRole === 'customer')
    );
    if (!match) {
      Alert.alert('Invalid Coupon', 'Try AQUA10 (10% off above Rs 2,000) or PURE500 (Rs 500 off above Rs 5,000).');
      return;
    }
    if (subtotal < match.minOrderAmount) {
      Alert.alert('Minimum Order Not Met', `${code} requires at least Rs ${match.minOrderAmount}.`);
      return;
    }
    setAppliedCoupon(code);
    Alert.alert('Coupon Applied', `${code} discount activated!`);
  };

  const validateCheckout = (): boolean => {
    setCheckoutError('');
    if (!firebaseUser) {
      const msg = 'Please sign in from the Account tab to place an order.';
      setCheckoutError(msg);
      Alert.alert('Sign In Required', msg);
      return false;
    }
    if (!firebaseUser.emailVerified) {
      const msg = 'Please verify your email link and tap "I Verified — Refresh" above.';
      setCheckoutError(msg);
      Alert.alert('Verify Email First', msg);
      return false;
    }
    if (!fullName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !postalCode.trim()) {
      const msg = 'Please enter Full Name, Phone, Street Address, City, and Pincode.';
      setCheckoutError(msg);
      Alert.alert('Missing Address', msg);
      return false;
    }
    return true;
  };

  const finalizeOrderInFirestore = async (paymentInfo?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    paymentVerificationToken: string;
  }) => {
    const { orderNumber } = await submitMobileOrder({
      orderType: 'customer',
      items: customerCart.map((c) => ({
        productId: c.product.id,
        sku: c.product.sku,
        name: c.product.name,
        quantity: c.quantity,
        unitPrice: c.product.retailPrice,
        lineTotal: c.product.retailPrice * c.quantity,
      })),
      subtotal,
      deliveryFee,
      discountAmount,
      totalAmount,
      couponCode: appliedCoupon || undefined,
      paymentMethod,
      paymentStatus: paymentInfo ? 'paid' : 'pending',
      razorpayOrderId: paymentInfo?.razorpayOrderId,
      razorpayPaymentId: paymentInfo?.razorpayPaymentId,
      paymentVerificationToken: paymentInfo?.paymentVerificationToken,
      shippingAddress: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        city: city.trim(),
        state: stateName.trim() || 'India',
        postalCode: postalCode.trim(),
      },
    });
    setCheckoutError('');
    clearCustomerCart();
    Alert.alert('Order Confirmed!', `Order ${orderNumber} placed successfully.`);
    onOrderSuccess();
  };

  const handleCheckout = async () => {
    if (!validateCheckout()) return;
    setSubmitting(true);
    setCheckoutError('');
    try {
      if (paymentMethod === 'cod') {
        await finalizeOrderInFirestore();
      } else {
        const orderRes = await createMobileRazorpayOrder(totalAmount, `mob_${Date.now()}`);
        setRazorpayModal({
          razorpayOrderId: orderRes.razorpayOrderId,
          amountInr: totalAmount,
          mode: orderRes.mode,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete checkout';
      setCheckoutError(msg);
      Alert.alert('Checkout Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRazorpayAuthorize = async (outcome: 'success' | 'failure') => {
    if (!razorpayModal) return;
    setSubmitting(true);
    setCheckoutError('');
    try {
      const authRes = await authorizeMobileSandboxPayment(razorpayModal.razorpayOrderId, outcome);
      const verified = await verifyMobileRazorpayPayment(authRes);
      setRazorpayModal(null);
      await finalizeOrderInFirestore({
        razorpayOrderId: verified.razorpayOrderId,
        razorpayPaymentId: verified.razorpayPaymentId,
        paymentVerificationToken: verified.paymentVerificationToken,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment failed';
      setCheckoutError(msg);
      Alert.alert('Payment Declined', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer backgroundColor={colors.card} forTab>
      <View
        style={{
          backgroundColor: colors.card,
          padding: SPACING.md,
          borderBottomWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '800', color: colors.navy }}>Cart & Checkout</Text>
      </View>

      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {customerCart.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 14 }}>
            <ShoppingCart color={colors.textMuted} size={44} />
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary }}>Your cart is empty</Text>
            <Pressable
              onPress={onGoStore}
              style={{ backgroundColor: colors.aqua, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Browse 52+ Products</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: SPACING.md, gap: 14 }}>
          {!firebaseUser ? (
            <View style={{ backgroundColor: colors.warningSoft, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.warning }}>
              <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 13 }}>
                Sign in required: open the Account tab to sign in before placing a COD or Razorpay order.
              </Text>
            </View>
          ) : !firebaseUser.emailVerified ? (
            <View style={{ backgroundColor: colors.warningSoft, borderRadius: 12, padding: 12, gap: 8, borderWidth: 1, borderColor: colors.warning }}>
              <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 13 }}>
                Verify your email ({firebaseUser.email}) to unlock COD & Razorpay checkout.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() =>
                    sendEmailVerification(firebaseUser)
                      .then(() => Alert.alert('Verification Sent', `Check ${firebaseUser.email} inbox/spam.`))
                      .catch((e) => Alert.alert('Error', e.message))
                  }
                  style={{ flex: 1, backgroundColor: colors.card, paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12 }}>Resend Link</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    refreshAuthUser()
                      .then(() => Alert.alert('Status Updated', auth.currentUser?.emailVerified ? 'Email verified! Ready to checkout.' : 'Still awaiting click on verification link.'))
                      .catch((e) => Alert.alert('Error', e instanceof Error ? e.message : 'Unable to refresh'))
                  }
                  style={{ flex: 1, backgroundColor: colors.aqua, paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>I Verified — Refresh</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }}>
              <CheckCircle2 color={colors.success} size={16} />
              <Text style={{ color: colors.success, fontWeight: '700', fontSize: 12 }}>
                Verified checkout: {firebaseUser.email}
              </Text>
            </View>
          )}
          {customerCart.map((item) => (
            <View
              key={item.product.id}
              style={{
                flexDirection: 'row',
                gap: 12,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                padding: 12,
                alignItems: 'center',
              }}
            >
              <ProductVisualFrame
                product={item.product}
                width={60}
                height={60}
                borderRadius={8}
                darkMode={darkMode}
              />
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={{ fontWeight: '700', color: colors.textPrimary, fontSize: 14 }}>
                  {item.product.name}
                </Text>
                <Text style={{ color: colors.navy, fontWeight: '700', fontSize: 13 }}>
                  ₹{(item.product.retailPrice * item.quantity).toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pressable
                  onPress={() => updateCustomerCartQty(item.product.id, item.quantity - 1)}
                  style={{ padding: 6, backgroundColor: colors.surfaceAlt, borderRadius: 6 }}
                >
                  <Minus color={colors.textPrimary} size={14} />
                </Pressable>
                <Text style={{ fontWeight: '700', color: colors.textPrimary }}>{item.quantity}</Text>
                <Pressable
                  onPress={() => updateCustomerCartQty(item.product.id, item.quantity + 1)}
                  style={{ padding: 6, backgroundColor: colors.surfaceAlt, borderRadius: 6 }}
                >
                  <Plus color={colors.textPrimary} size={14} />
                </Pressable>
                <Pressable onPress={() => updateCustomerCartQty(item.product.id, 0)} style={{ padding: 6 }}>
                  <Trash2 color={colors.danger} size={16} />
                </Pressable>
              </View>
            </View>
          ))}

          {/* Coupon */}
          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 14,
              gap: 10,
            }}
          >
            <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Coupon & Referral</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={couponInput}
                onChangeText={setCouponInput}
                placeholder="AQUA10 or PURE500"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  color: colors.textPrimary,
                }}
              />
              <Pressable
                onPress={applyCoupon}
                style={{ backgroundColor: colors.navy, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 8 }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Apply</Text>
              </Pressable>
            </View>
            {referralDiscount > 0 && (
              <Text style={{ fontSize: 12, color: colors.success, fontWeight: '600' }}>
                Referral bonus active ({appliedReferral}): -₹250
              </Text>
            )}
          </View>

          {/* Shipping Address */}
          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 14,
              gap: 10,
            }}
          >
            <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Delivery Address</Text>
            {[
              { val: fullName, set: setFullName, ph: 'Full Name' },
              { val: phone, set: setPhone, ph: 'Mobile Number (10 digits)' },
              { val: line1, set: setLine1, ph: 'House / Flat / Street Address' },
              { val: city, set: setCity, ph: 'City' },
              { val: stateName, set: setStateName, ph: 'State' },
              { val: postalCode, set: setPostalCode, ph: 'Pincode' },
            ].map((f, i) => (
              <TextInput
                key={i}
                value={f.val}
                onChangeText={f.set}
                placeholder={f.ph}
                placeholderTextColor={colors.textMuted}
                style={{
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 8,
                  padding: 10,
                  color: colors.textPrimary,
                  fontSize: 14,
                }}
              />
            ))}
          </View>

          {/* Payment Method & Totals */}
          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 14,
              gap: 10,
            }}
          >
            <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Payment Method</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[
                { key: 'razorpay' as const, label: 'Razorpay Test Mode' },
                { key: 'cod' as const, label: 'Cash on Delivery' },
              ].map((opt) => (
                <Pressable
                  key={opt.key}
                  onPress={() => setPaymentMethod(opt.key)}
                  style={{
                    flex: 1,
                    paddingVertical: 11,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: paymentMethod === opt.key ? colors.aqua : colors.border,
                    backgroundColor: paymentMethod === opt.key ? colors.aquaSoft : colors.surfaceAlt,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: paymentMethod === opt.key ? colors.aqua : colors.textSecondary,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 10, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.textMuted }}>Subtotal</Text>
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>₹{subtotal.toLocaleString('en-IN')}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.textMuted }}>Shipping</Text>
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </Text>
              </View>
              {discountAmount > 0 && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.success }}>Discount</Text>
                  <Text style={{ color: colors.success, fontWeight: '700' }}>-₹{discountAmount.toLocaleString('en-IN')}</Text>
                </View>
              )}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.textPrimary }}>Total Payable</Text>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>
                  ₹{totalAmount.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            {checkoutError ? (
              <View style={{ backgroundColor: colors.dangerSoft, borderRadius: 8, padding: 10 }}>
                <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>{checkoutError}</Text>
              </View>
            ) : null}

            <Pressable
              disabled={submitting}
              onPress={handleCheckout}
              style={{
                backgroundColor: colors.aqua,
                paddingVertical: 14,
                borderRadius: 10,
                alignItems: 'center',
                marginTop: 6,
                opacity: submitting ? 0.6 : 1,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
                {submitting
                  ? 'Processing...'
                  : paymentMethod === 'razorpay'
                  ? `Pay ₹${totalAmount.toLocaleString('en-IN')} via Razorpay`
                  : `Place COD Order · ₹${totalAmount.toLocaleString('en-IN')}`}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
        )}
      </View>

      {/* Razorpay Test Mode Checkout Sheet */}
      <Modal visible={Boolean(razorpayModal)} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32, gap: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>
              Razorpay Test Mode Gateway
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              Order ID: {razorpayModal?.razorpayOrderId} · Amount: ₹{razorpayModal?.amountInr.toLocaleString('en-IN')}
            </Text>
            <Pressable
              disabled={submitting}
              onPress={() => handleRazorpayAuthorize('success')}
              style={{ backgroundColor: colors.success, paddingVertical: 14, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Authorize Test Payment (Success)</Text>
            </Pressable>
            <Pressable
              disabled={submitting}
              onPress={() => handleRazorpayAuthorize('failure')}
              style={{ backgroundColor: colors.dangerSoft, paddingVertical: 12, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: colors.danger, fontWeight: '700' }}>Simulate Bank Decline</Text>
            </Pressable>
            <Pressable onPress={() => setRazorpayModal(null)} style={{ alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

export const ServiceMapScreen: React.FC = () => {
  const { firebaseUser, userProfile, colors } = useMobileApp();
  const [coords, setCoords] = useState({ lat: 12.9716, lng: 77.5946 });
  const [serviceType, setServiceType] = useState<'installation' | 'maintenance' | 'repair' | 'filter_replacement'>(
    'installation'
  );
  const [customerName, setCustomerName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState('');
  const [productName, setProductName] = useState('AquaPure Horizon Pro 8-Stage RO+UV+Alkaline');
  const [preferredDate, setPreferredDate] = useState('2026-12-03');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookings, setBookings] = useState<Array<{ id: string; serviceType: string; productName: string; preferredDate: string; status: string }>>([]);

  useEffect(() => {
    if (!firebaseUser) {
      setBookings([]);
      return;
    }
    const q = query(collection(db, 'serviceBookings'), where('userId', '==', firebaseUser.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as any)
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setBookings(list);
      },
      () => setBookings([])
    );
  }, [firebaseUser]);

  const useCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Location Denied', 'Tap directly on the OpenStreetMap map to place your service pin.');
      return;
    }
    const loc = await Location.getCurrentPositionAsync({});
    setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
  };

  const handleBookService = async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      Alert.alert('Verified Sign-In Required', 'Please sign in and verify your email in Account tab before booking.');
      return;
    }
    if (!customerName.trim() || !phone.trim() || !productName.trim() || !address.trim()) {
      Alert.alert('Missing Details', 'Please fill Customer Name, Phone, Purifier Model, and Address.');
      return;
    }
    setSubmitting(true);
    try {
      await submitMobileServiceBooking({
        customerName,
        phone,
        serviceType,
        productName,
        preferredDate,
        address,
        latitude: coords.lat,
        longitude: coords.lng,
      });
      setAddress('');
      Alert.alert('Service Booked', 'Technician dispatch request submitted to AquaPure Service Desk.');
    } catch (err) {
      Alert.alert('Booking Failed', err instanceof Error ? err.message : 'Unable to submit booking');
    } finally {
      setSubmitting(false);
    }
  };

  const osmHtml = `
    <!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>html,body,#map{margin:0;padding:0;width:100%;height:100%;}</style></head>
    <body><div id="map"></div><script>
      const map = L.map('map').setView([${coords.lat}, ${coords.lng}], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
      const marker = L.marker([${coords.lat}, ${coords.lng}]).addTo(map);
      map.on('click', (e) => {
        marker.setLatLng(e.latlng);
        window.ReactNativeWebView.postMessage(JSON.stringify(e.latlng));
      });
    </script></body></html>
  `;

  return (
    <ScreenContainer backgroundColor={colors.card} forTab>
      <View
        style={{
          backgroundColor: colors.card,
          padding: SPACING.md,
          borderBottomWidth: 1,
          borderColor: colors.border,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.navy }}>Service Booking & OSM Pin</Text>
        <Pressable
          onPress={useCurrentLocation}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: colors.aquaSoft,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
          }}
        >
          <MapPin color={colors.aqua} size={14} />
          <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 12 }}>GPS</Text>
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
        <View style={{ height: 200, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
          <WebView
            originWhitelist={['*']}
            nestedScrollEnabled
            applicationNameForUserAgent="AquaPureAndroid/1.0"
            source={{ html: osmHtml }}
            onMessage={(e) => {
              try {
                const parsed = JSON.parse(e.nativeEvent.data);
                if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
                  setCoords({ lat: parsed.lat, lng: parsed.lng });
                }
              } catch {
                // ignore malformed message
              }
            }}
          />
        </View>
        <Text style={{ fontSize: 12, color: colors.textMuted }}>
          Pinned Location: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)} (tap map to adjust)
        </Text>

        <View
          style={{
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            padding: 14,
            gap: 10,
          }}
        >
          <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Schedule Technician Visit</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {(['installation', 'maintenance', 'repair', 'filter_replacement'] as const).map((t) => (
              <Pressable
                key={t}
                onPress={() => setServiceType(t)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 8,
                  backgroundColor: serviceType === t ? colors.aqua : colors.surfaceAlt,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: serviceType === t ? '#FFFFFF' : colors.textSecondary }}>
                  {t.replace('_', ' ').toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {[
            { val: customerName, set: setCustomerName, ph: 'Customer Name' },
            { val: phone, set: setPhone, ph: 'Contact Number' },
            { val: productName, set: setProductName, ph: 'Purifier Model / Product' },
            { val: preferredDate, set: setPreferredDate, ph: 'Preferred Date (YYYY-MM-DD)' },
            { val: address, set: setAddress, ph: 'Complete Installation / Service Address' },
          ].map((f, i) => (
            <TextInput
              key={i}
              value={f.val}
              onChangeText={f.set}
              placeholder={f.ph}
              placeholderTextColor={colors.textMuted}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 8,
                padding: 10,
                color: colors.textPrimary,
              }}
            />
          ))}

          <Pressable
            disabled={submitting}
            onPress={handleBookService}
            style={{ backgroundColor: colors.aqua, paddingVertical: 13, borderRadius: 10, alignItems: 'center' }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
              {submitting ? 'Submitting...' : 'Confirm Service Request'}
            </Text>
          </Pressable>
        </View>

        {bookings.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Your Service Requests</Text>
            {bookings.map((b) => (
              <View
                key={b.id}
                style={{
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 12,
                  padding: 12,
                  gap: 4,
                }}
              >
                <Text style={{ fontWeight: '700', color: colors.textPrimary }}>{b.productName}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {b.serviceType.toUpperCase()} · {b.preferredDate} · Status: {b.status.toUpperCase()}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

export const CustomerOrdersScreen: React.FC = () => {
  const { firebaseUser, colors } = useMobileApp();
  const [orders, setOrders] = useState<
    Array<{
      id: string;
      orderNumber: string;
      totalAmount: number;
      orderStatus: string;
      paymentStatus: string;
      orderType: string;
      items: Array<{ name: string; quantity: number }>;
    }>
  >([]);
  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!uid) {
      setOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('userId', '==', uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as any)
          .filter((o) => o.orderType === 'customer')
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setOrders(list);
      },
      () => setOrders([])
    );
  }, [uid]);

  return (
    <ScreenContainer backgroundColor={colors.card} forTab>
      <View
        style={{
          backgroundColor: colors.card,
          padding: SPACING.md,
          borderBottomWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '800', color: colors.navy }}>Your Orders</Text>
      </View>
      <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
        {!uid ? (
          <Text style={{ color: colors.textMuted }}>Sign in from the Account tab to view your order history.</Text>
        ) : orders.length === 0 ? (
          <Text style={{ color: colors.textMuted }}>No retail orders yet. Add purifiers from Store tab to order.</Text>
        ) : (
          orders.map((o) => (
            <View
              key={o.id}
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                padding: 14,
                gap: 6,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>{o.orderNumber}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.aqua }}>
                  {o.orderStatus.toUpperCase()}
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                Payment: {o.paymentStatus.toUpperCase()} · {o.items?.length || 1} item(s)
              </Text>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.navy }}>
                Total: ₹{o.totalAmount.toLocaleString('en-IN')}
              </Text>
              {o.orderStatus === 'placed' && (
                <Pressable
                  onPress={() =>
                    Alert.alert('Cancel Order?', `Cancel ${o.orderNumber}?`, [
                      { text: 'No', style: 'cancel' },
                      {
                        text: 'Yes, Cancel',
                        style: 'destructive',
                        onPress: () =>
                          cancelMobileOrder(o.id).catch((e) =>
                            Alert.alert('Error', e instanceof Error ? e.message : 'Unable to cancel')
                          ),
                      },
                    ])
                  }
                  style={{
                    alignSelf: 'flex-start',
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: colors.dangerSoft,
                    marginTop: 4,
                  }}
                >
                  <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Cancel Order</Text>
                </Pressable>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

export const CustomerAccountScreen: React.FC<{ onSwitchToDealer: () => void }> = ({
  onSwitchToDealer,
}) => {
  const {
    firebaseUser,
    refreshAuthUser,
    darkMode,
    toggleDarkMode,
    myReferralCode,
    appliedReferral,
    applyReferralCode,
    pushToken,
    syncPushToken,
    colors,
  } = useMobileApp();

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralInput, setReferralInput] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAuth = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Invalid Input', 'Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        await sendEmailVerification(cred.user);
        await ensureMobileUserProfile(cred.user, 'customer', name.trim());
        Alert.alert(
          'Account Created',
          'A verification email was sent. Click the link in your inbox, then tap Refresh Verification below.'
        );
      }
    } catch (err) {
      Alert.alert('Authentication Error', err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer backgroundColor={colors.card} forTab>
      <View
        style={{
          backgroundColor: colors.card,
          padding: SPACING.md,
          borderBottomWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '800', color: colors.navy }}>Profile & Preferences</Text>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 14 }}>
        {firebaseUser ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 14,
              gap: 10,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary }}>
              {firebaseUser.displayName || firebaseUser.email}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>{firebaseUser.email}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <ShieldCheck color={firebaseUser.emailVerified ? colors.success : colors.warning} size={16} />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: firebaseUser.emailVerified ? colors.success : colors.warning,
                }}
              >
                {firebaseUser.emailVerified ? 'Verified Account' : 'Email Verification Pending'}
              </Text>
            </View>
            {!firebaseUser.emailVerified && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() =>
                    sendEmailVerification(firebaseUser)
                      .then(() => Alert.alert('Sent', 'Verification email resent.'))
                      .catch((e) => Alert.alert('Error', e.message))
                  }
                  style={{ flex: 1, backgroundColor: colors.warningSoft, padding: 10, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12 }}>Resend Email</Text>
                </Pressable>
                <Pressable
                  onPress={() => refreshAuthUser()}
                  style={{ flex: 1, backgroundColor: colors.aquaSoft, padding: 10, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 12 }}>Refresh Status</Text>
                </Pressable>
              </View>
            )}
            <Pressable
              onPress={() => signOut(auth)}
              style={{ backgroundColor: colors.dangerSoft, paddingVertical: 11, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: colors.danger, fontWeight: '700' }}>Sign Out</Text>
            </Pressable>
          </View>
        ) : (
          <View
            style={{
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 14,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['login', 'signup'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setAuthMode(m)}
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: 8,
                    backgroundColor: authMode === m ? colors.aqua : colors.surfaceAlt,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontWeight: '700', color: authMode === m ? '#FFFFFF' : colors.textSecondary }}>
                    {m === 'login' ? 'Sign In' : 'Create Account'}
                  </Text>
                </Pressable>
              ))}
            </View>
            {authMode === 'signup' && (
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Full Name"
                placeholderTextColor={colors.textMuted}
                style={{
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 8,
                  padding: 10,
                  color: colors.textPrimary,
                }}
              />
            )}
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email Address"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 8,
                padding: 10,
                color: colors.textPrimary,
              }}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password (min 6 chars)"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 8,
                padding: 10,
                color: colors.textPrimary,
              }}
            />
            <Pressable
              disabled={busy}
              onPress={handleAuth}
              style={{ backgroundColor: colors.aqua, paddingVertical: 13, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                {busy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Sign Up & Verify Email'}
              </Text>
            </Pressable>
            {authMode === 'login' && (
              <Pressable
                onPress={() => {
                  if (!email.trim()) {
                    Alert.alert('Enter Email', 'Type your email address above first, then tap Forgot / Set Password.');
                    return;
                  }
                  sendPasswordResetEmail(auth, email.trim())
                    .then(() =>
                      Alert.alert(
                        'Password Email Sent',
                        `Check ${email.trim()} to set or reset your password (works for Google accounts too).`
                      )
                    )
                    .catch((e) => Alert.alert('Reset Failed', e instanceof Error ? e.message : 'Unable to send reset email'));
                }}
                style={{ alignItems: 'center', paddingVertical: 6 }}
              >
                <Text style={{ color: colors.aqua, fontSize: 12, fontWeight: '600' }}>
                  Forgot Password / First-time Google Email Password Setup?
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Referral System (Bonus Polish) */}
        <View
          style={{
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            padding: 14,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Gift color={colors.aqua} size={18} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.textPrimary }}>
              Refer & Earn ₹250 Credit
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Your Invite Code: <Text style={{ fontWeight: '800', color: colors.aqua }}>{myReferralCode}</Text>
          </Text>
          <Pressable
            onPress={() =>
              Share.share({
                message: `Save ₹250 on your AquaPure water purifier order with my referral code: ${myReferralCode}`,
              })
            }
            style={{ backgroundColor: colors.aquaSoft, paddingVertical: 10, borderRadius: 8, alignItems: 'center' }}
          >
            <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 13 }}>Share Referral Code</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={referralInput}
              onChangeText={setReferralInput}
              placeholder="Have a code? e.g. AQUA-FRIEND250"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              style={{
                flex: 1,
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 8,
                color: colors.textPrimary,
              }}
            />
            <Pressable
              onPress={() => {
                const res = applyReferralCode(referralInput);
                Alert.alert(res.ok ? 'Referral Activated' : 'Invalid Code', res.message);
              }}
              style={{ backgroundColor: colors.navy, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 8 }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>Apply</Text>
            </Pressable>
          </View>
          {appliedReferral ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 color={colors.success} size={14} />
              <Text style={{ color: colors.success, fontSize: 12, fontWeight: '600' }}>
                {appliedReferral} active (₹250 off at checkout)
              </Text>
            </View>
          ) : null}
        </View>

        {/* Dark Mode & Push Notifications */}
        <View
          style={{
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            padding: 14,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Moon color={colors.textPrimary} size={18} />
              <Text style={{ fontWeight: '600', color: colors.textPrimary }}>Dark Mode Appearance</Text>
            </View>
            <Switch value={darkMode} onValueChange={toggleDarkMode} />
          </View>

          <Pressable
            onPress={() =>
              syncPushToken().then((t) =>
                Alert.alert(
                  'Push Notifications',
                  t ? `Registered FCM device token:\n${t.slice(0, 28)}...` : 'Run on physical Android device to register FCM push token.'
                )
              )
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: 10,
              borderTopWidth: 1,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Bell color={colors.aqua} size={18} />
              <Text style={{ fontWeight: '600', color: colors.textPrimary }}>
                {pushToken ? 'FCM Alerts Active' : 'Enable Push Alerts'}
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.aqua, fontWeight: '700' }}>Sync</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={onSwitchToDealer}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            backgroundColor: colors.aquaSoft,
            paddingVertical: 15,
            borderRadius: 12,
          }}
        >
          <Briefcase color={colors.aqua} size={18} />
          <Text style={{ color: colors.aqua, fontWeight: '800', fontSize: 14 }}>
            Switch to Dealer Wholesale Portal
          </Text>
        </Pressable>
      </ScrollView>
    </ScreenContainer>
  );
};
