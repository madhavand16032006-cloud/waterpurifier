import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  Boxes,
  Building2,
  ChevronDown,
  ClipboardList,
  Database,
  ExternalLink,
  FileText,
  FolderTree,
  LayoutDashboard,
  Package,
  Plus,
  RefreshCw,
  ShieldAlert,
  Tag,
  Trash2,
  Upload,
  Users,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSET_IMAGES } from '../../data/seedProducts';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import firebaseConfig from '../../../firebase-applet-config.json';
import {
  FIRESTORE_EXPLORER_COLLECTIONS,
  adminDeleteBanner,
  adminDeleteCoupon,
  adminDeleteProduct,
  adminSaveBanner,
  adminSaveCategory,
  adminSaveCoupon,
  adminSaveProduct,
  adminSendNotification,
  adminUpdateDealerStatus,
  adminUpdateOrderStatus,
  adminUpdateServiceBooking,
  fetchAdminLogs,
  fetchAllInventory,
  fetchFirestoreCollectionDocs,
  makeId,
  seedFullCatalogToFirestore,
  type FirestoreDocumentPreview,
  type FirestoreExplorerCollection,
} from '../../services/firestoreService';
import {
  getNotificationServerStatus,
  uploadProductImageCloudinary,
  type NotificationChannelHealth,
} from '../../services/paymentService';
import type {
  AdminLog,
  Banner,
  Category,
  Coupon,
  InventoryRecord,
  OrderStatus,
  Product,
  ServiceStatus,
} from '../../types';

type AdminSection =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'categories'
  | 'orders'
  | 'dealers'
  | 'services'
  | 'customers'
  | 'promotions'
  | 'notifications'
  | 'database'
  | 'logs';

export const AdminDashboard: React.FC = () => {
  const {
    firebaseUser,
    isAdmin,
    setPortal,
    products,
    categories,
    banners,
    coupons,
    catalogFromFirestore,
    allOrders,
    allDealers,
    allUsers,
    allServiceBookings,
    openAuthModal,
    showToast,
  } = useApp();

  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [adminLogs, setAdminLogs] = useState<AdminLog[]>([]);
  const [inventoryList, setInventoryList] = useState<InventoryRecord[]>([]);

  // Product editor modal/drawer state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Coupon form state
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percentage' | 'flat'>('percentage');
  const [couponVal, setCouponVal] = useState(10);
  const [couponMin, setCouponMin] = useState(1000);
  const [couponRole, setCouponRole] = useState<'all' | 'customer' | 'dealer'>('all');

  // Banner form state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerAudience, setBannerAudience] = useState<'all' | 'customer' | 'dealer'>('all');

  // Notification broadcast state
  const [notifTarget, setNotifTarget] = useState('all');
  const [notifEmail, setNotifEmail] = useState('');
  const [notifPhone, setNotifPhone] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<'promo' | 'order' | 'dealer' | 'service'>('promo');
  const [channelHealth, setChannelHealth] = useState<NotificationChannelHealth | null>(null);

  // Technician assignment input map
  const [techNameMap, setTechNameMap] = useState<Record<string, string>>({});
  const [techPhoneMap, setTechPhoneMap] = useState<Record<string, string>>({});

  // Firestore database viewer state
  const [dbCollection, setDbCollection] = useState<FirestoreExplorerCollection>('orders');
  const [dbDocs, setDbDocs] = useState<FirestoreDocumentPreview[]>([]);
  const [dbLoading, setDbLoading] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const loadDatabaseCollection = React.useCallback(async (colName: FirestoreExplorerCollection) => {
    setDbLoading(true);
    setDbError(null);
    try {
      const docs = await fetchFirestoreCollectionDocs(colName);
      setDbDocs(docs);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Unable to load collection');
      setDbDocs([]);
    } finally {
      setDbLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    if (section === 'logs') {
      fetchAdminLogs().then(setAdminLogs).catch(console.error);
    }
    if (section === 'inventory') {
      fetchAllInventory().then(setInventoryList).catch(console.error);
    }
    if (section === 'notifications') {
      getNotificationServerStatus().then(setChannelHealth).catch(() => undefined);
    }
    if (section === 'database') {
      loadDatabaseCollection(dbCollection).catch(() => undefined);
    }
  }, [isAdmin, section, dbCollection, loadDatabaseCollection]);

  const kpis = useMemo(() => {
    const paidOrders = allOrders.filter((o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'rejected');
    const revenue = paidOrders.reduce((s, o) => s + o.totalAmount, 0);
    const pendingDealers = allDealers.filter((d) => d.status === 'pending').length;
    const openServices = allServiceBookings.filter(
      (s) => s.status !== 'completed' && s.status !== 'cancelled'
    ).length;
    const lowStock = products.filter((p) => p.stockQty <= 15).length;

    return {
      revenue,
      orderCount: allOrders.length,
      customerCount: allUsers.filter((u) => u.role === 'customer').length,
      dealerCount: allDealers.length,
      pendingDealers,
      openServices,
      lowStock,
    };
  }, [allOrders, allDealers, allUsers, allServiceBookings, products]);

  const categoryChartData = useMemo(() => {
    const counts = new Map<string, { name: string; skus: number; stock: number }>();
    for (const p of products) {
      const key = p.categoryName || p.categoryId;
      const prev = counts.get(key) || { name: key.split(' ')[0], skus: 0, stock: 0 };
      prev.skus += 1;
      prev.stock += p.stockQty;
      counts.set(key, prev);
    }
    return Array.from(counts.values());
  }, [products]);

  const revenueChartData = useMemo(() => {
    return [
      {
        channel: 'Customer Retail',
        revenue: allOrders
          .filter((o) => o.orderType === 'customer' && o.orderStatus !== 'cancelled')
          .reduce((s, o) => s + o.totalAmount, 0),
        orders: allOrders.filter((o) => o.orderType === 'customer').length,
      },
      {
        channel: 'Dealer B2B',
        revenue: allOrders
          .filter((o) => o.orderType === 'dealer' && o.orderStatus !== 'cancelled')
          .reduce((s, o) => s + o.totalAmount, 0),
        orders: allOrders.filter((o) => o.orderType === 'dealer').length,
      },
    ];
  }, [allOrders]);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-[#0A1D37] mx-auto" />
        <h1 className="text-2xl font-bold text-[#0A1D37]">Admin Console Sign In Required</h1>
        <p className="text-sm text-slate-600">
          Sign in with your verified administrator account ({BOOTSTRAPPED_ADMIN_EMAIL}) to access catalog, order, dealer, and service desk controls.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('customer')}
          className="px-6 py-3 bg-[#0A1D37] text-white text-sm font-semibold rounded-xl hover:bg-[#132B4D]"
        >
          Sign In to Admin Console
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-red-600 mx-auto" />
        <h1 className="text-xl font-bold text-[#0A1D37]">Administrator Role Required</h1>
        <p className="text-sm text-slate-600">
          Signed in as <span className="font-mono">{firebaseUser.email}</span>. Access to the Admin Web Dashboard is restricted by Firestore security rules to verified administrators.
        </p>
      </div>
    );
  }

  const handleSeedDatabase = async () => {
    setSeeding(true);
    try {
      const count = await seedFullCatalogToFirestore();
      showToast(`Synchronized ${count} products, categories, inventory, banners, and coupons to Firestore.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Synchronization failed', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const openNewProductEditor = () => {
    setIsNewProduct(true);
    setEditingProduct({
      id: makeId('prod'),
      sku: `AP-NEW-${Math.floor(100 + Math.random() * 900)}`,
      name: '',
      categoryId: categories[0]?.id || 'cat_ro_purifiers',
      categoryName: categories[0]?.name || 'RO Water Purifiers',
      description: '',
      imageUrl: ASSET_IMAGES.countertopRo,
      retailPrice: 14900,
      wholesalePrice: 10500,
      minBulkQty: 5,
      stockQty: 25,
      warrantyMonths: 24,
      rating: 4.8,
      reviewCount: 0,
      isFeatured: false,
      isBestSeller: false,
      isPublished: true,
      specifications: {
        purificationStages: '7 Stages RO+UV+Alkaline',
        storageCapacity: '10 Liters',
        flowRate: '18 LPH',
        tdsRange: 'Up to 2000 ppm',
        powerRating: '45W / 24V DC',
        dimensions: '380 x 250 x 480 mm',
      },
    });
  };

  const handleCloudinaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;
    setUploadingImg(true);
    try {
      const url = await uploadProductImageCloudinary(file);
      setEditingProduct({ ...editingProduct, imageUrl: url });
      showToast('Uploaded image to Cloudinary', 'success');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Cloudinary credentials not configured; select one of the built-in studio assets below.',
        'info'
      );
    } finally {
      setUploadingImg(false);
    }
  };

  const navItems: Array<{ id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Analytics Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products & Pricing', icon: Package },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'orders', label: 'Orders', icon: ClipboardList },
    { id: 'dealers', label: 'Dealers', icon: Building2 },
    { id: 'services', label: 'Service Desk', icon: Wrench },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'promotions', label: 'Coupons & Banners', icon: Tag },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'database', label: 'Firestore Database', icon: Database },
    { id: 'logs', label: 'Audit Logs', icon: FileText },
  ];

  const activeNavItem = navItems.find((i) => i.id === section) || navItems[0];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Admin Navigation Switcher (< lg) */}
      <div className="lg:hidden bg-[#0A1D37] text-white px-4 py-3 border-b border-slate-800">
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-sky-300 uppercase tracking-wider">
              Admin Operations Console
            </p>
            <p className="text-sm font-semibold text-white truncate">{activeNavItem.label}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-medium shrink-0">
            Sections
            <ChevronDown className={`w-4 h-4 transition-transform ${mobileNavOpen ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {mobileNavOpen && (
          <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
                    active
                      ? 'bg-[#0284C7] text-white font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setPortal('customer');
              }}
              className="col-span-2 flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-white/10 text-sky-200 hover:bg-white/20"
            >
              Back to Storefront
            </button>
          </div>
        )}
      </div>

      {/* Desktop Admin Sidebar (lg+) */}
      <aside className="hidden lg:block lg:w-64 bg-[#0A1D37] text-slate-200 p-4 shrink-0">
        <div className="mb-5 px-2.5 pt-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            Operations Console
          </p>
          <p className="text-sm font-semibold text-white truncate mt-0.5">{firebaseUser.email}</p>
        </div>

        <nav className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0284C7] text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPortal('customer')}
            className="mt-4 px-3 py-2 text-xs font-semibold rounded-lg bg-white/10 text-sky-200 hover:bg-white/20 hover:text-white text-left transition-colors"
          >
            Back to Storefront
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 min-w-0">
        {!catalogFromFirestore && (
          <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0A1D37]">
                  Initialize Firestore Catalog (52 Products + Inventory + Coupons + Banners)
                </p>
                <p className="text-xs text-slate-600">
                  Your Cloud Firestore products collection is currently empty. Sync the 52 water purifier SKUs now.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDatabase}
              className="px-4 py-2.5 bg-[#0A1D37] text-white text-xs font-semibold rounded-lg hover:bg-[#132B4D] whitespace-nowrap shrink-0"
            >
              {seeding ? 'Syncing Firestore...' : 'Initialize 52-Product Catalog'}
            </button>
          </div>
        )}

        {/* OVERVIEW */}
        {section === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-[#0A1D37]">Executive Operations Overview</h1>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDatabase}
                className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100"
              >
                {seeding ? 'Syncing...' : 'Sync 52-Product Catalog'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              {[
                { label: 'Total Revenue', val: `INR ${kpis.revenue.toLocaleString('en-IN')}` },
                { label: 'Total Orders', val: String(kpis.orderCount) },
                { label: 'Customers', val: String(kpis.customerCount) },
                { label: 'Dealers (Pending)', val: `${kpis.dealerCount} (${kpis.pendingDealers})` },
                { label: 'Open Service Tasks', val: String(kpis.openServices) },
                { label: 'Low Stock SKUs', val: String(kpis.lowStock) },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">{stat.label}</p>
                  <p className="text-lg font-bold text-[#0A1D37] font-mono tabular-nums mt-1">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[#0A1D37]">Catalog Stock by Category</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="stock" fill="#0A1D37" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[#0A1D37]">Revenue by Channel (INR)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="channel" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="revenue" fill="#0284C7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS & PRICING */}
        {section === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-bold text-[#0A1D37]">
                Products &amp; Pricing ({products.length} SKUs)
              </h1>
              <button
                type="button"
                onClick={openNewProductEditor}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0A1D37] text-white text-xs font-semibold rounded-lg hover:bg-[#132B4D]"
              >
                <Plus className="w-4 h-4" />
                Add Product
              </button>
            </div>

            {editingProduct && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                <h2 className="text-base font-bold text-[#0A1D37]">
                  {isNewProduct ? 'Create New Product' : `Edit ${editingProduct.sku}`}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    placeholder="SKU"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    placeholder="Product Name"
                    className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <select
                    value={editingProduct.categoryId}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.id === e.target.value);
                      setEditingProduct({
                        ...editingProduct,
                        categoryId: e.target.value,
                        categoryName: cat?.name || '',
                      });
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={editingProduct.retailPrice}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, retailPrice: Number(e.target.value) })
                    }
                    placeholder="Retail Price"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="number"
                    value={editingProduct.wholesalePrice}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        wholesalePrice: Number(e.target.value),
                      })
                    }
                    placeholder="Wholesale Price"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="number"
                    value={editingProduct.stockQty}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stockQty: Number(e.target.value) })
                    }
                    placeholder="Stock Qty"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="number"
                    value={editingProduct.minBulkQty}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, minBulkQty: Number(e.target.value) })
                    }
                    placeholder="Dealer Min Bulk Qty"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={editingProduct.isPublished}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isPublished: e.target.checked })
                      }
                    />
                    Published on Storefront
                  </label>
                </div>

                <textarea
                  rows={2}
                  value={editingProduct.description}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  placeholder="Product technical description"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium bg-slate-100 border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-200">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload via Cloudinary'}</span>
                    <input type="file" accept="image/*" onChange={handleCloudinaryUpload} className="hidden" />
                  </label>
                  <select
                    value={editingProduct.imageUrl}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                    }
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value={ASSET_IMAGES.heroKitchen}>Studio: Horizon Kitchen RO</option>
                    <option value={ASSET_IMAGES.countertopRo}>Studio: Countertop Smart RO</option>
                    <option value={ASSET_IMAGES.copperAlkalineRo}>Studio: Copper Alkaline RO</option>
                    <option value={ASSET_IMAGES.uvWallPurifier}>Studio: Wall UV+UF Purifier</option>
                    <option value={ASSET_IMAGES.commercialRo}>Studio: Commercial RO Plant</option>
                    <option value={ASSET_IMAGES.dispenser}>Studio: Water Dispenser</option>
                    <option value={ASSET_IMAGES.filterKit}>Studio: 5-Stage Filter Kit</option>
                    <option value={ASSET_IMAGES.roMembrane}>Studio: TFC Membrane &amp; Sediment</option>
                    <option value={ASSET_IMAGES.pumpParts}>Studio: Booster Pump &amp; Fittings</option>
                    <option value={ASSET_IMAGES.uvLampValve}>Studio: UV-C Lamp &amp; Valve</option>
                    <option value={ASSET_IMAGES.tankFaucet}>Studio: RO Tank &amp; Steel Faucet</option>
                    <option value={ASSET_IMAGES.tdsMeter}>Studio: Digital TDS Meter</option>
                  </select>
                  <input
                    type="url"
                    value={editingProduct.imageUrl}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                    }
                    placeholder="Or paste https:// product image URL..."
                    className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (editingProduct.sku.trim().length < 3 || editingProduct.name.trim().length < 2) {
                        showToast('SKU (3+ chars) and Product Name (2+ chars) are required.', 'error');
                        return;
                      }
                      try {
                        await adminSaveProduct(editingProduct, isNewProduct);
                        setEditingProduct(null);
                        showToast('Product saved to Firestore', 'success');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Unable to save product', 'error');
                      }
                    }}
                    className="px-4 py-2 bg-[#0A1D37] text-white text-xs font-semibold rounded-lg"
                  >
                    Save Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4 text-right">Retail (INR)</th>
                    <th className="py-3 px-4 text-right">Wholesale (INR)</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono">{p.sku}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 max-w-xs truncate">
                        {p.name}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {p.retailPrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0284C7]">
                        {p.wholesalePrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{p.stockQty}</td>
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await adminSaveProduct({ ...p, isPublished: !p.isPublished }, false);
                              showToast(
                                `${p.sku} ${!p.isPublished ? 'published' : 'unpublished'}`,
                                'success'
                              );
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'Update failed', 'error');
                            }
                          }}
                          className="underline text-slate-700"
                        >
                          {p.isPublished ? 'Published' : 'Unpublished'}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewProduct(false);
                            setEditingProduct(p);
                          }}
                          className="text-[#0284C7] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await adminDeleteProduct(p.id, p.sku);
                              showToast(`Deleted product ${p.sku}`, 'info');
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
                            }
                          }}
                          className="text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* INVENTORY */}
        {section === 'inventory' && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-[#0A1D37]">Warehouse Inventory Ledger</h1>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[560px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4 text-right">Stock Qty</th>
                    <th className="py-3 px-4 text-right">Reorder Threshold</th>
                    <th className="py-3 px-4">Health</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(inventoryList.length > 0
                    ? inventoryList
                    : products.map((p) => ({
                        productId: p.id,
                        sku: p.sku,
                        productName: p.name,
                        stockQty: p.stockQty,
                        reorderLevel: 10,
                      }))
                  ).map((inv) => (
                    <tr key={inv.productId}>
                      <td className="py-2.5 px-4 font-mono">{inv.sku}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{inv.productName}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{inv.stockQty}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{inv.reorderLevel}</td>
                      <td className="py-2.5 px-4">
                        {inv.stockQty <= inv.reorderLevel ? 'Low Stock — Reorder' : 'Healthy'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CATEGORIES */}
        {section === 'categories' && (
          <div className="space-y-5">
            <h1 className="text-xl font-bold text-[#0A1D37]">Category Management</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const cleanSlug = catSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
                if (catName.trim().length < 2 || cleanSlug.length < 2) {
                  showToast('Category name and valid slug (2+ chars) are required.', 'error');
                  return;
                }
                try {
                  const cat: Category = {
                    id: makeId('cat'),
                    name: catName.trim(),
                    slug: cleanSlug,
                    description: catDesc.trim(),
                    isActive: true,
                    sortOrder: categories.length + 1,
                  };
                  await adminSaveCategory(cat, true);
                  setCatName('');
                  setCatSlug('');
                  setCatDesc('');
                  showToast('Category saved', 'success');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Unable to save category', 'error');
                }
              }}
              className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category Name"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="slug-name"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Description"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-[#0A1D37] text-white text-xs font-semibold rounded-lg">
                Add Category
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {categories.map((c) => (
                <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-4 flex justify-between items-center gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{c.name}</p>
                    <p className="text-xs text-slate-500 font-mono truncate">{c.slug}</p>
                  </div>
                  <span className="text-xs text-slate-600 shrink-0">{c.isActive ? 'Active' : 'Hidden'}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {section === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-xl font-bold text-[#0A1D37]">Order Fulfillment Workflow</h1>
              <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                Live Firestore Sync · {allOrders.length} orders
              </span>
            </div>
            {allOrders.length === 0 ? (
              <p className="text-sm text-slate-500">No orders placed yet.</p>
            ) : (
              <div className="space-y-3">
                {allOrders.map((order) => (
                  <div key={order.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-sm font-bold font-mono text-[#0A1D37]">
                        {order.orderNumber} · {order.orderType.toUpperCase()}
                      </p>
                      <p className="text-xs text-slate-600 break-words">
                        {order.shippingAddress?.recipientName || order.shippingAddress?.fullName || 'Customer'} ({order.shippingAddress?.phone || 'No phone'}) · {order.customerEmail} ·{' '}
                        {[order.shippingAddress?.city, order.shippingAddress?.state].filter(Boolean).join(', ')}
                      </p>
                      <p className="text-xs text-slate-700 break-words">
                        Items: {order.items.map((item) => `${item.quantity} x ${item.name}`).join(', ')}
                      </p>
                      <p className="text-xs text-slate-600 font-mono break-all">
                        Payment: {order.paymentMethod.toUpperCase()} ({order.paymentStatus.toUpperCase()})
                        {order.razorpayPaymentId ? ` · Razorpay ID: ${order.razorpayPaymentId}` : ''}
                      </p>
                      <p className="text-xs font-mono font-semibold text-slate-900">
                        Total: INR {order.totalAmount.toLocaleString('en-IN')} · Current: {order.orderStatus.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(['approved', 'processing', 'shipped', 'delivered', 'rejected', 'cancelled'] as OrderStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={order.orderStatus === st}
                          onClick={async () => {
                            try {
                              await adminUpdateOrderStatus(order, st);
                              showToast(`Order ${order.orderNumber} updated to ${st}`, 'success');
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'Order update failed', 'error');
                            }
                          }}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border capitalize ${
                            order.orderStatus === st
                              ? 'bg-[#0A1D37] text-white border-[#0A1D37]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* DEALERS */}
        {section === 'dealers' && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-[#0A1D37]">Dealer B2B Approvals &amp; Accounts</h1>
            {allDealers.length === 0 ? (
              <p className="text-sm text-slate-500">No dealer applications registered yet.</p>
            ) : (
              <div className="space-y-3">
                {allDealers.map((dealer) => (
                  <div key={dealer.uid} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-base font-bold text-[#0A1D37]">{dealer.businessName}</p>
                      <p className="text-xs text-slate-600 font-mono break-all">
                        GSTIN: {dealer.gstNumber} · {dealer.email} · {dealer.phone}
                      </p>
                      <p className="text-xs text-slate-500">
                        {dealer.businessAddress}, {dealer.city} · Status: <span className="font-semibold uppercase text-slate-900">{dealer.status}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminUpdateDealerStatus(dealer, 'approved', 'Authorized Partner Tier');
                            showToast(`${dealer.businessName} approved`, 'success');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Approval failed', 'error');
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#0284C7] text-white rounded-lg hover:bg-sky-700"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminUpdateDealerStatus(dealer, 'suspended');
                            showToast(`${dealer.businessName} suspended`, 'info');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Suspend failed', 'error');
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-amber-100 text-amber-900 rounded-lg hover:bg-amber-200"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminUpdateDealerStatus(dealer, 'rejected');
                            showToast(`${dealer.businessName} rejected`, 'info');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Reject failed', 'error');
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-red-100 text-red-800 rounded-lg hover:bg-red-200"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SERVICE DESK */}
        {section === 'services' && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-[#0A1D37]">Service Desk &amp; Technician Dispatch</h1>
            {allServiceBookings.length === 0 ? (
              <p className="text-sm text-slate-500">No service requests yet.</p>
            ) : (
              <div className="space-y-3">
                {allServiceBookings.map((srv) => (
                  <div key={srv.id} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0A1D37]">
                          {srv.customerName} ({srv.phone}) — {srv.serviceType.replace('_', ' ')}
                        </p>
                        <p className="text-xs text-slate-600">
                          {srv.productName} · {srv.preferredDate} ({srv.preferredSlot}) · {srv.address}
                        </p>
                      </div>
                      <span className="text-xs font-mono uppercase font-semibold text-[#0284C7]">
                        {srv.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={techNameMap[srv.id] ?? srv.technicianName ?? ''}
                        onChange={(e) => setTechNameMap({ ...techNameMap, [srv.id]: e.target.value })}
                        placeholder="Technician Name"
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <input
                        type="tel"
                        value={techPhoneMap[srv.id] ?? srv.technicianPhone ?? ''}
                        onChange={(e) => setTechPhoneMap({ ...techPhoneMap, [srv.id]: e.target.value })}
                        placeholder="Technician Phone"
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      {(['approved', 'assigned', 'in_progress', 'completed'] as ServiceStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            try {
                              await adminUpdateServiceBooking(
                                srv,
                                st,
                                techNameMap[srv.id] ?? srv.technicianName,
                                techPhoneMap[srv.id] ?? srv.technicianPhone
                              );
                              showToast(`Service request marked ${st.replace('_', ' ')}`, 'success');
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'Service update failed', 'error');
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 capitalize"
                        >
                          {st.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CUSTOMERS */}
        {section === 'customers' && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-[#0A1D37]">Registered Accounts ({allUsers.length})</h1>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[520px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Saved Addresses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allUsers.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{u.displayName}</td>
                      <td className="py-2.5 px-4">{u.email}</td>
                      <td className="py-2.5 px-4 uppercase font-mono">{u.role}</td>
                      <td className="py-2.5 px-4 font-mono">{u.addresses?.length || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* COUPONS & BANNERS */}
        {section === 'promotions' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <h2 className="text-base font-bold text-[#0A1D37]">Coupons &amp; Discounts</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanCode = couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
                  if (cleanCode.length < 3 || Number(couponVal) <= 0) {
                    showToast('Coupon code (3+ letters/numbers) and positive discount value required.', 'error');
                    return;
                  }
                  try {
                    const c: Coupon = {
                      id: makeId('cpn'),
                      code: cleanCode,
                      discountType: couponType,
                      discountValue: Number(couponVal),
                      minOrderAmount: Math.max(0, Number(couponMin)),
                      applicableRole: couponRole,
                      isActive: true,
                      expiresAt: '2027-12-31',
                    };
                    await adminSaveCoupon(c, true);
                    setCouponCode('');
                    showToast(`Coupon ${c.code} created`, 'success');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Unable to save coupon', 'error');
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <input
                  type="text"
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="CODE (e.g. MONSOON15)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg uppercase font-mono"
                />
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as 'percentage' | 'flat')}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat INR</option>
                </select>
                <input
                  type="number"
                  required
                  value={couponVal}
                  onChange={(e) => setCouponVal(Number(e.target.value))}
                  placeholder="Value"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="number"
                  required
                  value={couponMin}
                  onChange={(e) => setCouponMin(Number(e.target.value))}
                  placeholder="Min Order INR"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                />
                <select
                  value={couponRole}
                  onChange={(e) => setCouponRole(e.target.value as 'all' | 'customer' | 'dealer')}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="all">All Buyers</option>
                  <option value="customer">Customer Only</option>
                  <option value="dealer">Dealer Only</option>
                </select>
                <button type="submit" className="px-3 py-2 bg-[#0A1D37] text-white text-xs font-semibold rounded-lg">
                  Create Coupon
                </button>
              </form>

              <div className="space-y-2">
                {coupons.map((c) => (
                  <div key={c.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex justify-between items-center text-xs gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-slate-900">{c.code}</span> —{' '}
                      {c.discountValue}
                      {c.discountType === 'percentage' ? '%' : ' INR'} off (Min INR {c.minOrderAmount}) · {c.applicableRole}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminDeleteCoupon(c.id, c.code);
                          showToast(`Coupon ${c.code} deleted`, 'info');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Unable to delete coupon', 'error');
                        }
                      }}
                      className="text-red-600 hover:underline shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <h2 className="text-base font-bold text-[#0A1D37]">Storefront Banners</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (bannerTitle.trim().length < 2) {
                    showToast('Banner headline (2+ chars) is required.', 'error');
                    return;
                  }
                  try {
                    const b: Banner = {
                      id: makeId('bnr'),
                      title: bannerTitle.trim(),
                      subtitle: bannerSubtitle.trim(),
                      imageUrl: ASSET_IMAGES.heroKitchen,
                      audience: bannerAudience,
                      isActive: true,
                      sortOrder: banners.length + 1,
                    };
                    await adminSaveBanner(b, true);
                    setBannerTitle('');
                    setBannerSubtitle('');
                    showToast('Banner published', 'success');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Unable to publish banner', 'error');
                  }
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="Campaign Headline"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={(e) => setBannerSubtitle(e.target.value)}
                  placeholder="Campaign Subtitle"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={bannerAudience}
                    onChange={(e) => setBannerAudience(e.target.value as 'all' | 'customer' | 'dealer')}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="all">All Audiences</option>
                    <option value="customer">Customer</option>
                    <option value="dealer">Dealer</option>
                  </select>
                  <button type="submit" className="flex-1 px-3 py-2 bg-[#0A1D37] text-white text-xs font-semibold rounded-lg">
                    Publish Banner
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {banners.map((b) => (
                  <div key={b.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex justify-between items-center gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{b.title}</p>
                      <p className="text-slate-500 mt-0.5">Audience: {b.audience} · {b.isActive ? 'Active' : 'Inactive'}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminSaveBanner({ ...b, isActive: !b.isActive }, false);
                            showToast(`Banner "${b.title}" ${!b.isActive ? 'activated' : 'hidden'}`, 'success');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Unable to update banner', 'error');
                          }
                        }}
                        className="underline text-[#0284C7]"
                      >
                        {b.isActive ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminDeleteBanner(b.id, b.title);
                            showToast(`Banner "${b.title}" deleted`, 'info');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Unable to delete banner', 'error');
                          }
                        }}
                        className="text-red-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS */}
        {section === 'notifications' && (
          <div className="max-w-xl bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h1 className="text-xl font-bold text-[#0A1D37]">Send In-App, Email &amp; SMS Notification</h1>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">Notification Delivery Channels</p>
              <p>In-App &amp; Push Firestore Sync: Active</p>
              <p>
                Email Delivery:{' '}
                {channelHealth?.emailConfigured
                  ? `Ready (${channelHealth.emailProvider})`
                  : 'Add RESEND_API_KEY or BREVO_API_KEY in Vercel Environment Variables'}
              </p>
              <p>
                SMS Delivery:{' '}
                {channelHealth?.smsConfigured
                  ? `Ready (${channelHealth.smsProvider})`
                  : 'Add FAST2SMS_API_KEY or TWILIO_* in Vercel Environment Variables'}
              </p>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (notifTitle.trim().length < 2 || notifBody.trim().length < 2) {
                  showToast('Notification title and body must each be at least 2 characters.', 'error');
                  return;
                }
                try {
                  const dispatchRes = await adminSendNotification({
                    userId: notifTarget.trim() || 'all',
                    title: notifTitle,
                    body: notifBody,
                    type: notifType,
                    recipientEmail: notifEmail.trim() || undefined,
                    recipientPhone: notifPhone.trim() || undefined,
                  });
                  setNotifTitle('');
                  setNotifBody('');
                  setNotifEmail('');
                  setNotifPhone('');
                  const sentExtras = [
                    dispatchRes?.email?.sent ? 'Email' : null,
                    dispatchRes?.sms?.sent ? 'SMS' : null,
                  ].filter(Boolean);
                  showToast(
                    sentExtras.length > 0
                      ? `Notification saved to Firestore & sent via ${sentExtras.join(' + ')}`
                      : 'Notification dispatched to Firestore',
                    'success'
                  );
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Unable to send notification', 'error');
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Target Recipient UID (or &quot;all&quot;)</label>
                <input
                  type="text"
                  required
                  value={notifTarget}
                  onChange={(e) => setNotifTarget(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={notifEmail}
                  onChange={(e) => setNotifEmail(e.target.value)}
                  placeholder="Optional Recipient Email"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="tel"
                  value={notifPhone}
                  onChange={(e) => setNotifPhone(e.target.value)}
                  placeholder="Optional Phone (+91...)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <select
                value={notifType}
                onChange={(e) => setNotifType(e.target.value as typeof notifType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="promo">Promotional Offer</option>
                <option value="order">Order Update</option>
                <option value="dealer">Dealer Update</option>
                <option value="service">Service Update</option>
              </select>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Notification Title"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <textarea
                rows={3}
                required
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="Notification message body"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button type="submit" className="px-5 py-2.5 bg-[#0A1D37] text-white text-xs font-semibold rounded-lg">
                Send Notification
              </button>
            </form>
          </div>
        )}

        {/* FIRESTORE DATABASE EXPLORER */}
        {section === 'database' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <h1 className="text-xl font-bold text-[#0A1D37]">Firebase Firestore Database</h1>
                <p className="text-xs text-slate-600 font-mono break-all">
                  Project: {firebaseConfig.projectId} · Database: {firebaseConfig.firestoreDatabaseId}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={dbLoading}
                  onClick={() => loadDatabaseCollection(dbCollection)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-200"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${dbLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <a
                  href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0A1D37] text-white rounded-lg hover:bg-[#132B4D]"
                >
                  Open Firebase Console
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {FIRESTORE_EXPLORER_COLLECTIONS.map((colName) => (
                <button
                  key={colName}
                  type="button"
                  onClick={() => setDbCollection(colName)}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors ${
                    dbCollection === colName
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {colName}
                </button>
              ))}
            </div>

            {dbError && (() => {
              let parsed: { error?: string; operationType?: string; path?: string } | null = null;
              try {
                parsed = JSON.parse(dbError);
              } catch {
                parsed = null;
              }
              return (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1">
                  {parsed ? (
                    <p className="font-semibold">
                      {parsed.error} (Operation: {parsed.operationType || 'unknown'} · Path: /{parsed.path || dbCollection})
                    </p>
                  ) : null}
                  <p className="font-mono break-all">{dbError}</p>
                </div>
              );
            })()}

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-[#0A1D37]">
                  Collection: /{dbCollection}
                </span>
                <span className="text-slate-600">
                  {dbLoading ? 'Loading...' : `${dbDocs.length} document(s) loaded`}
                </span>
              </div>
              {dbDocs.length === 0 && !dbLoading ? (
                <p className="p-6 text-sm text-slate-500">No documents found in /{dbCollection}.</p>
              ) : (
                <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
                  {dbDocs.map((docItem) => (
                    <div key={docItem.id} className="p-4 space-y-2">
                      <p className="text-xs font-mono font-bold text-[#0284C7]">
                        /{dbCollection}/{docItem.id}
                      </p>
                      <pre className="text-[11px] leading-relaxed font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-x-auto text-slate-800">
                        {JSON.stringify(docItem.data, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* AUDIT LOGS */}
        {section === 'logs' && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-[#0A1D37]">Immutable Admin Audit Logs</h1>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Admin</th>
                    <th className="py-3 px-4">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{log.action}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">
                        {log.targetCollection}/{log.targetId}
                      </td>
                      <td className="py-2.5 px-4">{log.adminEmail}</td>
                      <td className="py-2.5 px-4 text-slate-700">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
