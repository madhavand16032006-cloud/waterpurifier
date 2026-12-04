import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  SEED_BANNERS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from '../data/seedProducts';
import {
  ensureUserProfile,
  registerDealerApplication,
  syncCartToFirestore,
  syncWishlistToFirestore,
} from '../services/firestoreService';
import { resolveProductImageUrl } from '../utils/productVisuals';
import type {
  AppNotification,
  Banner,
  CartItem,
  Category,
  Coupon,
  DealerAccount,
  Order,
  Product,
  ServiceBooking,
  UserProfile,
  UserRole,
} from '../types';

export type WorkspacePortal = 'customer' | 'dealer' | 'admin';

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  dealerAccount: DealerAccount | null;
  isAdmin: boolean;
  isApprovedDealer: boolean;
  portal: WorkspacePortal;
  setPortal: (p: WorkspacePortal) => void;
  authModalOpen: boolean;
  openAuthModal: (preferredTab?: 'customer' | 'dealer') => void;
  closeAuthModal: () => void;
  authModalTab: 'customer' | 'dealer';
  products: Product[];
  categories: Category[];
  banners: Banner[];
  coupons: Coupon[];
  catalogFromFirestore: boolean;
  catalogLoading: boolean;
  cartItems: CartItem[];
  dealerCartItems: CartItem[];
  wishlistIds: string[];
  orders: Order[];
  allOrders: Order[];
  allDealers: DealerAccount[];
  allUsers: UserProfile[];
  allServiceBookings: ServiceBooking[];
  serviceBookings: ServiceBooking[];
  notifications: AppNotification[];
  unreadNotificationCount: number;
  addToCart: (product: Product, qty?: number, isDealerMode?: boolean) => void;
  updateCartQty: (productId: string, qty: number, isDealerMode?: boolean) => void;
  removeFromCart: (productId: string, isDealerMode?: boolean) => void;
  clearCart: (isDealerMode?: boolean) => void;
  toggleWishlist: (productId: string) => void;
  signInWithGoogle: (roleChoice?: UserRole) => Promise<void>;
  signInEmail: (email: string, pass: string) => Promise<void>;
  registerEmail: (input: {
    email: string;
    password: string;
    displayName: string;
    role: 'customer' | 'dealer';
    dealerDetails?: {
      businessName: string;
      gstNumber: string;
      contactPerson: string;
      phone: string;
      businessAddress: string;
      city: string;
      state: string;
      postalCode: string;
    };
  }) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  markBroadcastNotificationRead: (notificationId: string) => void;
  readBroadcastIds: string[];
  toast: { message: string; type: 'info' | 'success' | 'error' } | null;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const GUEST_CART_KEY = 'aquapure_guest_cart_v1';
const DEALER_CART_KEY = 'aquapure_dealer_cart_v1';
const BROADCAST_READ_KEY = 'aquapure_broadcast_read_v1';
const PENDING_DEALER_PREFIX = 'aquapure_pending_dealer_v1_';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

function logSnapshotError(error: unknown, operationType: OperationType, path: string): void {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    userId: auth.currentUser?.uid ?? null,
    emailVerified: auth.currentUser?.emailVerified ?? null,
  };
  console.warn('Firestore Listener Warning:', JSON.stringify(errInfo));
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const ms = new Date(val).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  return 0;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [dealerAccount, setDealerAccount] = useState<DealerAccount | null>(null);
  const [portal, setPortalState] = useState<WorkspacePortal>('customer');

  const setPortal = useCallback((nextPortal: WorkspacePortal) => {
    setPortalState(nextPortal);
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
  }, []);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'customer' | 'dealer'>('customer');

  const [fsProducts, setFsProducts] = useState<Product[]>([]);
  const [fsCategories, setFsCategories] = useState<Category[]>([]);
  const [fsBanners, setFsBanners] = useState<Banner[]>([]);
  const [fsCoupons, setFsCoupons] = useState<Coupon[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [cartItems, setCartItems] = useState<CartItem[]>(() => readJsonStorage<CartItem[]>(GUEST_CART_KEY, []));
  const [dealerCartItems, setDealerCartItems] = useState<CartItem[]>(() => readJsonStorage<CartItem[]>(DEALER_CART_KEY, []));
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [serviceBookings, setServiceBookings] = useState<ServiceBooking[]>([]);
  const [personalNotifications, setPersonalNotifications] = useState<AppNotification[]>([]);
  const [broadcastNotifications, setBroadcastNotifications] = useState<AppNotification[]>([]);
  const [readBroadcastIds, setReadBroadcastIds] = useState<string[]>(() => readJsonStorage<string[]>(BROADCAST_READ_KEY, []));

  // Prevent stale Firestore cart snapshots from resurrecting items right after local cart mutations/clears
  const lastLocalCartWriteRef = React.useRef<number>(0);
  const cartInitializedRef = React.useRef<string | null>(null);

  // Admin collections
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allDealers, setAllDealers] = useState<DealerAccount[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allServiceBookings, setAllServiceBookings] = useState<ServiceBooking[]>([]);

  const [toast, setToast] = useState<{ message: string; type: 'info' | 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const isAdmin = useMemo(() => {
    if (!firebaseUser) return false;
    if (
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified
    ) {
      return true;
    }
    return userProfile?.role === 'admin' && firebaseUser.emailVerified;
  }, [firebaseUser, userProfile]);

  const isApprovedDealer = useMemo(() => {
    return Boolean(dealerAccount && dealerAccount.status === 'approved');
  }, [dealerAccount]);

  const bootstrapVerifiedUser = useCallback(async (user: User, preferredRole?: UserRole) => {
    const storedRole = (localStorage.getItem(`aquapure_role_${user.uid}`) as UserRole | null) || undefined;
    const pendingRole = preferredRole || (sessionStorage.getItem('aquapure_pending_role') as UserRole) || storedRole || 'customer';
    sessionStorage.removeItem('aquapure_pending_role');

    if (!user.emailVerified) {
      // Unverified email users cannot write to Firestore per strict security rules; provide in-memory profile until verified
      const localPendingDealer = readJsonStorage<{
        businessName: string;
        gstNumber: string;
        contactPerson: string;
        phone: string;
        businessAddress: string;
        city: string;
        state: string;
        postalCode: string;
      } | null>(`${PENDING_DEALER_PREFIX}${user.uid}`, null);

      const nowIso = new Date().toISOString();
      setUserProfile({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'AquaPure Member',
        phone: localPendingDealer?.phone || '',
        role: localPendingDealer ? 'dealer' : pendingRole,
        addresses: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      return;
    }

    const profile = await ensureUserProfile(
      user.uid,
      user.email || '',
      user.displayName || 'AquaPure Member',
      pendingRole
    );
    setUserProfile(profile);

    // Flush any queued dealer registration created prior to email verification
    const queuedDealer = readJsonStorage<{
      businessName: string;
      gstNumber: string;
      contactPerson: string;
      phone: string;
      businessAddress: string;
      city: string;
      state: string;
      postalCode: string;
    } | null>(`${PENDING_DEALER_PREFIX}${user.uid}`, null);
    if (queuedDealer) {
      await registerDealerApplication({
        uid: user.uid,
        email: user.email || '',
        ...queuedDealer,
      });
      try {
        localStorage.removeItem(`${PENDING_DEALER_PREFIX}${user.uid}`);
      } catch {
        // Ignore storage error
      }
    }
  }, []);

  // Listen to public catalog collections
  useEffect(() => {
    const qProducts = isAdmin
      ? query(collection(db, 'products'))
      : query(collection(db, 'products'), where('isPublished', '==', true));

    const unsubProducts = onSnapshot(
      qProducts,
      (snap) => {
        setFsProducts(snap.docs.map((d) => d.data() as Product));
        setCatalogLoading(false);
      },
      (err) => {
        logSnapshotError(err, OperationType.LIST, 'products');
        setCatalogLoading(false);
      }
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        setFsCategories(snap.docs.map((d) => d.data() as Category));
      },
      (err) => logSnapshotError(err, OperationType.LIST, 'categories')
    );

    const qBanners = isAdmin
      ? query(collection(db, 'banners'))
      : query(collection(db, 'banners'), where('isActive', '==', true));
    const unsubBanners = onSnapshot(
      qBanners,
      (snap) => {
        setFsBanners(snap.docs.map((d) => d.data() as Banner));
      },
      (err) => logSnapshotError(err, OperationType.LIST, 'banners')
    );

    return () => {
      unsubProducts();
      unsubCategories();
      unsubBanners();
    };
  }, [isAdmin]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await bootstrapVerifiedUser(user);
        } catch (err) {
          console.error('Profile bootstrap warning:', err);
        }
      } else {
        cartInitializedRef.current = null;
        setUserProfile(null);
        setDealerAccount(null);
        setWishlistIds([]);
        setOrders([]);
        setServiceBookings([]);
        setPersonalNotifications([]);
        setBroadcastNotifications([]);
        setAllOrders([]);
        setAllDealers([]);
        setAllUsers([]);
        setAllServiceBookings([]);
        setCartItems(readJsonStorage<CartItem[]>(GUEST_CART_KEY, []));
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [bootstrapVerifiedUser]);

  // User-scoped Firestore listeners (only attached when authenticated!)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) setUserProfile(snap.data() as UserProfile);
      },
      (err) => logSnapshotError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubDealer = onSnapshot(
      doc(db, 'dealers', uid),
      (snap) => {
        setDealerAccount(snap.exists() ? (snap.data() as DealerAccount) : null);
      },
      (err) => logSnapshotError(err, OperationType.GET, `dealers/${uid}`)
    );

    const unsubCart = onSnapshot(
      doc(db, 'carts', uid),
      (snap) => {
        // Ignore stale server snapshots arriving immediately after a local add/update/clear
        if (Date.now() - lastLocalCartWriteRef.current < 2500) {
          return;
        }
        const isFirstSyncForUser = cartInitializedRef.current !== uid;
        cartInitializedRef.current = uid;

        if (snap.exists()) {
          const remoteItems = (snap.data().items as CartItem[]) || [];
          if (remoteItems.length > 0) {
            setCartItems(remoteItems);
            writeJsonStorage(GUEST_CART_KEY, remoteItems);
          } else if (isFirstSyncForUser) {
            const localGuest = readJsonStorage<CartItem[]>(GUEST_CART_KEY, []);
            if (localGuest.length > 0 && auth.currentUser?.emailVerified) {
              lastLocalCartWriteRef.current = Date.now();
              syncCartToFirestore(uid, localGuest).catch((err) =>
                logSnapshotError(err, OperationType.WRITE, `carts/${uid}`)
              );
            } else {
              setCartItems([]);
              writeJsonStorage(GUEST_CART_KEY, []);
            }
          } else {
            setCartItems([]);
            writeJsonStorage(GUEST_CART_KEY, []);
          }
        } else if (isFirstSyncForUser) {
          const localGuest = readJsonStorage<CartItem[]>(GUEST_CART_KEY, []);
          if (localGuest.length > 0 && auth.currentUser?.emailVerified) {
            lastLocalCartWriteRef.current = Date.now();
            syncCartToFirestore(uid, localGuest).catch((err) =>
              logSnapshotError(err, OperationType.WRITE, `carts/${uid}`)
            );
          }
        }
      },
      (err) => logSnapshotError(err, OperationType.GET, `carts/${uid}`)
    );

    const unsubWishlist = onSnapshot(
      doc(db, 'wishlists', uid),
      (snap) => {
        if (snap.exists()) {
          setWishlistIds((snap.data().productIds as string[]) || []);
        }
      },
      (err) => logSnapshotError(err, OperationType.GET, `wishlists/${uid}`)
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('userId', '==', uid), orderBy('createdAt', 'desc')),
      (snap) => setOrders(snap.docs.map((d) => d.data() as Order)),
      (err) => logSnapshotError(err, OperationType.LIST, 'orders')
    );

    const unsubServices = onSnapshot(
      query(collection(db, 'serviceBookings'), where('userId', '==', uid), orderBy('createdAt', 'desc')),
      (snap) => setServiceBookings(snap.docs.map((d) => d.data() as ServiceBooking)),
      (err) => logSnapshotError(err, OperationType.LIST, 'serviceBookings')
    );

    const unsubPersonalNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', uid), orderBy('createdAt', 'desc')),
      (snap) => setPersonalNotifications(snap.docs.map((d) => d.data() as AppNotification)),
      (err) => logSnapshotError(err, OperationType.LIST, 'notifications')
    );

    const unsubBroadcastNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', 'all'), orderBy('createdAt', 'desc')),
      (snap) => setBroadcastNotifications(snap.docs.map((d) => d.data() as AppNotification)),
      (err) => logSnapshotError(err, OperationType.LIST, 'notifications')
    );

    const unsubCoupons = onSnapshot(
      isAdmin
        ? query(collection(db, 'coupons'))
        : query(collection(db, 'coupons'), where('isActive', '==', true)),
      (snap) => setFsCoupons(snap.docs.map((d) => d.data() as Coupon)),
      (err) => logSnapshotError(err, OperationType.LIST, 'coupons')
    );

    return () => {
      unsubUser();
      unsubDealer();
      unsubCart();
      unsubWishlist();
      unsubOrders();
      unsubServices();
      unsubPersonalNotifs();
      unsubBroadcastNotifs();
      unsubCoupons();
    };
  }, [authReady, firebaseUser, isAdmin]);

  // Admin-only listeners
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) return;

    const unsubAllOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
      (snap) => setAllOrders(snap.docs.map((d) => d.data() as Order)),
      (err) => logSnapshotError(err, OperationType.LIST, 'orders')
    );

    const unsubAllDealers = onSnapshot(
      collection(db, 'dealers'),
      (snap) => setAllDealers(snap.docs.map((d) => d.data() as DealerAccount)),
      (err) => logSnapshotError(err, OperationType.LIST, 'dealers')
    );

    const unsubAllUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => setAllUsers(snap.docs.map((d) => d.data() as UserProfile)),
      (err) => logSnapshotError(err, OperationType.LIST, 'users')
    );

    const unsubAllServices = onSnapshot(
      query(collection(db, 'serviceBookings'), orderBy('createdAt', 'desc')),
      (snap) => setAllServiceBookings(snap.docs.map((d) => d.data() as ServiceBooking)),
      (err) => logSnapshotError(err, OperationType.LIST, 'serviceBookings')
    );

    return () => {
      unsubAllOrders();
      unsubAllDealers();
      unsubAllUsers();
      unsubAllServices();
    };
  }, [authReady, firebaseUser, isAdmin]);

  const notifications = useMemo(() => {
    const merged = new Map<string, AppNotification>();
    for (const n of personalNotifications) {
      merged.set(n.id, n);
    }
    for (const n of broadcastNotifications) {
      merged.set(n.id, {
        ...n,
        isRead: n.isRead || readBroadcastIds.includes(n.id),
      });
    }
    return Array.from(merged.values()).sort(
      (a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt)
    );
  }, [personalNotifications, broadcastNotifications, readBroadcastIds]);

  const markBroadcastNotificationRead = useCallback((notificationId: string) => {
    setReadBroadcastIds((prev) => {
      if (prev.includes(notificationId)) return prev;
      const next = [notificationId, ...prev].slice(0, 100);
      writeJsonStorage(BROADCAST_READ_KEY, next);
      return next;
    });
  }, []);

  const products = useMemo(() => {
    const base = fsProducts.length > 0 ? fsProducts : SEED_PRODUCTS;
    return base.map((p) => ({
      ...p,
      imageUrl: resolveProductImageUrl(p),
    }));
  }, [fsProducts]);

  const categories = useMemo(
    () => (fsCategories.length > 0 ? fsCategories : SEED_CATEGORIES),
    [fsCategories]
  );

  const banners = useMemo(
    () => (fsBanners.length > 0 ? fsBanners : SEED_BANNERS),
    [fsBanners]
  );

  const coupons = useMemo(
    () => (fsCoupons.length > 0 ? fsCoupons : SEED_COUPONS),
    [fsCoupons]
  );

  const addToCart = useCallback(
    (product: Product, qty = 1, isDealerMode = false) => {
      if (isDealerMode) {
        const effectiveQty = Math.max(qty, product.minBulkQty);
        setDealerCartItems((prev) => {
          const existing = prev.find((i) => i.productId === product.id);
          const next = existing
            ? prev.map((i) =>
                i.productId === product.id
                  ? { ...i, quantity: i.quantity + qty }
                  : i
              )
            : [
                ...prev,
                {
                  productId: product.id,
                  sku: product.sku,
                  name: product.name,
                  imageUrl: resolveProductImageUrl(product),
                  unitPrice: product.wholesalePrice,
                  quantity: effectiveQty,
                  minBulkQty: product.minBulkQty,
                },
              ];
          writeJsonStorage(DEALER_CART_KEY, next);
          return next;
        });
        showToast(`Added ${effectiveQty} x ${product.name} to wholesale cart`, 'success');
        return;
      }

      setCartItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        const next = existing
          ? prev.map((i) =>
              i.productId === product.id
                ? { ...i, quantity: i.quantity + qty }
                : i
            )
          : [
              ...prev,
              {
                productId: product.id,
                sku: product.sku,
                name: product.name,
                imageUrl: resolveProductImageUrl(product),
                unitPrice: product.retailPrice,
                quantity: qty,
                minBulkQty: 1,
              },
            ];
        writeJsonStorage(GUEST_CART_KEY, next);
        const activeUser = auth.currentUser || firebaseUser;
        if (activeUser?.emailVerified) {
          lastLocalCartWriteRef.current = Date.now();
          syncCartToFirestore(activeUser.uid, next).catch((err) =>
            logSnapshotError(err, OperationType.WRITE, `carts/${activeUser.uid}`)
          );
        }
        return next;
      });
      showToast(`Added ${product.name} to cart`, 'success');
    },
    [firebaseUser, showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, qty: number, isDealerMode = false) => {
      if (isDealerMode) {
        setDealerCartItems((prev) => {
          const next = prev
            .map((i) =>
              i.productId === productId
                ? { ...i, quantity: qty <= 0 ? 0 : Math.max(qty, i.minBulkQty) }
                : i
            )
            .filter((i) => i.quantity > 0);
          writeJsonStorage(DEALER_CART_KEY, next);
          return next;
        });
        return;
      }
      setCartItems((prev) => {
        const next = prev
          .map((i) => (i.productId === productId ? { ...i, quantity: qty } : i))
          .filter((i) => i.quantity > 0);
        writeJsonStorage(GUEST_CART_KEY, next);
        const activeUser = auth.currentUser || firebaseUser;
        if (activeUser?.emailVerified) {
          lastLocalCartWriteRef.current = Date.now();
          syncCartToFirestore(activeUser.uid, next).catch((err) =>
            logSnapshotError(err, OperationType.WRITE, `carts/${activeUser.uid}`)
          );
        }
        return next;
      });
    },
    [firebaseUser]
  );

  const removeFromCart = useCallback(
    (productId: string, isDealerMode = false) => {
      if (isDealerMode) {
        setDealerCartItems((prev) => {
          const next = prev.filter((i) => i.productId !== productId);
          writeJsonStorage(DEALER_CART_KEY, next);
          return next;
        });
        return;
      }
      setCartItems((prev) => {
        const next = prev.filter((i) => i.productId !== productId);
        writeJsonStorage(GUEST_CART_KEY, next);
        const activeUser = auth.currentUser || firebaseUser;
        if (activeUser?.emailVerified) {
          lastLocalCartWriteRef.current = Date.now();
          syncCartToFirestore(activeUser.uid, next).catch((err) =>
            logSnapshotError(err, OperationType.WRITE, `carts/${activeUser.uid}`)
          );
        }
        return next;
      });
    },
    [firebaseUser]
  );

  const clearCart = useCallback(
    (isDealerMode = false) => {
      if (isDealerMode) {
        setDealerCartItems([]);
        writeJsonStorage(DEALER_CART_KEY, []);
        return;
      }
      lastLocalCartWriteRef.current = Date.now();
      setCartItems([]);
      writeJsonStorage(GUEST_CART_KEY, []);
      const activeUser = auth.currentUser || firebaseUser;
      if (activeUser?.emailVerified) {
        syncCartToFirestore(activeUser.uid, []).catch((err) =>
          logSnapshotError(err, OperationType.WRITE, `carts/${activeUser.uid}`)
        );
      }
    },
    [firebaseUser]
  );

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (!firebaseUser) {
        setAuthModalOpen(true);
        showToast('Please sign in to save items to your wishlist.', 'info');
        return;
      }
      if (!firebaseUser.emailVerified) {
        showToast('Please verify your email address first to sync your wishlist.', 'info');
        return;
      }
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        syncWishlistToFirestore(firebaseUser.uid, next).catch((err) =>
          logSnapshotError(err, OperationType.WRITE, `wishlists/${firebaseUser.uid}`)
        );
        showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist', 'success');
        return next;
      });
    },
    [firebaseUser, showToast]
  );

  const signInWithGoogle = useCallback(
    async (roleChoice: UserRole = 'customer') => {
      sessionStorage.setItem('aquapure_pending_role', roleChoice);
      const cred = await signInWithPopup(auth, googleProvider);
      writeJsonStorage(`aquapure_role_${cred.user.uid}`, roleChoice);
      await bootstrapVerifiedUser(cred.user, roleChoice);
      setAuthModalOpen(false);
      showToast(`Signed in as ${cred.user.displayName || cred.user.email}`, 'success');
    },
    [bootstrapVerifiedUser, showToast]
  );

  const signInEmail = useCallback(
    async (email: string, pass: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user);
        showToast('Verification email sent. Please verify your email before placing orders.', 'info');
      } else {
        await bootstrapVerifiedUser(cred.user);
        showToast(`Welcome back, ${cred.user.displayName || cred.user.email}`, 'success');
      }
      setAuthModalOpen(false);
    },
    [bootstrapVerifiedUser, showToast]
  );

  const registerEmail = useCallback(
    async (input: {
      email: string;
      password: string;
      displayName: string;
      role: 'customer' | 'dealer';
      dealerDetails?: {
        businessName: string;
        gstNumber: string;
        contactPerson: string;
        phone: string;
        businessAddress: string;
        city: string;
        state: string;
        postalCode: string;
      };
    }) => {
      sessionStorage.setItem('aquapure_pending_role', input.role);
      const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
      writeJsonStorage(`aquapure_role_${cred.user.uid}`, input.role);
      await updateProfile(cred.user, { displayName: input.displayName.trim() });

      if (input.role === 'dealer' && input.dealerDetails) {
        writeJsonStorage(`${PENDING_DEALER_PREFIX}${cred.user.uid}`, input.dealerDetails);
      }

      await sendEmailVerification(cred.user);

      // Email/password registrations start unverified; queue profile creation until verified to satisfy Firestore rules
      if (cred.user.emailVerified) {
        await bootstrapVerifiedUser(cred.user, input.role);
      } else {
        const nowIso = new Date().toISOString();
        setUserProfile({
          uid: cred.user.uid,
          email: input.email.trim(),
          displayName: input.displayName.trim(),
          phone: input.dealerDetails?.phone || '',
          role: input.role,
          addresses: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      setAuthModalOpen(false);
      showToast(
        input.role === 'dealer'
          ? 'Dealer account created. Click the verification link sent to your email to submit your GST application.'
          : 'Account created. Please check your inbox and verify your email to enable checkout & orders.',
        'success'
      );
    },
    [bootstrapVerifiedUser, showToast]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast(`Verification link re-sent to ${auth.currentUser.email}`, 'success');
  }, [showToast]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      await bootstrapVerifiedUser(updatedUser);
      showToast('Email verified! Full checkout and account features unlocked.', 'success');
      return true;
    }
    showToast('Email is not verified yet. Please click the link in your inbox.', 'info');
    return false;
  }, [bootstrapVerifiedUser, showToast]);

  const resetPassword = useCallback(
    async (email: string) => {
      await sendPasswordResetEmail(auth, email.trim());
      showToast(`Password reset instructions sent to ${email.trim()}`, 'success');
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setPortal('customer');
    showToast('Signed out of AquaPure Commerce', 'info');
  }, [showToast]);

  const openAuthModal = useCallback((preferredTab: 'customer' | 'dealer' = 'customer') => {
    setAuthModalTab(preferredTab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const value: AppContextValue = {
    authReady,
    firebaseUser,
    userProfile,
    dealerAccount,
    isAdmin,
    isApprovedDealer,
    portal,
    setPortal,
    authModalOpen,
    openAuthModal,
    closeAuthModal,
    authModalTab,
    products,
    categories,
    banners,
    coupons,
    catalogFromFirestore: fsProducts.length > 0,
    catalogLoading,
    cartItems,
    dealerCartItems,
    wishlistIds,
    orders,
    allOrders,
    allDealers,
    allUsers,
    allServiceBookings,
    serviceBookings,
    notifications,
    unreadNotificationCount,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    toggleWishlist,
    signInWithGoogle,
    signInEmail,
    registerEmail,
    resetPassword,
    logout,
    resendVerificationEmail,
    refreshVerificationStatus,
    markBroadcastNotificationRead,
    readBroadcastIds,
    toast,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
