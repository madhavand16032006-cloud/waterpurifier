import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'customer' | 'dealer' | 'admin';

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  fullName?: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  addresses?: SavedAddress[];
  fcmTokens?: string[];
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  sortOrder?: number;
  isActive: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ProductSpecifications {
  purificationStages: string;
  storageCapacity: string;
  flowRate: string;
  tdsRange: string;
  powerRating: string;
  dimensions: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName?: string;
  description: string;
  imageUrl: string;
  retailPrice: number;
  wholesalePrice: number;
  minBulkQty: number;
  stockQty: number;
  warrantyMonths: number;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isPublished: boolean;
  specifications: ProductSpecifications;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface InventoryRecord {
  productId: string;
  sku: string;
  productName?: string;
  stockQty: number;
  reorderLevel: number;
  warehouseLocation?: string;
  updatedAt?: Timestamp | string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  minBulkQty: number;
}

export interface Cart {
  userId: string;
  items: CartItem[];
  updatedAt?: Timestamp | string;
}

export interface Wishlist {
  userId: string;
  productIds: string[];
  updatedAt?: Timestamp | string;
}

export type DealerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface DealerAccount {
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
  status: DealerStatus;
  discountTier?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type OrderStatus =
  | 'placed'
  | 'approved'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

export type PaymentMethod = 'razorpay' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail?: string;
  orderType: 'customer' | 'dealer';
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentVerificationToken?: string;
  orderStatus: OrderStatus;
  shippingAddress: SavedAddress;
  trackingNote?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ServiceType = 'installation' | 'maintenance' | 'repair' | 'filter_replacement';
export type ServiceStatus =
  | 'requested'
  | 'approved'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface ServiceBooking {
  id: string;
  userId: string;
  customerName: string;
  phone: string;
  serviceType: ServiceType;
  productName: string;
  preferredDate: string;
  preferredSlot?: string;
  address: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
  status: ServiceStatus;
  technicianName?: string;
  technicianPhone?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type NotificationType = 'order' | 'payment' | 'dealer' | 'service' | 'promo';

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: NotificationType;
  targetScreen?: string;
  isRead: boolean;
  createdAt?: Timestamp | string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  applicableRole: 'all' | 'customer' | 'dealer';
  isActive: boolean;
  expiresAt?: string;
  createdAt?: Timestamp | string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt?: Timestamp | string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  ctaLabel?: string;
  targetCategory?: string;
  audience: 'all' | 'customer' | 'dealer';
  isActive: boolean;
  sortOrder?: number;
  createdAt?: Timestamp | string;
}

export interface AdminLog {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt?: Timestamp | string;
}
