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
  RazorpayCheckoutModal,
  type MobileRazorpaySession,
} from '../../components/RazorpayCheckoutModal';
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
  Eye,
  EyeOff,
  Gift,
  Heart,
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
  resolveMobileProductGallery,
  type MobileProduct,
} from '../../data/catalog';
import {
  auth,
  cancelMobileOrder,
  db,
  ensureMobileUserProfile,
  formatMobileAuthError,
  markMobileNotificationRead,
  submitMobileOrder,
  submitMobileReview,
  submitMobileServiceBooking,
} from '../../services/firebase';
import { createMobileRazorpayOrder } from '../../services/razorpay';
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
        Explore 52+ RO, UV-C, commercial systems, and OEM cartridges with live service dispatch, direct Razorpay checkout, and B2B wholesale pricing.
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
  title: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', lineHeight: 33 },
  subtitle: { color: '#CBD5E1', fontSize: 14, lineHeight: 21 },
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
  const {
    products,
    categories,
    banners,
    wishlistIds,
    toggleWishlist,
    catalogLoading,
    addToCustomerCart,
    customerCart,
    colors,
    darkMode,
    toggleDarkMode,
  } = useMobileApp();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [activeProduct, setActiveProduct] = useState<MobileProduct | null>(null);
  const [detailPhotoIdx, setDetailPhotoIdx] = useState(0);
  const [detailQty, setDetailQty] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [reviews, setReviews] = useState<
    Array<{ id: string; userName: string; rating: number; comment: string; createdAt?: { seconds?: number } }>
  >([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!activeProduct) {
      setReviews([]);
      return;
    }
    const q = query(collection(db, 'reviews'), where('productId', '==', activeProduct.id));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as any)
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setReviews(list);
      },
      () => setReviews([])
    );
  }, [activeProduct?.id]);

  const showAddedToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2400);
  };

  const handleToggleWishlist = async (productId: string) => {
    try {
      const ok = await toggleWishlist(productId);
      if (!ok) {
        Alert.alert(
          'Sign In Required',
          'Sign in and verify your email in the Account tab to save products to your wishlist.'
        );
      }
    } catch (err) {
      Alert.alert('Wishlist Error', err instanceof Error ? err.message : 'Unable to update wishlist');
    }
  };

  const handlePostReview = async () => {
    if (!activeProduct) return;
    if (reviewComment.trim().length < 2) {
      Alert.alert('Review Too Short', 'Please write a short comment about this product.');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitMobileReview({
        productId: activeProduct.id,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewComment('');
      setReviewRating(5);
      Alert.alert('Review Posted', 'Thank you for sharing your feedback.');
    } catch (err) {
      Alert.alert('Review Error', err instanceof Error ? err.message : 'Could not post review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const cartCount = customerCart.reduce((acc, item) => acc + item.quantity, 0);

  const customerBanners = useMemo(
    () => banners.filter((b) => b.isActive !== false && (b.audience === 'all' || b.audience === 'customer')),
    [banners]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (showSavedOnly && !wishlistIds.includes(p.id)) return false;
      const catMatch = selectedCategory === 'all' || p.categoryId === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedCategory, showSavedOnly, wishlistIds]);

  const openDetail = (p: MobileProduct) => {
    setActiveProduct(p);
    setDetailPhotoIdx(0);
    setDetailQty(1);
    setReviewComment('');
    setReviewRating(5);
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
              onPress={() => setShowSavedOnly((prev) => !prev)}
              style={{
                height: 42,
                paddingHorizontal: 10,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                borderRadius: 10,
                backgroundColor: showSavedOnly ? '#FEE2E2' : colors.surfaceAlt,
                borderWidth: 1,
                borderColor: showSavedOnly ? '#EF4444' : colors.border,
              }}
            >
              <Heart
                color={showSavedOnly || wishlistIds.length > 0 ? '#EF4444' : colors.textPrimary}
                fill={showSavedOnly ? '#EF4444' : 'none'}
                size={17}
              />
              {wishlistIds.length > 0 ? (
                <Text style={{ fontSize: 12, fontWeight: '700', color: showSavedOnly ? '#DC2626' : colors.textPrimary }}>
                  {wishlistIds.length}
                </Text>
              ) : null}
            </Pressable>
            <Pressable
              onPress={toggleDarkMode}
              style={{
                width: 42,
                height: 42,
                alignItems: 'center',
                justifyContent: 'center',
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
                height: 42,
                paddingHorizontal: 14,
                borderRadius: 10,
                backgroundColor: colors.aquaSoft,
              }}
            >
              <ShoppingCart color={colors.aqua} size={18} />
              <Text style={{ fontWeight: '700', color: colors.aqua, fontSize: 14 }}>{cartCount}</Text>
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
            borderRadius: 11,
            paddingHorizontal: 12,
          }}
        >
          <Search color={colors.textMuted} size={17} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search RO, UV-C, dispensers, SKUs..."
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, paddingVertical: 10, fontSize: 14, color: colors.textPrimary }}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} style={{ padding: 6 }}>
              <X color={colors.textMuted} size={17} />
            </Pressable>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 9,
                  backgroundColor: active ? colors.aqua : colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: active ? colors.aqua : colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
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
            ListHeaderComponent={
              customerBanners.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
                >
                  {customerBanners.map((b) => (
                    <Pressable
                      key={b.id}
                      onPress={() => {
                        if (b.targetCategory) {
                          setShowSavedOnly(false);
                          setSelectedCategory(b.targetCategory);
                        }
                      }}
                      style={{
                        width: 280,
                        backgroundColor: '#0B1F3A',
                        borderRadius: 14,
                        padding: 14,
                        gap: 6,
                        borderWidth: 1,
                        borderColor: '#1E3A5F',
                      }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '800', color: '#FFFFFF' }} numberOfLines={1}>
                        {b.title}
                      </Text>
                      {b.subtitle ? (
                        <Text style={{ fontSize: 12, color: '#CBD5E1', lineHeight: 17 }} numberOfLines={2}>
                          {b.subtitle}
                        </Text>
                      ) : null}
                      {b.ctaLabel ? (
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#38BDF8', marginTop: 2 }}>
                          {b.ctaLabel} →
                        </Text>
                      ) : null}
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null
            }
            ListEmptyComponent={
              <View style={{ padding: 32, alignItems: 'center' }}>
                <Text style={{ color: colors.textMuted, fontSize: 14 }}>
                  {showSavedOnly ? 'No wishlist items saved yet.' : 'No matching products found.'}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const highlightSpec =
                item.specifications?.flowRate || item.specifications?.storageCapacity || item.categoryName;
              const isSaved = wishlistIds.includes(item.id);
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Star color="#F59E0B" fill="#F59E0B" size={12} />
                          <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                            {item.rating?.toFixed(1) || '4.7'}
                          </Text>
                        </View>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            handleToggleWishlist(item.id);
                          }}
                          hitSlop={8}
                        >
                          <Heart
                            color={isSaved ? '#EF4444' : colors.textMuted}
                            fill={isSaved ? '#EF4444' : 'none'}
                            size={16}
                          />
                        </Pressable>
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

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.navy }}>
                        ₹{item.retailPrice.toLocaleString('en-IN')}
                      </Text>
                      {(() => {
                        const inCartQty = customerCart.find((c) => c.product.id === item.id)?.quantity || 0;
                        return (
                          <Pressable
                            onPress={() => {
                              addToCustomerCart(item, 1);
                              showAddedToast(`Added ${item.sku} to cart`);
                            }}
                            style={{
                              backgroundColor: inCartQty > 0 ? colors.navy : colors.aqua,
                              paddingHorizontal: 14,
                              paddingVertical: 9,
                              borderRadius: 9,
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                              {inCartQty > 0 ? `In Cart (${inCartQty}) +1` : '+ Add'}
                            </Text>
                          </Pressable>
                        );
                      })()}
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
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.textPrimary, flex: 1 }} numberOfLines={1}>
                {activeProduct.sku} · Details
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable onPress={() => handleToggleWishlist(activeProduct.id)} style={{ padding: 4 }}>
                  <Heart
                    color={wishlistIds.includes(activeProduct.id) ? '#EF4444' : colors.textMuted}
                    fill={wishlistIds.includes(activeProduct.id) ? '#EF4444' : 'none'}
                    size={21}
                  />
                </Pressable>
                <Pressable onPress={() => setActiveProduct(null)} style={{ padding: 4 }}>
                  <X color={colors.textPrimary} size={22} />
                </Pressable>
              </View>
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

              {/* Customer Reviews synced with Website */}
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
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}>
                  Customer Reviews ({reviews.length})
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>Your Rating:</Text>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Pressable key={star} onPress={() => setReviewRating(star)} style={{ padding: 2 }}>
                        <Star
                          color="#F59E0B"
                          fill={star <= reviewRating ? '#F59E0B' : 'none'}
                          size={18}
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>

                <TextInput
                  value={reviewComment}
                  onChangeText={setReviewComment}
                  placeholder="Share product performance or installation review..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 9,
                    padding: 10,
                    color: colors.textPrimary,
                    minHeight: 60,
                    textAlignVertical: 'top',
                  }}
                />
                <Pressable
                  disabled={submittingReview}
                  onPress={handlePostReview}
                  style={{
                    backgroundColor: colors.navy,
                    paddingVertical: 10,
                    borderRadius: 9,
                    alignItems: 'center',
                    opacity: submittingReview ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                    {submittingReview ? 'Posting...' : 'Post Review'}
                  </Text>
                </Pressable>

                {reviews.length === 0 ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    No reviews yet. Be the first verified customer to review this model.
                  </Text>
                ) : (
                  reviews.map((rev) => (
                    <View
                      key={rev.id}
                      style={{
                        borderTopWidth: 1,
                        borderColor: colors.border,
                        paddingTop: 8,
                        gap: 3,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textPrimary }}>
                          {rev.userName}
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#F59E0B' }}>
                          {'★'.repeat(Math.max(1, Math.min(5, rev.rating)))}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>
                        {rev.comment}
                      </Text>
                    </View>
                  ))
                )}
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
    coupons,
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

  const [razorpayModal, setRazorpayModal] = useState<MobileRazorpaySession | null>(null);

  const availableCoupons = useMemo(
    () =>
      coupons.filter(
        (c) =>
          (c as { isActive?: boolean }).isActive !== false &&
          (c.applicableRole === 'all' || c.applicableRole === 'customer')
      ),
    [coupons]
  );

  const subtotal = customerCart.reduce((sum, item) => sum + item.product.retailPrice * item.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 5000 ? 0 : 199;

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const match = availableCoupons.find((c) => c.code === appliedCoupon);
    if (!match || subtotal < match.minOrderAmount) return 0;
    const raw = match.discountType === 'percentage' ? (subtotal * match.discountValue) / 100 : match.discountValue;
    const capped = match.maxDiscount && match.maxDiscount > 0 ? Math.min(match.maxDiscount, Math.round(raw)) : Math.round(raw);
    return capped;
  }, [appliedCoupon, availableCoupons, subtotal]);

  const referralDiscount = appliedReferral && subtotal >= 1000 ? 250 : 0;
  const discountAmount = couponDiscount + referralDiscount;
  const totalAmount = Math.max(1, subtotal + deliveryFee - discountAmount);

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const match = availableCoupons.find((c) => c.code === code);
    if (!match) {
      const suggestions = availableCoupons.map((c) => c.code).slice(0, 3).join(', ');
      Alert.alert('Invalid Coupon', suggestions ? `Active promo codes: ${suggestions}` : 'No matching active coupon found.');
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
          ...orderRes,
          amountInr: totalAmount,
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

  return (
    <ScreenContainer backgroundColor={colors.card} forTab avoidKeyboard>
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
              style={{ backgroundColor: colors.aqua, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 10 }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Browse 52+ Products</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: SPACING.md, gap: 14, paddingBottom: 28 }}>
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
                  style={{ flex: 1, backgroundColor: colors.card, paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12 }}>Resend Link</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    refreshAuthUser()
                      .then(() => Alert.alert('Status Updated', auth.currentUser?.emailVerified ? 'Email verified! Ready to checkout.' : 'Still awaiting click on verification link.'))
                      .catch((e) => Alert.alert('Error', e instanceof Error ? e.message : 'Unable to refresh'))
                  }
                  style={{ flex: 1, backgroundColor: colors.aqua, paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>I Verified — Refresh</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
              <CheckCircle2 color={colors.success} size={16} />
              <Text numberOfLines={1} style={{ color: colors.success, fontWeight: '700', fontSize: 12, flex: 1 }}>
                Verified checkout: {firebaseUser.email}
              </Text>
            </View>
          )}
          {customerCart.map((item) => (
            <View
              key={item.product.id}
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                padding: 12,
                gap: 10,
              }}
            >
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <ProductVisualFrame
                  product={item.product}
                  width={64}
                  height={64}
                  borderRadius={9}
                  darkMode={darkMode}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text numberOfLines={2} style={{ fontWeight: '700', color: colors.textPrimary, fontSize: 14, lineHeight: 19 }}>
                    {item.product.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    ₹{item.product.retailPrice.toLocaleString('en-IN')} each
                  </Text>
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: 8,
                  borderTopWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Pressable
                    onPress={() => updateCustomerCartQty(item.product.id, item.quantity - 1)}
                    style={{
                      width: 36,
                      height: 36,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.surfaceAlt,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Minus color={colors.textPrimary} size={16} />
                  </Pressable>
                  <Text style={{ fontWeight: '800', color: colors.textPrimary, fontSize: 15, minWidth: 20, textAlign: 'center' }}>
                    {item.quantity}
                  </Text>
                  <Pressable
                    onPress={() => updateCustomerCartQty(item.product.id, item.quantity + 1)}
                    style={{
                      width: 36,
                      height: 36,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.surfaceAlt,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Plus color={colors.textPrimary} size={16} />
                  </Pressable>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text style={{ color: colors.navy, fontWeight: '800', fontSize: 15 }}>
                    ₹{(item.product.retailPrice * item.quantity).toLocaleString('en-IN')}
                  </Text>
                  <Pressable
                    onPress={() => updateCustomerCartQty(item.product.id, 0)}
                    style={{
                      width: 36,
                      height: 36,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.dangerSoft,
                      borderRadius: 8,
                    }}
                  >
                    <Trash2 color={colors.danger} size={16} />
                  </Pressable>
                </View>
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
                  borderRadius: 9,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  color: colors.textPrimary,
                }}
              />
              <Pressable
                onPress={applyCoupon}
                style={{ backgroundColor: colors.navy, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 9 }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Apply</Text>
              </Pressable>
            </View>
            {availableCoupons.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {availableCoupons.map((c) => (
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
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Full Name"
              placeholderTextColor={colors.textMuted}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 9,
                padding: 11,
                color: colors.textPrimary,
                fontSize: 14,
              }}
            />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Mobile Number (10 digits)"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              maxLength={15}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 9,
                padding: 11,
                color: colors.textPrimary,
                fontSize: 14,
              }}
            />
            <TextInput
              value={line1}
              onChangeText={setLine1}
              placeholder="House / Flat / Street Address"
              placeholderTextColor={colors.textMuted}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 9,
                padding: 11,
                color: colors.textPrimary,
                fontSize: 14,
              }}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="City"
                placeholderTextColor={colors.textMuted}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 9,
                  padding: 11,
                  color: colors.textPrimary,
                  fontSize: 14,
                }}
              />
              <TextInput
                value={stateName}
                onChangeText={setStateName}
                placeholder="State"
                placeholderTextColor={colors.textMuted}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 9,
                  padding: 11,
                  color: colors.textPrimary,
                  fontSize: 14,
                }}
              />
            </View>
            <TextInput
              value={postalCode}
              onChangeText={setPostalCode}
              placeholder="Pincode (e.g. 560001)"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={10}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 9,
                padding: 11,
                color: colors.textPrimary,
                fontSize: 14,
              }}
            />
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
                { key: 'razorpay' as const, label: 'Razorpay (UPI / Cards)', sub: 'GPay, PhonePe, Cards' },
                { key: 'cod' as const, label: 'Cash on Delivery', sub: 'Pay at doorstep' },
              ].map((opt) => (
                <Pressable
                  key={opt.key}
                  onPress={() => setPaymentMethod(opt.key)}
                  style={{
                    flex: 1,
                    paddingVertical: 12,
                    paddingHorizontal: 8,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderColor: paymentMethod === opt.key ? colors.aqua : colors.border,
                    backgroundColor: paymentMethod === opt.key ? colors.aquaSoft : colors.surfaceAlt,
                    alignItems: 'center',
                    gap: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: paymentMethod === opt.key ? colors.aqua : colors.textPrimary,
                      textAlign: 'center',
                    }}
                  >
                    {opt.label}
                  </Text>
                  <Text style={{ fontSize: 10, color: colors.textMuted, textAlign: 'center' }}>{opt.sub}</Text>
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
                paddingVertical: 15,
                borderRadius: 11,
                alignItems: 'center',
                marginTop: 6,
                opacity: submitting ? 0.6 : 1,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>
                {submitting
                  ? 'Opening Checkout...'
                  : paymentMethod === 'razorpay'
                  ? `Pay ₹${totalAmount.toLocaleString('en-IN')} via Razorpay`
                  : `Place COD Order · ₹${totalAmount.toLocaleString('en-IN')}`}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
        )}
      </View>

      <RazorpayCheckoutModal
        session={razorpayModal}
        title="Razorpay Secure Checkout"
        customerName={fullName.trim() || userProfile?.displayName || 'AquaPure Customer'}
        customerEmail={firebaseUser?.email || ''}
        customerPhone={phone.trim()}
        onVerified={async (verified) => {
          setRazorpayModal(null);
          try {
            await finalizeOrderInFirestore(verified);
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Unable to save verified order';
            setCheckoutError(msg);
            Alert.alert('Order Error', msg);
          }
        }}
        onFailed={(msg) => {
          setRazorpayModal(null);
          setCheckoutError(msg);
          Alert.alert('Payment Declined', msg);
        }}
        onClose={() => setRazorpayModal(null)}
      />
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

  const reverseFillMobileAddress = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=en&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lng)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { display_name?: string };
        if (data.display_name) {
          setAddress(data.display_name.slice(0, 180));
        }
      }
    } catch {
      // Optional reverse geocode
    }
  };

  const useCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Location Denied', 'Tap directly on the OpenStreetMap map to place your service pin.');
      return;
    }
    const loc = await Location.getCurrentPositionAsync({});
    const lat = loc.coords.latitude;
    const lng = loc.coords.longitude;
    setCoords({ lat, lng });
    void reverseFillMobileAddress(lat, lng);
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
    <ScreenContainer backgroundColor={colors.card} forTab avoidKeyboard>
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
            gap: 5,
            backgroundColor: colors.aquaSoft,
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 9,
          }}
        >
          <MapPin color={colors.aqua} size={15} />
          <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 12 }}>Use GPS</Text>
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: SPACING.md, gap: 12, paddingBottom: 28 }}>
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
                  void reverseFillMobileAddress(parsed.lat, parsed.lng);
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(['installation', 'maintenance', 'repair', 'filter_replacement'] as const).map((t) => (
              <Pressable
                key={t}
                onPress={() => setServiceType(t)}
                style={{
                  width: '48%',
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  borderRadius: 9,
                  backgroundColor: serviceType === t ? colors.aqua : colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: serviceType === t ? colors.aqua : colors.border,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: serviceType === t ? '#FFFFFF' : colors.textSecondary }}>
                  {t.replace('_', ' ').toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          {[
            { val: customerName, set: setCustomerName, ph: 'Customer Name', kb: 'default' as const },
            { val: phone, set: setPhone, ph: 'Contact Number', kb: 'phone-pad' as const },
            { val: productName, set: setProductName, ph: 'Purifier Model / Product', kb: 'default' as const },
            { val: preferredDate, set: setPreferredDate, ph: 'Preferred Date (YYYY-MM-DD)', kb: 'default' as const },
            { val: address, set: setAddress, ph: 'Complete Installation / Service Address', kb: 'default' as const },
          ].map((f, i) => (
            <TextInput
              key={i}
              value={f.val}
              onChangeText={f.set}
              placeholder={f.ph}
              placeholderTextColor={colors.textMuted}
              keyboardType={f.kb}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 9,
                padding: 11,
                color: colors.textPrimary,
                fontSize: 14,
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
      paymentMethod?: string;
      trackingNote?: string;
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
                Payment: {(o.paymentMethod || 'razorpay').toUpperCase()} ({o.paymentStatus.toUpperCase()}) · {o.items?.length || 1} item(s)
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

export const CustomerAccountScreen: React.FC<{
  onSwitchToDealer: () => void;
}> = ({ onSwitchToDealer }) => {
  const {
    firebaseUser,
    notifications,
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
  const [showPassword, setShowPassword] = useState(false);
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
          'A verification email was sent. Click the link in your inbox, then tap Refresh Status below.'
        );
      }
    } catch (err) {
      Alert.alert('Authentication Error', formatMobileAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer backgroundColor={colors.card} forTab avoidKeyboard>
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

      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ padding: SPACING.md, gap: 14, paddingBottom: 28 }}
      >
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
                  style={{ flex: 1, backgroundColor: colors.warningSoft, padding: 11, borderRadius: 9, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12 }}>Resend Email</Text>
                </Pressable>
                <Pressable
                  onPress={() => refreshAuthUser()}
                  style={{ flex: 1, backgroundColor: colors.aquaSoft, padding: 11, borderRadius: 9, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 12 }}>Refresh Status</Text>
                </Pressable>
              </View>
            )}
            <Pressable
              onPress={() => signOut(auth)}
              style={{ backgroundColor: colors.dangerSoft, paddingVertical: 12, borderRadius: 10, alignItems: 'center' }}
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
                    paddingVertical: 10,
                    borderRadius: 9,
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
                  borderRadius: 9,
                  padding: 11,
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
                borderRadius: 9,
                padding: 11,
                color: colors.textPrimary,
              }}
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
                placeholder="Password (min 6 chars)"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                style={{
                  flex: 1,
                  padding: 11,
                  color: colors.textPrimary,
                }}
              />
              <Pressable onPress={() => setShowPassword((s) => !s)} style={{ padding: 8 }}>
                {showPassword ? (
                  <EyeOff color={colors.textMuted} size={18} />
                ) : (
                  <Eye color={colors.textMuted} size={18} />
                )}
              </Pressable>
            </View>
            <Pressable
              disabled={busy}
              onPress={handleAuth}
              style={{ backgroundColor: colors.aqua, paddingVertical: 14, borderRadius: 10, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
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
                <Text style={{ color: colors.aqua, fontSize: 12, fontWeight: '600', textAlign: 'center' }}>
                  Forgot Password / Set Password for Google Email
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Live Store Announcements & Order Alerts */}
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
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Bell color={colors.aqua} size={18} />
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.textPrimary }}>
                Store Updates & Alerts
              </Text>
            </View>
            {notifications.length > 0 && (
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.aqua }}>
                {notifications.length} live
              </Text>
            )}
          </View>
          {notifications.length === 0 ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 17 }}>
              {firebaseUser
                ? 'No store notifications yet. Order updates and seasonal promos appear here automatically.'
                : 'Sign in above to receive live order updates and store announcements.'}
            </Text>
          ) : (
            notifications.slice(0, 5).map((n) => (
              <Pressable
                key={n.id}
                onPress={() => markMobileNotificationRead(n.id)}
                style={{
                  backgroundColor: n.isRead ? colors.surfaceAlt : colors.aquaSoft,
                  borderRadius: 9,
                  padding: 10,
                  gap: 3,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textPrimary }}>{n.title}</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>{n.body}</Text>
              </Pressable>
            ))
          )}
        </View>

        {/* Referral System */}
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
            style={{ backgroundColor: colors.aquaSoft, paddingVertical: 11, borderRadius: 9, alignItems: 'center' }}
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
                borderRadius: 9,
                paddingHorizontal: 10,
                paddingVertical: 9,
                color: colors.textPrimary,
              }}
            />
            <Pressable
              onPress={() => {
                const res = applyReferralCode(referralInput);
                Alert.alert(res.ok ? 'Referral Activated' : 'Invalid Code', res.message);
              }}
              style={{ backgroundColor: colors.navy, paddingHorizontal: 15, justifyContent: 'center', borderRadius: 9 }}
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
