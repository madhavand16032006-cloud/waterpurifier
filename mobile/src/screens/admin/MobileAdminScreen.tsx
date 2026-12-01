import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  Briefcase,
  Check,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShoppingBag,
  Trash2,
  Wrench,
  X,
} from 'lucide-react-native';
import { ProductVisualFrame, ScreenContainer } from '../../components/MobileUI';
import { useMobileApp } from '../../context/MobileAppContext';
import {
  MOBILE_CATALOG,
  MOBILE_CATEGORIES,
  resolveImageKeyFromUrl,
  type MobileProduct,
} from '../../data/catalog';
import {
  adminDeleteMobileProduct,
  adminSaveMobileProduct,
  adminSeedMobileCatalog,
  adminUpdateMobileDealerStatus,
  adminUpdateMobileOrderStatus,
  adminUpdateMobileServiceStatus,
  db,
} from '../../services/firebase';
import { SPACING } from '../../theme/tokens';

type AdminTab = 'products' | 'orders' | 'dealers' | 'service';

interface AdminOrderDoc {
  id: string;
  orderNumber: string;
  orderType: 'customer' | 'dealer';
  customerEmail?: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt?: { seconds?: number };
  shippingAddress?: { fullName?: string; city?: string; phone?: string };
}

interface AdminDealerDoc {
  uid: string;
  email: string;
  businessName: string;
  gstNumber: string;
  contactPerson: string;
  phone: string;
  businessAddress: string;
  city?: string;
  status: string;
}

interface AdminServiceDoc {
  id: string;
  customerName: string;
  phone: string;
  serviceType: string;
  productName: string;
  preferredDate: string;
  address: string;
  status: string;
  createdAt?: { seconds?: number };
}

const ORDER_STATUSES = ['placed', 'approved', 'processing', 'shipped', 'delivered', 'cancelled'] as const;
const SERVICE_STATUSES = ['requested', 'approved', 'assigned', 'in_progress', 'completed', 'cancelled'] as const;

export const MobileAdminScreen: React.FC<{ onBackToStore: () => void }> = ({ onBackToStore }) => {
  const { firebaseUser, isAdmin, darkMode, colors } = useMobileApp();
  const [tab, setTab] = useState<AdminTab>('products');
  const [search, setSearch] = useState('');
  const [seeding, setSeeding] = useState(false);

  const [allProducts, setAllProducts] = useState<MobileProduct[]>(MOBILE_CATALOG);
  const [orders, setOrders] = useState<AdminOrderDoc[]>([]);
  const [dealers, setDealers] = useState<AdminDealerDoc[]>([]);
  const [bookings, setBookings] = useState<AdminServiceDoc[]>([]);

  // Edit / Create Product modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('cat_ro_purifiers');
  const [retailPrice, setRetailPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [minBulkQty, setMinBulkQty] = useState('5');
  const [stockQty, setStockQty] = useState('25');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;

    const catalogBySku = new Map(MOBILE_CATALOG.map((p) => [p.sku, p]));

    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        if (snap.empty) {
          setAllProducts(MOBILE_CATALOG);
          return;
        }
        const list = snap.docs.map((d) => {
          const raw = d.data() as Partial<MobileProduct> & { imageUrl?: string };
          const fallback = raw.sku ? catalogBySku.get(raw.sku) : undefined;
          const imageKey = resolveImageKeyFromUrl(raw.imageUrl) || fallback?.imageKey || 'countertopRo';
          return {
            ...(fallback ?? MOBILE_CATALOG[0]),
            ...raw,
            id: raw.id || d.id,
            imageKey,
            secondaryImageKey: fallback?.secondaryImageKey || 'filterKit',
          } as MobileProduct;
        });
        list.sort((a, b) => a.name.localeCompare(b.name));
        setAllProducts(list);
      },
      () => undefined
    );

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AdminOrderDoc)
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setOrders(list);
      },
      () => undefined
    );

    const unsubDealers = onSnapshot(
      collection(db, 'dealers'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as AdminDealerDoc);
        setDealers(list);
      },
      () => undefined
    );

    const unsubBookings = onSnapshot(
      collection(db, 'serviceBookings'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AdminServiceDoc)
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setBookings(list);
      },
      () => undefined
    );

    return () => {
      unsubProducts();
      unsubOrders();
      unsubDealers();
      unsubBookings();
    };
  }, [isAdmin]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
    );
  }, [allProducts, search]);

  const openCreateModal = () => {
    setEditingId(undefined);
    setSku('');
    setName('');
    setCategoryId('cat_ro_purifiers');
    setRetailPrice('');
    setWholesalePrice('');
    setMinBulkQty('5');
    setStockQty('25');
    setDescription('');
    setIsPublished(true);
    setEditorOpen(true);
  };

  const openEditModal = (item: MobileProduct) => {
    setEditingId(item.id);
    setSku(item.sku);
    setName(item.name);
    setCategoryId(item.categoryId || 'cat_ro_purifiers');
    setRetailPrice(String(item.retailPrice));
    setWholesalePrice(String(item.wholesalePrice));
    setMinBulkQty(String(item.minBulkQty || 1));
    setStockQty(String(item.stockQty ?? 0));
    setDescription(item.description || '');
    setIsPublished(item.isPublished !== false);
    setEditorOpen(true);
  };

  const handleSaveProduct = async () => {
    const retailNum = Number(retailPrice);
    const wholesaleNum = Number(wholesalePrice);
    const minBulkNum = Number(minBulkQty) || 1;
    const stockNum = Number(stockQty) || 0;

    if (!sku.trim() || !name.trim() || !Number.isFinite(retailNum) || retailNum <= 0) {
      Alert.alert('Missing Fields', 'Please enter SKU, Product Name, and a valid Retail Price.');
      return;
    }

    const categoryObj =
      MOBILE_CATEGORIES.find((c) => c.id === categoryId && c.id !== 'all') || MOBILE_CATEGORIES[1];

    setSavingProduct(true);
    try {
      await adminSaveMobileProduct({
        id: editingId,
        sku: sku.trim(),
        name: name.trim(),
        categoryId: categoryObj.id,
        categoryName: categoryObj.name,
        description: description.trim() || 'Precision AquaPure filtration system.',
        retailPrice: retailNum,
        wholesalePrice: Number.isFinite(wholesaleNum) && wholesaleNum > 0 ? wholesaleNum : Math.round(retailNum * 0.72),
        minBulkQty: minBulkNum,
        stockQty: stockNum,
        isPublished,
      });
      setEditorOpen(false);
      Alert.alert('Saved!', 'Product updated across Web Storefront and Android APK.');
    } catch (err) {
      Alert.alert('Save Failed', err instanceof Error ? err.message : 'Unable to save product');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const added = await adminSeedMobileCatalog();
      Alert.alert(
        'Catalog Synced',
        added > 0 ? `Added ${added} missing products to Firestore.` : 'All 52 catalog products are already synced.'
      );
    } catch (err) {
      Alert.alert('Sync Failed', err instanceof Error ? err.message : 'Unable to sync catalog');
    } finally {
      setSeeding(false);
    }
  };

  if (!isAdmin) {
    return (
      <ScreenContainer backgroundColor={colors.canvas} style={{ justifyContent: 'center', paddingHorizontal: SPACING.lg }}>
        <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 12 }}>
          <Shield color={colors.danger} size={28} />
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.textPrimary }}>Admin Access Restricted</Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
            Sign in and verify your email with the Admin account (madhavand734@gmail.com) from the Account tab to unlock the mobile Admin Console.
          </Text>
          <Pressable
            onPress={onBackToStore}
            style={{ backgroundColor: colors.navy, paddingVertical: 13, borderRadius: 10, alignItems: 'center' }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Return to Storefront</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
      {/* Top Admin Header */}
      <View
        style={{
          paddingHorizontal: SPACING.md,
          paddingVertical: 12,
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderColor: colors.border,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Shield color={colors.aqua} size={18} />
              <Text style={{ fontSize: 19, fontWeight: '800', color: colors.navy }}>Admin Console</Text>
            </View>
            <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textMuted }}>
              {firebaseUser?.email} · Live Store & APK Sync
            </Text>
          </View>
          <Pressable
            onPress={onBackToStore}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: 10,
              backgroundColor: colors.aquaSoft,
            }}
          >
            <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 13 }}>Storefront</Text>
          </Pressable>
        </View>

        {/* 4 Mobile Tabs */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(
            [
              { key: 'products' as const, label: 'Products', icon: ShoppingBag },
              { key: 'orders' as const, label: `Orders (${orders.length})`, icon: Package },
              { key: 'dealers' as const, label: `Dealers (${dealers.length})`, icon: Briefcase },
              { key: 'service' as const, label: `Service (${bookings.length})`, icon: Wrench },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            const Icon = item.icon;
            return (
              <Pressable
                key={item.key}
                onPress={() => setTab(item.key)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  paddingHorizontal: 4,
                  borderRadius: 9,
                  backgroundColor: active ? colors.aqua : colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                }}
              >
                <Icon color={active ? '#FFFFFF' : colors.textSecondary} size={15} />
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : colors.textSecondary }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Main Content */}
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {tab === 'products' && (
          <View style={{ flex: 1 }}>
            <View style={{ padding: SPACING.md, paddingBottom: 8, gap: 10 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                }}
              >
                <Search color={colors.textMuted} size={16} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search SKU or product name..."
                  placeholderTextColor={colors.textMuted}
                  style={{ flex: 1, paddingVertical: 10, fontSize: 14, color: colors.textPrimary }}
                />
                {search ? (
                  <Pressable onPress={() => setSearch('')} style={{ padding: 4 }}>
                    <X color={colors.textMuted} size={16} />
                  </Pressable>
                ) : null}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  onPress={openCreateModal}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: colors.aqua,
                    paddingVertical: 11,
                    borderRadius: 10,
                  }}
                >
                  <Plus color="#FFFFFF" size={16} />
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Add Product</Text>
                </Pressable>
                <Pressable
                  disabled={seeding}
                  onPress={handleSeedCatalog}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: colors.navy,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    borderRadius: 10,
                    opacity: seeding ? 0.6 : 1,
                  }}
                >
                  <RefreshCw color="#FFFFFF" size={15} />
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                    {seeding ? 'Syncing...' : 'Sync 52'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <FlatList
              data={filteredProducts}
              keyExtractor={(p) => p.id}
              contentContainerStyle={{ paddingHorizontal: SPACING.md, paddingBottom: 24, gap: 10 }}
              renderItem={({ item }) => (
                <View
                  style={{
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    padding: 12,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <ProductVisualFrame
                      product={item}
                      width={68}
                      height={68}
                      borderRadius={9}
                      darkMode={darkMode}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.aqua }}>{item.sku}</Text>
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 6,
                            backgroundColor: item.isPublished ? colors.successSoft : colors.warningSoft,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '700',
                              color: item.isPublished ? colors.success : colors.warning,
                            }}
                          >
                            {item.isPublished ? 'LIVE' : 'HIDDEN'}
                          </Text>
                        </View>
                      </View>
                      <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}>
                        {item.name}
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.navy }}>
                        Retail ₹{item.retailPrice.toLocaleString('en-IN')} · B2B ₹{item.wholesalePrice.toLocaleString('en-IN')} · Stock {item.stockQty}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable
                      onPress={() => openEditModal(item)}
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        paddingVertical: 9,
                        borderRadius: 8,
                      }}
                    >
                      <Pencil color={colors.textPrimary} size={14} />
                      <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 12 }}>Edit Price / Stock</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        Alert.alert('Delete Product?', `Remove ${item.name} (${item.sku})?`, [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () =>
                              adminDeleteMobileProduct(item.id).catch((e) =>
                                Alert.alert('Error', e instanceof Error ? e.message : 'Unable to delete')
                              ),
                          },
                        ])
                      }
                      style={{
                        paddingHorizontal: 14,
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
              )}
            />
          </View>
        )}

        {tab === 'orders' && (
          <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
            {orders.length === 0 ? (
              <Text style={{ textAlign: 'center', marginTop: 40, color: colors.textMuted }}>
                No orders placed yet.
              </Text>
            ) : (
              orders.map((order) => (
                <View
                  key={order.id}
                  style={{
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    padding: 14,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                      {order.orderNumber}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.navy }}>
                      ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    {order.shippingAddress?.fullName || order.customerEmail || 'Customer'} ·{' '}
                    {order.orderType.toUpperCase()} · {order.paymentMethod.toUpperCase()} ({order.paymentStatus.toUpperCase()})
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {ORDER_STATUSES.map((status) => {
                      const active = order.orderStatus === status;
                      return (
                        <Pressable
                          key={status}
                          onPress={() =>
                            adminUpdateMobileOrderStatus(order.id, status).catch((e) =>
                              Alert.alert('Update Failed', e instanceof Error ? e.message : 'Unable to update')
                            )
                          }
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 7,
                            backgroundColor: active ? colors.aqua : colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: active ? colors.aqua : colors.border,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: active ? '#FFFFFF' : colors.textSecondary,
                            }}
                          >
                            {status.toUpperCase()}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}

        {tab === 'dealers' && (
          <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
            {dealers.length === 0 ? (
              <Text style={{ textAlign: 'center', marginTop: 40, color: colors.textMuted }}>
                No dealer applications submitted yet.
              </Text>
            ) : (
              dealers.map((dealer) => (
                <View
                  key={dealer.uid}
                  style={{
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    padding: 14,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary, flex: 1 }}>
                      {dealer.businessName}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: dealer.status === 'approved' ? colors.success : colors.warning,
                      }}
                    >
                      {dealer.status.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    GSTIN: {dealer.gstNumber} · {dealer.contactPerson} · {dealer.phone}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {dealer.businessAddress} {dealer.city ? `(${dealer.city})` : ''}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                    <Pressable
                      onPress={() =>
                        adminUpdateMobileDealerStatus(dealer.uid, 'approved').catch((e) =>
                          Alert.alert('Error', e instanceof Error ? e.message : 'Unable to approve')
                        )
                      }
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        backgroundColor: colors.successSoft,
                        paddingVertical: 9,
                        borderRadius: 8,
                      }}
                    >
                      <Check color={colors.success} size={15} />
                      <Text style={{ color: colors.success, fontWeight: '700', fontSize: 12 }}>Approve</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        adminUpdateMobileDealerStatus(dealer.uid, 'rejected').catch((e) =>
                          Alert.alert('Error', e instanceof Error ? e.message : 'Unable to reject')
                        )
                      }
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: colors.dangerSoft,
                        paddingVertical: 9,
                        borderRadius: 8,
                      }}
                    >
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>Reject</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}

        {tab === 'service' && (
          <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: 12 }}>
            {bookings.length === 0 ? (
              <Text style={{ textAlign: 'center', marginTop: 40, color: colors.textMuted }}>
                No technician service bookings yet.
              </Text>
            ) : (
              bookings.map((b) => (
                <View
                  key={b.id}
                  style={{
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    padding: 14,
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>{b.productName}</Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    {b.customerName} ({b.phone}) · {b.serviceType.toUpperCase()} · {b.preferredDate}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{b.address}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {SERVICE_STATUSES.map((status) => {
                      const active = b.status === status;
                      return (
                        <Pressable
                          key={status}
                          onPress={() =>
                            adminUpdateMobileServiceStatus(b.id, status).catch((e) =>
                              Alert.alert('Update Failed', e instanceof Error ? e.message : 'Unable to update')
                            )
                          }
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 6,
                            borderRadius: 7,
                            backgroundColor: active ? colors.aqua : colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: active ? colors.aqua : colors.border,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: active ? '#FFFFFF' : colors.textSecondary,
                            }}
                          >
                            {status.replace('_', ' ').toUpperCase()}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>

      {/* Product Create / Edit Modal */}
      <Modal visible={editorOpen} animationType="slide" onRequestClose={() => setEditorOpen(false)}>
        <SafeAreaProvider>
          <ScreenContainer backgroundColor={colors.card} insideModal avoidKeyboard>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: SPACING.md,
                borderBottomWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              <Text style={{ fontSize: 17, fontWeight: '800', color: colors.textPrimary }}>
                {editingId ? 'Edit Product' : 'Add New Product'}
              </Text>
              <Pressable onPress={() => setEditorOpen(false)} style={{ padding: 6 }}>
                <X color={colors.textPrimary} size={22} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flex: 1, backgroundColor: colors.canvas }}
              contentContainerStyle={{ padding: SPACING.md, gap: 12 }}
            >
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Product SKU</Text>
                <TextInput
                  value={sku}
                  onChangeText={setSku}
                  editable={!editingId}
                  placeholder="e.g. AP-RO-999"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  style={{
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 9,
                    padding: 11,
                    color: colors.textPrimary,
                    opacity: editingId ? 0.7 : 1,
                  }}
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Product Name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="AquaPure Pro RO..."
                  placeholderTextColor={colors.textMuted}
                  style={{
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 9,
                    padding: 11,
                    color: colors.textPrimary,
                  }}
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Category</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {MOBILE_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                    const active = categoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setCategoryId(cat.id)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 8,
                          backgroundColor: active ? colors.aqua : colors.card,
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
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Retail Price (₹)</Text>
                  <TextInput
                    value={retailPrice}
                    onChangeText={setRetailPrice}
                    keyboardType="numeric"
                    placeholder="18490"
                    placeholderTextColor={colors.textMuted}
                    style={{
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 9,
                      padding: 11,
                      color: colors.textPrimary,
                    }}
                  />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>B2B Price (₹)</Text>
                  <TextInput
                    value={wholesalePrice}
                    onChangeText={setWholesalePrice}
                    keyboardType="numeric"
                    placeholder="12900"
                    placeholderTextColor={colors.textMuted}
                    style={{
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 9,
                      padding: 11,
                      color: colors.textPrimary,
                    }}
                  />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Stock Qty</Text>
                  <TextInput
                    value={stockQty}
                    onChangeText={setStockQty}
                    keyboardType="numeric"
                    placeholder="25"
                    placeholderTextColor={colors.textMuted}
                    style={{
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 9,
                      padding: 11,
                      color: colors.textPrimary,
                    }}
                  />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Dealer MOQ</Text>
                  <TextInput
                    value={minBulkQty}
                    onChangeText={setMinBulkQty}
                    keyboardType="numeric"
                    placeholder="5"
                    placeholderTextColor={colors.textMuted}
                    style={{
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 9,
                      padding: 11,
                      color: colors.textPrimary,
                    }}
                  />
                </View>
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Description</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                  placeholder="Purification stages, capacity, warranty..."
                  placeholderTextColor={colors.textMuted}
                  style={{
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 9,
                    padding: 11,
                    minHeight: 84,
                    textAlignVertical: 'top',
                    color: colors.textPrimary,
                  }}
                />
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Published on Web & APK</Text>
                <Switch value={isPublished} onValueChange={setIsPublished} />
              </View>

              <Pressable
                disabled={savingProduct}
                onPress={handleSaveProduct}
                style={{
                  backgroundColor: colors.aqua,
                  paddingVertical: 15,
                  borderRadius: 11,
                  alignItems: 'center',
                  opacity: savingProduct ? 0.6 : 1,
                }}
              >
                {savingProduct ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>Save Product</Text>
                )}
              </Pressable>
            </ScrollView>
          </ScreenContainer>
        </SafeAreaProvider>
      </Modal>
    </ScreenContainer>
  );
};
