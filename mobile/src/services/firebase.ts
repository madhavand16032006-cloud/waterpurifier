import { initializeApp, getApps } from 'firebase/app';
import { getAuth, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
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

export async function dispatchMobileEmailSmsNotification(payload: {
  eventType: 'order_placed' | 'dealer_applied' | 'service_booked';
  title: string;
  message: string;
  recipientEmail?: string;
  recipientPhone?: string;
  notifyAdmin?: boolean;
  metadata?: Record<string, string | number>;
}): Promise<void> {
  try {
    const user = auth.currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      await fetch(`${API_BASE_URL}/api/notifications/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Non-blocking notification dispatch; Firestore write remains source of truth
  }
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

  const recordOrderNotification = async () => {
    const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const bodyText = `Your ${input.orderType} order (${input.items.length} item type(s)) totaling INR ${Math.round(
      input.totalAmount
    ).toLocaleString('en-IN')} has been placed.`;
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: user.uid,
      title: `Order ${orderNumber} Confirmed`,
      body: bodyText.slice(0, 500),
      type: 'order',
      targetScreen: 'orders',
      isRead: false,
      createdAt: serverTimestamp(),
    }).catch(() => undefined);

    void dispatchMobileEmailSmsNotification({
      eventType: 'order_placed',
      title: `Order ${orderNumber} Confirmed`,
      message: bodyText,
      recipientEmail: user.email || undefined,
      recipientPhone: input.shippingAddress.phone,
      notifyAdmin: true,
      metadata: {
        Order: orderNumber,
        Channel: input.orderType.toUpperCase(),
        Total: `INR ${Math.round(input.totalAmount).toLocaleString('en-IN')}`,
        Payment: `${input.paymentMethod.toUpperCase()} (${input.paymentStatus.toUpperCase()})`,
      },
    });
  };

  try {
    await setDoc(doc(db, 'orders', id), payload);
    await recordOrderNotification();
    return { id, orderNumber };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('permission') || msg.includes('insufficient')) {
      await user.reload().catch(() => undefined);
      await user.getIdToken(true).catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        await setDoc(doc(db, 'orders', id), payload);
        await recordOrderNotification();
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
    const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const bodyText = `${input.serviceType.replace('_', ' ')} booked for ${input.productName} on ${input.preferredDate}.`;
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: user.uid,
      title: 'Service Request Received',
      body: bodyText.slice(0, 500),
      type: 'service',
      targetScreen: 'service',
      isRead: false,
      createdAt: serverTimestamp(),
    }).catch(() => undefined);

    void dispatchMobileEmailSmsNotification({
      eventType: 'service_booked',
      title: 'Service Request Received',
      message: bodyText,
      recipientEmail: user.email || undefined,
      recipientPhone: input.phone,
      notifyAdmin: true,
      metadata: {
        Service: input.serviceType.replace('_', ' ').toUpperCase(),
        Product: input.productName,
        Date: input.preferredDate,
      },
    });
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
    const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const bodyText = `Your B2B dealership application for ${input.businessName.trim()} (${input.gstNumber.trim().toUpperCase()}) is pending Admin verification.`;
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: user.uid,
      title: 'Dealer Application Submitted',
      body: bodyText.slice(0, 500),
      type: 'dealer',
      targetScreen: 'dealer',
      isRead: false,
      createdAt: serverTimestamp(),
    }).catch(() => undefined);

    void dispatchMobileEmailSmsNotification({
      eventType: 'dealer_applied',
      title: 'Dealer Application Submitted',
      message: bodyText,
      recipientEmail: user.email || undefined,
      recipientPhone: input.phone,
      notifyAdmin: true,
      metadata: {
        Business: input.businessName.trim(),
        GSTIN: input.gstNumber.trim().toUpperCase(),
      },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `dealers/${user.uid}`);
  }
}

export async function syncMobileWishlist(productIds: string[]): Promise<void> {
  const user = await requireVerifiedSession();
  const cleanIds = productIds.filter((id) => typeof id === 'string' && id.trim().length > 0).slice(0, 100);
  try {
    await setDoc(doc(db, 'wishlists', user.uid), {
      userId: user.uid,
      productIds: cleanIds,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `wishlists/${user.uid}`);
  }
}

export async function submitMobileReview(input: {
  productId: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const user = await requireVerifiedSession();
  const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const safeComment = input.comment.trim().slice(0, 800);
  if (safeComment.length < 2) {
    throw new Error('Please write at least 2 characters for your review.');
  }
  const safeName = (user.displayName || user.email?.split('@')[0] || 'AquaPure User').trim().slice(0, 100);
  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      productId: input.productId,
      userId: user.uid,
      userName: safeName,
      rating: Math.max(1, Math.min(5, Math.round(input.rating))),
      comment: safeComment,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function markMobileNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch {
    // Broadcast ('all') notifications cannot be mutated by non-admins; ignore cleanly
  }
}

export function formatMobileAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Authentication failed');
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/wrong-password') ||
    raw.includes('auth/user-not-found')
  ) {
    return "Incorrect password, or this email signed in with Google on the website and doesn't have an app password yet. Tap 'Forgot Password / Set Password for Google Email' below to set one, or tap 'Create Account' if new.";
  }
  if (raw.includes('auth/email-already-in-use')) {
    return "This email already has an account (possibly via Google Sign-In). Switch to 'Sign In' and tap 'Forgot Password / Set Password for Google Email' to set a password.";
  }
  if (raw.includes('auth/too-many-requests')) {
    return "Too many login attempts. Wait a moment or tap 'Forgot Password / Set Password for Google Email'.";
  }
  return raw;
}
