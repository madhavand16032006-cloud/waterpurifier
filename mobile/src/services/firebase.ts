import { initializeApp, getApps } from 'firebase/app';
import { getAuth, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { MOBILE_CATALOG, type MobileProduct } from '../data/catalog';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    { experimentalForceLongPolling: true },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;
export const auth = getAuth(app);

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://waterpurifier-hazel.vercel.app';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(error instanceof Error ? error.message : 'Firestore operation failed');
}

export async function testMobileFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore client is offline. Verify Firebase configuration.');
      return false;
    }
    return true;
  }
}

export interface MobileUserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: 'customer' | 'dealer' | 'admin';
}

export interface MobileDealerProfile {
  uid: string;
  email: string;
  businessName: string;
  gstNumber: string;
  contactPerson: string;
  phone: string;
  businessAddress: string;
  city?: string;
  state?: string;
  postalCode?: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  discountTier?: string;
}

export async function ensureMobileUserProfile(
  firebaseUser: User,
  preferredRole: 'customer' | 'dealer' = 'customer',
  displayNameOverride?: string
): Promise<MobileUserProfile> {
  const ref = doc(db, 'users', firebaseUser.uid);
  const safeName = (
    displayNameOverride ||
    firebaseUser.displayName ||
    firebaseUser.email?.split('@')[0] ||
    'AquaPure User'
  )
    .trim()
    .slice(0, 120);

  if (!firebaseUser.emailVerified) {
    return {
      uid: firebaseUser.uid,
      email: (firebaseUser.email || '').trim().slice(0, 200),
      displayName: safeName,
      role: preferredRole,
    };
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as MobileUserProfile;
    }

    const payload = {
      uid: firebaseUser.uid,
      email: (firebaseUser.email || '').trim().slice(0, 200),
      displayName: safeName || 'AquaPure User',
      role: preferredRole,
      addresses: [],
      fcmTokens: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: payload.uid,
      email: payload.email,
      displayName: payload.displayName,
      role: preferredRole,
    };
  } catch (err) {
    const retry = await getDoc(ref).catch(() => null);
    if (retry?.exists()) return retry.data() as MobileUserProfile;
    handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export interface SubmitOrderInput {
  orderType: 'customer' | 'dealer';
  items: Array<{
    productId: string;
    sku: string;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode?: string;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentVerificationToken?: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    postalCode: string;
  };
}

async function requireVerifiedSession(): Promise<User> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in from the Account tab first.');
  if (!user.emailVerified) {
    await user.reload().catch(() => undefined);
  }
  const latestUser = auth.currentUser;
  if (!latestUser || !latestUser.emailVerified) {
    throw new Error('Please verify your email address first, then tap "I Verified — Refresh".');
  }
  // Force-refresh ID token so request.auth.token.email_verified is true in Firestore rules
  await latestUser.getIdToken(true);
  await new Promise((resolve) => setTimeout(resolve, 120));
  return latestUser;
}

export async function submitMobileOrder(input: SubmitOrderInput): Promise<{ id: string; orderNumber: string }> {
  const user = await requireVerifiedSession();

  const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const orderNumber = `AP-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

  const payload: Record<string, unknown> = {
    id,
    orderNumber,
    userId: user.uid,
    customerEmail: (user.email || '').trim().slice(0, 200),
    orderType: input.orderType,
    items: input.items.slice(0, 50),
    subtotal: Math.max(0, Math.round(input.subtotal)),
    deliveryFee: Math.max(0, Math.round(input.deliveryFee)),
    discountAmount: Math.max(0, Math.round(input.discountAmount)),
    totalAmount: Math.max(0, Math.round(input.totalAmount)),
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
    orderStatus: 'placed',
    shippingAddress: input.shippingAddress,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.couponCode) payload.couponCode = input.couponCode.trim().slice(0, 40);
  if (input.razorpayOrderId) payload.razorpayOrderId = input.razorpayOrderId.trim().slice(0, 100);
  if (input.razorpayPaymentId) payload.razorpayPaymentId = input.razorpayPaymentId.trim().slice(0, 100);
  if (input.paymentVerificationToken) {
    payload.paymentVerificationToken = input.paymentVerificationToken.trim().slice(0, 200);
  }

  try {
    await setDoc(doc(db, 'orders', id), payload);
    return { id, orderNumber };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('permission') || msg.includes('insufficient')) {
      await user.reload().catch(() => undefined);
      await user.getIdToken(true).catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        await setDoc(doc(db, 'orders', id), payload);
        return { id, orderNumber };
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, `orders/${id}`);
      }
    }
    handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
  }
}

export async function cancelMobileOrder(orderId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export interface SubmitServiceBookingInput {
  customerName: string;
  phone: string;
  serviceType: 'installation' | 'maintenance' | 'repair' | 'filter_replacement';
  productName: string;
  preferredDate: string;
  preferredSlot?: string;
  address: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export async function submitMobileServiceBooking(input: SubmitServiceBookingInput): Promise<string> {
  const user = await requireVerifiedSession();

  const id = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload: Record<string, unknown> = {
    id,
    userId: user.uid,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 24),
    serviceType: input.serviceType,
    productName: input.productName.trim().slice(0, 160),
    preferredDate: input.preferredDate.trim().slice(0, 40),
    address: input.address.trim().slice(0, 300),
    status: 'requested',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.preferredSlot) payload.preferredSlot = input.preferredSlot.trim().slice(0, 60);
  if (typeof input.latitude === 'number') payload.latitude = input.latitude;
  if (typeof input.longitude === 'number') payload.longitude = input.longitude;
  if (input.notes) payload.notes = input.notes.trim().slice(0, 500);

  try {
    await setDoc(doc(db, 'serviceBookings', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `serviceBookings/${id}`);
  }
}

export async function submitDealerApplication(input: {
  businessName: string;
  gstNumber: string;
  contactPerson: string;
  phone: string;
  businessAddress: string;
  city?: string;
  state?: string;
  postalCode?: string;
}): Promise<void> {
  const user = await requireVerifiedSession();

  const payload: Record<string, unknown> = {
    uid: user.uid,
    email: (user.email || '').trim().slice(0, 200),
    businessName: input.businessName.trim().slice(0, 160),
    gstNumber: input.gstNumber.trim().toUpperCase().slice(0, 32),
    contactPerson: input.contactPerson.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 24),
    businessAddress: input.businessAddress.trim().slice(0, 300),
    status: 'pending',
    discountTier: 'Standard Partner',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.city) payload.city = input.city.trim().slice(0, 80);
  if (input.state) payload.state = input.state.trim().slice(0, 80);
  if (input.postalCode) payload.postalCode = input.postalCode.trim().slice(0, 20);

  try {
    await setDoc(doc(db, 'dealers', user.uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `dealers/${user.uid}`);
  }
}

export interface AdminSaveMobileProductInput {
  id?: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  description?: string;
  imageUrl?: string;
  retailPrice: number;
  wholesalePrice: number;
  minBulkQty: number;
  stockQty: number;
  warrantyMonths?: number;
  rating?: number;
  reviewCount?: number;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  isPublished: boolean;
  specifications?: Record<string, string>;
}

function toValidDocId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (cleaned || `prod_${Date.now()}`).slice(0, 120);
}

export async function adminSaveMobileProduct(input: AdminSaveMobileProductInput): Promise<string> {
  await requireVerifiedSession();

  const id = toValidDocId(input.id || `prod_${input.sku}`);
  const sku = input.sku.trim().slice(0, 40);
  const name = input.name.trim().slice(0, 160);
  const retailPrice = Math.max(0, Math.round(input.retailPrice));
  const wholesalePrice = Math.max(0, Math.round(input.wholesalePrice));
  const minBulkQty = Math.max(1, Math.round(input.minBulkQty));
  const stockQty = Math.max(0, Math.round(input.stockQty));

  if (sku.length < 3) throw new Error('SKU must be at least 3 characters.');
  if (name.length < 2) throw new Error('Product name must be at least 2 characters.');

  const ref = doc(db, 'products', id);
  const existingSnap = await getDoc(ref);

  const baseFields: Record<string, unknown> = {
    id,
    sku,
    name,
    categoryId: input.categoryId,
    categoryName: input.categoryName.trim().slice(0, 80),
    description: (input.description || 'Precision AquaPure filtration system').trim().slice(0, 2500),
    retailPrice,
    wholesalePrice,
    minBulkQty,
    stockQty,
    warrantyMonths: Math.max(0, Math.round(input.warrantyMonths ?? 12)),
    rating: typeof input.rating === 'number' ? Math.min(5, Math.max(0, input.rating)) : 4.7,
    reviewCount: typeof input.reviewCount === 'number' ? Math.max(0, Math.round(input.reviewCount)) : 0,
    isFeatured: Boolean(input.isFeatured),
    isBestSeller: Boolean(input.isBestSeller),
    isPublished: Boolean(input.isPublished),
    specifications: input.specifications || {},
    updatedAt: serverTimestamp(),
  };

  if (input.imageUrl && input.imageUrl.trim()) {
    baseFields.imageUrl = input.imageUrl.trim().slice(0, 500);
  }

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'inventory', id), {
      productId: id,
      sku,
      productName: name,
      stockQty,
      reorderLevel: Math.max(5, minBulkQty),
      warehouseLocation: 'Central Fulfillment Hub',
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);

    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
  }
}

export async function adminDeleteMobileProduct(productId: string): Promise<void> {
  await requireVerifiedSession();
  try {
    await deleteDoc(doc(db, 'products', productId));
    await deleteDoc(doc(db, 'inventory', productId)).catch(() => undefined);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminSeedMobileCatalog(): Promise<number> {
  await requireVerifiedSession();
  try {
    const existingSnap = await getDocs(collection(db, 'products'));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    let createdCount = 0;

    for (const item of MOBILE_CATALOG as MobileProduct[]) {
      if (existingIds.has(item.id)) continue;
      await setDoc(doc(db, 'products', item.id), {
        id: item.id,
        sku: item.sku,
        name: item.name,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        description: item.description,
        retailPrice: item.retailPrice,
        wholesalePrice: item.wholesalePrice,
        minBulkQty: item.minBulkQty,
        stockQty: item.stockQty,
        warrantyMonths: item.warrantyMonths,
        rating: item.rating,
        reviewCount: item.reviewCount,
        isFeatured: item.isFeatured,
        isBestSeller: item.isBestSeller,
        isPublished: item.isPublished,
        specifications: item.specifications || {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdCount += 1;
    }
    return createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products/seed');
  }
}

export async function adminUpdateMobileOrderStatus(
  orderId: string,
  orderStatus: 'placed' | 'approved' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'rejected'
): Promise<void> {
  await requireVerifiedSession();
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminUpdateMobileDealerStatus(
  dealerId: string,
  status: 'pending' | 'approved' | 'rejected' | 'suspended'
): Promise<void> {
  await requireVerifiedSession();
  try {
    await updateDoc(doc(db, 'dealers', dealerId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `dealers/${dealerId}`);
  }
}

export async function adminUpdateMobileServiceStatus(
  bookingId: string,
  status: 'requested' | 'approved' | 'assigned' | 'in_progress' | 'completed' | 'cancelled'
): Promise<void> {
  await requireVerifiedSession();
  try {
    await updateDoc(doc(db, 'serviceBookings', bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `serviceBookings/${bookingId}`);
  }
}
