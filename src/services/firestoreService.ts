import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../firebase';
import {
  SEED_BANNERS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from '../data/seedProducts';
import type {
  AdminLog,
  AppNotification,
  Banner,
  CartItem,
  Category,
  Coupon,
  DealerAccount,
  DealerStatus,
  InventoryRecord,
  Order,
  OrderStatus,
  Product,
  Review,
  SavedAddress,
  ServiceBooking,
  ServiceStatus,
  UserProfile,
  UserRole,
} from '../types';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

const inFlightProfileCreations = new Map<string, Promise<UserProfile>>();

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  requestedRole: UserRole = 'customer'
): Promise<UserProfile> {
  const existingPromise = inFlightProfileCreations.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<UserProfile> => {
    const userRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }

      const effectiveRole: UserRole =
        email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
          ? 'admin'
          : requestedRole === 'dealer'
          ? 'dealer'
          : 'customer';

      const cleanName = (displayName || email.split('@')[0] || 'AquaPure User').trim().slice(0, 120);
      const profilePayload = {
        uid,
        email: email.trim().slice(0, 200),
        displayName: cleanName || 'AquaPure User',
        phone: '',
        role: effectiveRole,
        addresses: [],
        fcmTokens: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userRef, profilePayload);
      } catch (writeErr) {
        // If another concurrent listener/tab created the user doc milliseconds earlier, read it cleanly
        const raceSnap = await getDoc(userRef).catch(() => null);
        if (raceSnap && raceSnap.exists()) {
          return raceSnap.data() as UserProfile;
        }
        throw writeErr;
      }

      const createdSnap = await getDoc(userRef);
      return createdSnap.data() as UserProfile;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  })();

  inFlightProfileCreations.set(uid, run);
  try {
    return await run;
  } finally {
    inFlightProfileCreations.delete(uid);
  }
}

export async function updateUserAddresses(uid: string, addresses: SavedAddress[], phone?: string, displayName?: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const updates: Record<string, unknown> = {
      addresses: addresses.slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    if (typeof phone === 'string') updates.phone = phone.slice(0, 24);
    if (typeof displayName === 'string' && displayName.trim()) updates.displayName = displayName.trim().slice(0, 120);
    await updateDoc(doc(db, 'users', uid), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function registerDealerApplication(input: {
  uid: string;
  email: string;
  businessName: string;
  gstNumber: string;
  contactPerson: string;
  phone: string;
  businessAddress: string;
  city: string;
  state: string;
  postalCode: string;
}): Promise<void> {
  const path = `dealers/${input.uid}`;
  try {
    await setDoc(doc(db, 'dealers', input.uid), {
      uid: input.uid,
      email: input.email,
      businessName: input.businessName.trim().slice(0, 160),
      gstNumber: input.gstNumber.trim().toUpperCase().slice(0, 32),
      contactPerson: input.contactPerson.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 24),
      businessAddress: input.businessAddress.trim().slice(0, 300),
      city: input.city.trim().slice(0, 80),
      state: input.state.trim().slice(0, 80),
      postalCode: input.postalCode.trim().slice(0, 20),
      status: 'pending',
      discountTier: 'Standard Wholesale',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncCartToFirestore(uid: string, items: CartItem[]): Promise<void> {
  const path = `carts/${uid}`;
  try {
    await setDoc(doc(db, 'carts', uid), {
      userId: uid,
      items: items.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncWishlistToFirestore(uid: string, productIds: string[]): Promise<void> {
  const path = `wishlists/${uid}`;
  try {
    await setDoc(doc(db, 'wishlists', uid), {
      userId: uid,
      productIds: productIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createOrderInFirestore(orderData: Omit<Order, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `orders/${orderData.id}`;
  try {
    await setDoc(doc(db, 'orders', orderData.id), {
      ...orderData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: orderData.userId,
      title: `Order ${orderData.orderNumber} ${orderData.paymentStatus === 'failed' ? 'Payment Failed' : 'Confirmed'}`,
      body:
        orderData.paymentStatus === 'failed'
          ? `Payment failed for ${orderData.orderNumber}. You can retry checkout from your order history.`
          : `Your ${orderData.orderType} order (${orderData.items.length} item types) totaling INR ${orderData.totalAmount.toLocaleString('en-IN')} has been placed.`,
      type: orderData.paymentStatus === 'failed' ? 'payment' : 'order',
      targetScreen: 'orders',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cancelOwnOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createServiceBooking(
  booking: Omit<ServiceBooking, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeId('srv');
  const path = `serviceBookings/${id}`;
  try {
    await setDoc(doc(db, 'serviceBookings', id), {
      ...booking,
      id,
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: booking.userId,
      title: 'Service Request Received',
      body: `${booking.serviceType.replace('_', ' ')} booked for ${booking.productName} on ${booking.preferredDate}.`,
      type: 'service',
      targetScreen: 'service',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cancelOwnServiceBooking(bookingId: string): Promise<void> {
  const path = `serviceBookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'serviceBookings', bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitProductReview(input: {
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const id = makeId('rev');
  const path = `reviews/${id}`;
  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      productId: input.productId,
      userId: input.userId,
      userName: input.userName.slice(0, 100),
      rating: Math.max(1, Math.min(5, input.rating)),
      comment: input.comment.trim().slice(0, 800),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Admin Operations (with immutable Audit Logging) ---
async function logAdminAction(
  action: string,
  targetCollection: string,
  targetId: string,
  summary: string
): Promise<void> {
  const admin = auth.currentUser;
  if (!admin) return;
  const id = makeId('log');
  try {
    await setDoc(doc(db, 'adminLogs', id), {
      id,
      adminId: admin.uid,
      adminEmail: admin.email || BOOTSTRAPPED_ADMIN_EMAIL,
      action: action.slice(0, 100),
      targetCollection: targetCollection.slice(0, 60),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `adminLogs/${id}`);
  }
}

export async function seedFullCatalogToFirestore(): Promise<number> {
  try {
    const batch1 = writeBatch(db);
    for (const cat of SEED_CATEGORIES) {
      batch1.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const banner of SEED_BANNERS) {
      batch1.set(doc(db, 'banners', banner.id), {
        ...banner,
        createdAt: serverTimestamp(),
      });
    }
    for (const coupon of SEED_COUPONS) {
      batch1.set(doc(db, 'coupons', coupon.id), {
        ...coupon,
        createdAt: serverTimestamp(),
      });
    }
    await batch1.commit();

    // Commit products + inventory in chunks of 40 operations (Firestore batch limit = 500)
    const chunkSize = 25;
    for (let i = 0; i < SEED_PRODUCTS.length; i += chunkSize) {
      const slice = SEED_PRODUCTS.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const product of slice) {
        batch.set(doc(db, 'products', product.id), {
          ...product,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'inventory', product.id), {
          productId: product.id,
          sku: product.sku,
          productName: product.name,
          stockQty: product.stockQty,
          reorderLevel: Math.max(5, Math.floor(product.stockQty * 0.2)),
          warehouseLocation: 'Central Hub A-1',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    await logAdminAction(
      'SEED_CATALOG',
      'products',
      'batch_52',
      `Synced ${SEED_PRODUCTS.length} catalog products, ${SEED_CATEGORIES.length} categories, banners, and coupons.`
    );

    return SEED_PRODUCTS.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products');
  }
}

async function ensureCatalogSeeded(): Promise<void> {
  const anyProductSnap = await getDocs(query(collection(db, 'products'), limit(1)));
  if (anyProductSnap.empty) {
    await seedFullCatalogToFirestore();
  }
}

export async function adminSaveProduct(product: Product, isNew: boolean): Promise<void> {
  const path = `products/${product.id}`;
  try {
    await ensureCatalogSeeded();

    const existingSnap = await getDoc(doc(db, 'products', product.id));
    const payload = {
      ...product,
      updatedAt: serverTimestamp(),
      ...(isNew || !existingSnap.exists() ? { createdAt: serverTimestamp() } : {}),
    };
    if (isNew || !existingSnap.exists()) {
      await setDoc(doc(db, 'products', product.id), payload);
    } else {
      const { createdAt: _ignore, ...rest } = payload;
      await updateDoc(doc(db, 'products', product.id), rest);
    }
    await setDoc(doc(db, 'inventory', product.id), {
      productId: product.id,
      sku: product.sku,
      productName: product.name,
      stockQty: product.stockQty,
      reorderLevel: 10,
      warehouseLocation: 'Central Hub A-1',
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      isNew ? 'CREATE_PRODUCT' : 'UPDATE_PRODUCT',
      'products',
      product.id,
      `${isNew ? 'Created' : 'Updated'} ${product.sku} (${product.name}) — Retail INR ${product.retailPrice}, Wholesale INR ${product.wholesalePrice}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminDeleteProduct(productId: string, sku: string): Promise<void> {
  try {
    await ensureCatalogSeeded();
    await deleteDoc(doc(db, 'products', productId));
    await deleteDoc(doc(db, 'inventory', productId));
    await logAdminAction('DELETE_PRODUCT', 'products', productId, `Deleted product ${sku}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminSaveCategory(category: Category, isNew: boolean): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    await ensureCatalogSeeded();
    const existingSnap = await getDoc(doc(db, 'categories', category.id));
    if (isNew || !existingSnap.exists()) {
      await setDoc(doc(db, 'categories', category.id), {
        ...category,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', category.id), {
        name: category.name,
        slug: category.slug,
        description: category.description || '',
        isActive: category.isActive,
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminAction(
      isNew ? 'CREATE_CATEGORY' : 'UPDATE_CATEGORY',
      'categories',
      category.id,
      `${isNew ? 'Created' : 'Updated'} category ${category.name}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpdateOrderStatus(
  order: Order,
  newStatus: OrderStatus,
  trackingNote?: string
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      orderStatus: newStatus,
      trackingNote: trackingNote || `Order marked ${newStatus}`,
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: order.userId,
      title: `Order ${order.orderNumber} ${newStatus.toUpperCase()}`,
      body: trackingNote || `Your order status has been updated to ${newStatus}.`,
      type: 'order',
      targetScreen: 'orders',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await logAdminAction(
      'UPDATE_ORDER_STATUS',
      'orders',
      order.id,
      `Order ${order.orderNumber} transitioned from ${order.orderStatus} to ${newStatus}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateDealerStatus(
  dealer: DealerAccount,
  newStatus: DealerStatus,
  discountTier?: string
): Promise<void> {
  const path = `dealers/${dealer.uid}`;
  try {
    await updateDoc(doc(db, 'dealers', dealer.uid), {
      status: newStatus,
      discountTier: discountTier || dealer.discountTier || 'Standard Wholesale',
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: dealer.uid,
      title: `Dealer Account ${newStatus.toUpperCase()}`,
      body:
        newStatus === 'approved'
          ? `Congratulations ${dealer.businessName}! Your dealer account is approved for wholesale bulk ordering.`
          : `Your dealer account status has been updated to ${newStatus}. Contact partner support for details.`,
      type: 'dealer',
      targetScreen: 'dealer',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await logAdminAction(
      'UPDATE_DEALER_STATUS',
      'dealers',
      dealer.uid,
      `Dealer ${dealer.businessName} (${dealer.gstNumber}) status changed to ${newStatus}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateServiceBooking(
  booking: ServiceBooking,
  newStatus: ServiceStatus,
  technicianName?: string,
  technicianPhone?: string
): Promise<void> {
  const path = `serviceBookings/${booking.id}`;
  try {
    await updateDoc(doc(db, 'serviceBookings', booking.id), {
      status: newStatus,
      technicianName: technicianName ?? booking.technicianName ?? '',
      technicianPhone: technicianPhone ?? booking.technicianPhone ?? '',
      updatedAt: serverTimestamp(),
    });
    const notifId = makeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: booking.userId,
      title: `Service Booking ${newStatus.replace('_', ' ').toUpperCase()}`,
      body: technicianName
        ? `Technician ${technicianName} (${technicianPhone || 'Support'}) assigned for ${booking.productName}.`
        : `Your ${booking.serviceType.replace('_', ' ')} request is now ${newStatus.replace('_', ' ')}.`,
      type: 'service',
      targetScreen: 'service',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await logAdminAction(
      'UPDATE_SERVICE_BOOKING',
      'serviceBookings',
      booking.id,
      `Service ${booking.id} updated to ${newStatus}${technicianName ? ` (Tech: ${technicianName})` : ''}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminSaveCoupon(coupon: Coupon, isNew: boolean): Promise<void> {
  const path = `coupons/${coupon.id}`;
  try {
    await ensureCatalogSeeded();
    const existingSnap = await getDoc(doc(db, 'coupons', coupon.id));
    if (isNew || !existingSnap.exists()) {
      await setDoc(doc(db, 'coupons', coupon.id), {
        ...coupon,
        createdAt: serverTimestamp(),
      });
    } else {
      const { createdAt: _ignore, ...rest } = coupon;
      await updateDoc(doc(db, 'coupons', coupon.id), rest);
    }
    await logAdminAction(
      isNew ? 'CREATE_COUPON' : 'UPDATE_COUPON',
      'coupons',
      coupon.id,
      `Coupon ${coupon.code} (${coupon.discountValue} ${coupon.discountType}) saved`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminDeleteCoupon(couponId: string, code: string): Promise<void> {
  try {
    await ensureCatalogSeeded();
    await deleteDoc(doc(db, 'coupons', couponId));
    await logAdminAction('DELETE_COUPON', 'coupons', couponId, `Deleted coupon ${code}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
  }
}

export async function adminSaveBanner(banner: Banner, isNew: boolean): Promise<void> {
  const path = `banners/${banner.id}`;
  try {
    await ensureCatalogSeeded();
    const existingSnap = await getDoc(doc(db, 'banners', banner.id));
    if (isNew || !existingSnap.exists()) {
      await setDoc(doc(db, 'banners', banner.id), {
        ...banner,
        createdAt: serverTimestamp(),
      });
    } else {
      const { createdAt: _ignore, ...rest } = banner;
      await updateDoc(doc(db, 'banners', banner.id), rest);
    }
    await logAdminAction(
      isNew ? 'CREATE_BANNER' : 'UPDATE_BANNER',
      'banners',
      banner.id,
      `Banner "${banner.title}" saved`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminDeleteBanner(bannerId: string, title: string): Promise<void> {
  try {
    await ensureCatalogSeeded();
    await deleteDoc(doc(db, 'banners', bannerId));
    await logAdminAction('DELETE_BANNER', 'banners', bannerId, `Deleted banner "${title}"`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `banners/${bannerId}`);
  }
}

export async function adminSendNotification(input: {
  userId: string;
  title: string;
  body: string;
  type: AppNotification['type'];
}): Promise<void> {
  const id = makeId('notif');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: input.userId || 'all',
      title: input.title.trim().slice(0, 140),
      body: input.body.trim().slice(0, 500),
      type: input.type,
      targetScreen: 'home',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await logAdminAction(
      'SEND_NOTIFICATION',
      'notifications',
      id,
      `Sent "${input.title}" to ${input.userId || 'all'}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchReviewsForProduct(productId: string): Promise<Review[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', productId),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Review);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function fetchAdminLogs(): Promise<AdminLog[]> {
  try {
    const q = query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'adminLogs');
  }
}

export async function fetchAllInventory(): Promise<InventoryRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'inventory'));
    return snap.docs.map((d) => d.data() as InventoryRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'inventory');
  }
}
