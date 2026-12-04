import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Droplet,
  Headphones,
  Heart,
  HelpCircle,
  Home,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  User as UserIcon,
  Wrench,
  X,
} from 'lucide-react';
import { OpenStreetMapPicker } from '../../components/OpenStreetMapPicker';
import { ProductCard } from '../../components/ProductCard';
import { useApp } from '../../context/AppContext';
import { ASSET_IMAGES } from '../../data/seedProducts';
import { requestBrowserNotificationPermission } from '../../firebase';
import {
  cancelOwnOrder,
  cancelOwnServiceBooking,
  createServiceBooking,
  makeId,
  markNotificationRead,
  updateUserAddresses,
} from '../../services/firestoreService';
import type { Product, SavedAddress, ServiceBooking, ServiceType } from '../../types';

export type CustomerTab =
  | 'home'
  | 'catalog'
  | 'wishlist'
  | 'orders'
  | 'service'
  | 'account'
  | 'support';

interface CustomerPortalProps {
  activeTab: CustomerTab;
  setActiveTab: (tab: CustomerTab) => void;
  onSelectProduct: (product: Product) => void;
  onOpenCart: () => void;
  externalSearchQuery?: string;
  onExternalSearchChange?: (val: string) => void;
  selectedCategory?: string;
  onSelectCategory?: (catId: string) => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  activeTab,
  setActiveTab,
  onSelectProduct,
  onOpenCart,
  externalSearchQuery = '',
  onExternalSearchChange,
  selectedCategory: externalCategory,
  onSelectCategory,
}) => {
  const {
    firebaseUser,
    userProfile,
    products,
    categories,
    banners,
    wishlistIds,
    orders,
    serviceBookings,
    notifications,
    unreadNotificationCount,
    addToCart,
    toggleWishlist,
    openAuthModal,
    logout,
    resendVerificationEmail,
    refreshVerificationStatus,
    markBroadcastNotificationRead,
    showToast,
  } = useApp();

  // Catalog filters
  const [searchQuery, setSearchQuery] = useState(externalSearchQuery);
  const [internalCategory, setInternalCategory] = useState<string>('all');
  const selectedCategory = externalCategory ?? internalCategory;
  const setSelectedCategory = (catId: string) => {
    setInternalCategory(catId);
    onSelectCategory?.(catId);
  };
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [priceRange, setPriceRange] = useState<'all' | 'under_5k' | '5k_15k' | '15k_30k' | 'above_30k'>('all');
  const [minRating, setMinRating] = useState<0 | 4.5 | 4.8>(0);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  useEffect(() => {
    setSearchQuery(externalSearchQuery);
  }, [externalSearchQuery]);

  useEffect(() => {
    if (!filterSheetOpen && !sortMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterSheetOpen(false);
        setSortMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filterSheetOpen, sortMenuOpen]);

  const updateCatalogSearch = (value: string) => {
    setSearchQuery(value);
    onExternalSearchChange?.(value);
  };

  // Service booking state
  const [serviceType, setServiceType] = useState<ServiceType>('installation');
  const [serviceProduct, setServiceProduct] = useState(products[0]?.name || 'AquaPure Horizon Pro');
  const [serviceDate, setServiceDate] = useState('2026-12-05');
  const [serviceSlot, setServiceSlot] = useState('10:00 AM - 01:00 PM');
  const [serviceName, setServiceName] = useState(userProfile?.displayName || '');
  const [servicePhone, setServicePhone] = useState(userProfile?.phone || '');
  const [serviceAddress, setServiceAddress] = useState('');
  const [serviceLat, setServiceLat] = useState(12.9716);
  const [serviceLng, setServiceLng] = useState(77.5946);
  const [serviceNotes, setServiceNotes] = useState('');
  const [submittingService, setSubmittingService] = useState(false);
  const [lastBookedService, setLastBookedService] = useState<ServiceBooking | null>(null);

  useEffect(() => {
    if (!serviceName && userProfile?.displayName) setServiceName(userProfile.displayName);
    if (!servicePhone && userProfile?.phone) setServicePhone(userProfile.phone);
  }, [userProfile, serviceName, servicePhone]);

  // Address manager state
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrRecipient, setNewAddrRecipient] = useState('');
  const [newAddrPhone, setNewAddrPhone] = useState('');
  const [newAddrLine1, setNewAddrLine1] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('');
  const [newAddrState, setNewAddrState] = useState('');
  const [newAddrPin, setNewAddrPin] = useState('');
  const [newAddrLat, setNewAddrLat] = useState(12.9716);
  const [newAddrLng, setNewAddrLng] = useState(77.5946);
  const [showProfileMap, setShowProfileMap] = useState(false);

  // Support FAQ accordion
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalView, setLegalView] = useState<'faq' | 'privacy' | 'terms'>('faq');

  const publishedProducts = useMemo(
    () => products.filter((p) => p.isPublished),
    [products]
  );

  const featuredProducts = useMemo(
    () => publishedProducts.filter((p) => p.isFeatured).slice(0, 4),
    [publishedProducts]
  );

  const bestSellers = useMemo(
    () => publishedProducts.filter((p) => p.isBestSeller).slice(0, 4),
    [publishedProducts]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of publishedProducts) {
      counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
    }
    return counts;
  }, [publishedProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = publishedProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (inStockOnly && p.stockQty <= 0) return false;
      if (featuredOnly && !p.isFeatured && !p.isBestSeller) return false;
      if (minRating > 0 && p.rating < minRating) return false;
      if (priceRange === 'under_5k' && p.retailPrice >= 5000) return false;
      if (priceRange === '5k_15k' && (p.retailPrice < 5000 || p.retailPrice > 15000)) return false;
      if (priceRange === '15k_30k' && (p.retailPrice <= 15000 || p.retailPrice > 30000)) return false;
      if (priceRange === 'above_30k' && p.retailPrice <= 30000) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !(p.categoryName || '').toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') list = [...list].sort((a, b) => a.retailPrice - b.retailPrice);
    else if (sortBy === 'price_desc') list = [...list].sort((a, b) => b.retailPrice - a.retailPrice);
    else if (sortBy === 'rating') list = [...list].sort((a, b) => b.rating - a.rating);
    else list = [...list].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));

    return list;
  }, [publishedProducts, selectedCategory, inStockOnly, featuredOnly, minRating, priceRange, searchQuery, sortBy]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (featuredOnly ? 1 : 0);

  const clearAllCatalogFilters = () => {
    updateCatalogSearch('');
    setSelectedCategory('all');
    setInStockOnly(false);
    setPriceRange('all');
    setMinRating(0);
    setFeaturedOnly(false);
    setSortBy('featured');
  };

  const sortOptions: Array<{ id: typeof sortBy; label: string; shortLabel: string }> = [
    { id: 'featured', label: 'Featured Systems', shortLabel: 'Featured' },
    { id: 'price_asc', label: 'Price: Low to High', shortLabel: 'Price: Low–High' },
    { id: 'price_desc', label: 'Price: High to Low', shortLabel: 'Price: High–Low' },
    { id: 'rating', label: 'Highest Rated', shortLabel: 'Top Rated' },
  ];

  const priceOptions: Array<{ id: typeof priceRange; label: string }> = [
    { id: 'all', label: 'Any Price' },
    { id: 'under_5k', label: 'Under ₹5,000' },
    { id: '5k_15k', label: '₹5,000 – ₹15,000' },
    { id: '15k_30k', label: '₹15,000 – ₹30,000' },
    { id: 'above_30k', label: 'Above ₹30,000' },
  ];

  const wishlistProducts = useMemo(
    () => publishedProducts.filter((p) => wishlistIds.includes(p.id)),
    [publishedProducts, wishlistIds]
  );

  const primaryBanner = banners.find((b) => b.isActive && b.audience !== 'dealer') || banners[0];

  const openCategoryCatalog = (categoryId: string) => {
    setSelectedCategory(categoryId);
    setActiveTab('catalog');
  };

  const handleBookService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthModal('customer');
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Please verify your email address before booking technician visits.', 'error');
      return;
    }
    const cleanName = (serviceName || userProfile?.displayName || '').trim();
    const cleanPhone = (servicePhone || userProfile?.phone || '').trim();
    const cleanAddress = serviceAddress.trim();
    if (cleanName.length < 2) {
      showToast('Please enter a valid contact name (at least 2 characters).', 'error');
      return;
    }
    if (cleanPhone.length < 7) {
      showToast('Please enter a valid phone number (at least 7 digits).', 'error');
      return;
    }
    if (cleanAddress.length < 5) {
      showToast('Please enter a complete service address or select a location on the map.', 'error');
      return;
    }

    setSubmittingService(true);
    try {
      const bookingInput = {
        userId: firebaseUser.uid,
        customerName: cleanName,
        phone: cleanPhone,
        serviceType,
        productName: serviceProduct,
        preferredDate: serviceDate,
        preferredSlot: serviceSlot,
        address: cleanAddress,
        latitude: serviceLat,
        longitude: serviceLng,
        notes: serviceNotes.trim(),
      };
      const bookingId = await createServiceBooking(bookingInput);
      setLastBookedService({
        ...bookingInput,
        id: bookingId,
        status: 'requested',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      setServiceNotes('');
      showToast('Service booking submitted. Full details are displayed below.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit booking', 'error');
    } finally {
      setSubmittingService(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthModal('customer');
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Please verify your email address before saving addresses.', 'error');
      return;
    }
    try {
      const nextAddr: SavedAddress = {
        id: makeId('addr'),
        label: newAddrLabel.trim() || 'Home',
        recipientName: newAddrRecipient.trim().slice(0, 120),
        phone: newAddrPhone.trim().slice(0, 24),
        line1: newAddrLine1.trim().slice(0, 200),
        city: newAddrCity.trim().slice(0, 80),
        state: newAddrState.trim().slice(0, 80),
        postalCode: newAddrPin.trim().slice(0, 20),
        latitude: newAddrLat,
        longitude: newAddrLng,
      };
      const current = userProfile?.addresses || [];
      await updateUserAddresses(firebaseUser.uid, [nextAddr, ...current].slice(0, 10));
      setNewAddrRecipient('');
      setNewAddrPhone('');
      setNewAddrLine1('');
      setNewAddrCity('');
      setNewAddrState('');
      setNewAddrPin('');
      setShowProfileMap(false);
      showToast('Address saved to profile', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address', 'error');
    }
  };

  const handleEnablePush = async () => {
    const res = await requestBrowserNotificationPermission();
    if (res === 'granted') {
      showToast('Push notifications enabled for order & service updates.', 'success');
    } else {
      showToast('Browser notification permission was not granted.', 'info');
    }
  };

  const faqs = [
    {
      q: 'What TDS level is recommended for AquaPure RO vs UV purifiers?',
      a: 'Use our UV+UF systems for municipal water under 300 ppm TDS with zero water wastage. For borewell, tanker, or mixed supplies between 300–2500 ppm TDS, choose an AquaPure multi-stage RO+UV+Alkaline model.',
    },
    {
      q: 'How does installation and warranty service work?',
      a: 'Book an installation or maintenance visit directly from the Service Desk tab with your OpenStreetMap location pin. Residential purifiers carry 12 to 36 months manufacturer warranty.',
    },
    {
      q: 'How are online payments processed during checkout?',
      a: 'Online payments run on Razorpay Secure Checkout (UPI, Cards, NetBanking) with server-side HMAC-SHA256 signature verification, alongside Cash on Delivery upon verified doorstep inspection.',
    },
    {
      q: 'How often should RO filters and membranes be replaced?',
      a: 'Sediment and carbon pre-filters are typically replaced every 6 to 12 months depending on input water turbidity, while RO membranes last 18 to 24 months. Genuine AquaPure filter kits are available in our catalog.',
    },
  ];

  const quickHighlightCards = [
    {
      icon: Droplet,
      title: 'Water Purifiers',
      subtitle: 'Pure & Safe Drinking Water',
      categoryId: 'cat_ro_purifiers',
    },
    {
      icon: ShieldCheck,
      title: 'RO Systems',
      subtitle: 'Advanced Filtration',
      categoryId: 'cat_commercial_ro',
    },
    {
      icon: Home,
      title: 'Kitchen Solutions',
      subtitle: 'Smart & Stylish',
      categoryId: 'cat_uv_uf_purifiers',
    },
    {
      icon: Headphones,
      title: 'Accessories',
      subtitle: 'Complete Care',
      categoryId: 'cat_membranes_filters',
    },
  ];

  const solutionCards = [
    {
      title: 'RO Systems',
      description: 'Advanced RO technology for pure water.',
      imageUrl: ASSET_IMAGES.countertopRo,
      categoryId: 'cat_ro_purifiers',
    },
    {
      title: 'UV Purifiers',
      description: 'Kill harmful bacteria with UV care.',
      imageUrl: ASSET_IMAGES.uvWallPurifier,
      categoryId: 'cat_uv_uf_purifiers',
    },
    {
      title: 'Water Dispensers',
      description: 'Hot & cold water anytime.',
      imageUrl: ASSET_IMAGES.dispenser,
      categoryId: 'cat_water_dispensers',
    },
    {
      title: 'Water Filters',
      description: 'Filter for a healthier life.',
      imageUrl: ASSET_IMAGES.filterKit,
      categoryId: 'cat_membranes_filters',
    },
    {
      title: 'Copper & Alkaline',
      description: 'Mineral-enriched pH balanced water.',
      imageUrl: ASSET_IMAGES.copperAlkalineRo,
      categoryId: 'cat_ro_purifiers',
    },
    {
      title: 'Commercial RO',
      description: 'High-flow office & clinic systems.',
      imageUrl: ASSET_IMAGES.commercialRo,
      categoryId: 'cat_commercial_ro',
    },
  ];

  return (
    <div className="pb-20 md:pb-12">
      {/* Desktop Sub-navigation Bar for Sub-Views */}
      {activeTab !== 'home' && (
        <div className="hidden md:block border-b border-slate-200 bg-[#F4F8FD]">
          <div className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
              {[
                { id: 'home', label: 'Storefront' },
                { id: 'catalog', label: `Catalog (${publishedProducts.length})` },
                { id: 'wishlist', label: `Wishlist (${wishlistIds.length})` },
                { id: 'orders', label: 'Orders' },
                { id: 'service', label: 'Book Service' },
                { id: 'account', label: 'Profile & Alerts' },
                { id: 'support', label: 'Help & Legal' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as CustomerTab)}
                  className={`py-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'border-[#0066E6] text-[#0B2559] font-semibold'
                      : 'border-transparent text-slate-600 hover:text-[#0066E6]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => (firebaseUser ? setActiveTab('account') : onOpenCart())}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0066E6] hover:text-[#0B2559] whitespace-nowrap shrink-0 transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{unreadNotificationCount} unread alerts</span>
            </button>
          </div>
        </div>
      )}

      {/* HOME TAB — Matching Both Desktop & Mobile Mockup Layouts */}
      {activeTab === 'home' && (
        <div className="space-y-6 sm:space-y-12">
          {/* Hero Showcase: Side-by-side split on mobile AND desktop */}
          <section className="relative overflow-hidden bg-gradient-to-br from-[#DFEEFF] via-[#EEF6FF] to-[#D6E9FF] border-b border-sky-100">
            <div className="max-w-7xl mx-auto px-3 sm:px-6">
              <div className="relative grid grid-cols-12 items-center min-h-[275px] sm:min-h-[360px] lg:min-h-[450px]">
                {/* Left Hero Copy Column */}
                <div className="col-span-7 sm:col-span-7 lg:col-span-6 py-5 sm:py-10 lg:py-12 pr-2 sm:pr-6 space-y-2.5 sm:space-y-4 z-10">
                  <div className="inline-flex items-center gap-2 text-[10px] sm:text-xs font-semibold text-[#0066E6] tracking-wide">
                    <span className="truncate">Modern · Elegant · Sustainable</span>
                    <span className="hidden sm:inline-block w-8 h-[2px] bg-[#0066E6] rounded-full" aria-hidden="true" />
                  </div>

                  <h1 className="text-[1.4rem] leading-[1.12] sm:text-4xl lg:text-[2.95rem] font-bold tracking-tight text-[#0B2559] text-balance">
                    {primaryBanner?.title ? (
                      <>
                        {primaryBanner.title.split('Modern Homes')[0]}
                        <span className="text-[#0066E6]">
                          {primaryBanner.title.includes('Modern Homes') ? 'Modern Homes' : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        Pure Water Architecture for{' '}
                        <span className="text-[#0066E6]">Modern Homes</span>
                      </>
                    )}
                  </h1>

                  <p className="text-[11px] sm:text-base text-slate-700 leading-snug sm:leading-relaxed max-w-md line-clamp-3 sm:line-clamp-none">
                    {primaryBanner?.subtitle ||
                      'Explore stylish and functional water solutions for a healthier and more beautiful home.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('service')}
                      className="px-3.5 sm:px-6 py-2 sm:py-3 rounded-full bg-gradient-to-r from-[#0066E6] to-[#0284C7] text-white text-[11px] sm:text-sm font-semibold shadow-md shadow-sky-600/20 hover:from-[#0055CC] hover:to-[#0369A1] transition-all whitespace-nowrap shrink-0"
                    >
                      Book Service
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('catalog')}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-6 py-2 sm:py-3 rounded-full bg-white/95 border border-[#0066E6]/40 text-[#0B2559] text-[11px] sm:text-sm font-semibold hover:border-[#0066E6] hover:bg-white transition-all whitespace-nowrap shrink-0"
                    >
                      <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0066E6]" />
                      <span>Shop Now</span>
                      <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 text-[#0066E6]" />
                    </button>
                  </div>
                </div>

                {/* Right Blended Hero Purifier Photo */}
                <div className="col-span-5 sm:col-span-5 lg:col-span-6 relative h-full min-h-[260px] sm:min-h-[360px] lg:min-h-[450px] overflow-hidden">
                  <img
                    src={primaryBanner?.imageUrl || ASSET_IMAGES.heroKitchen}
                    alt="AquaPure stainless-steel smart water purifier in a sunlit modern kitchen"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-10 sm:w-20 lg:w-28 bg-gradient-to-r from-[#EBF4FF] via-[#EBF4FF]/60 to-transparent pointer-events-none"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Main Constrained Storefront Body */}
          <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-8 sm:space-y-14">
            {/* 4-Column Quick Feature Bar: Compact 4-column segmented bar on mobile, 4 spacious icon cards on md+ */}
            <section className="-mt-3 sm:-mt-8 relative z-10">
              {/* Mobile 4-column segmented icon strip matching mobile screenshot */}
              <div className="md:hidden bg-white border border-slate-200/90 rounded-2xl shadow-sm grid grid-cols-4 divide-x divide-slate-200/80 py-2.5 px-1">
                {quickHighlightCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.title}
                      type="button"
                      onClick={() => openCategoryCatalog(card.categoryId)}
                      className="flex flex-col items-center justify-start gap-1 px-1 py-1 text-center"
                    >
                      <Icon className="w-5 h-5 text-[#0066E6] shrink-0" />
                      <span className="text-[10px] font-semibold text-[#0B2559] leading-tight">
                        {card.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Desktop / Tablet 4-column cards matching desktop screenshot */}
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-4">
                {quickHighlightCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.title}
                      type="button"
                      onClick={() => openCategoryCatalog(card.categoryId)}
                      className="text-left bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-sky-300 transition-all flex items-center gap-3.5"
                    >
                      <div className="w-11 h-11 rounded-xl bg-[#EBF4FF] text-[#0066E6] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0B2559] truncate">{card.title}</p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{card.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Browse by Type — Find Your Perfect Solution (2 cols on mobile, 3 cols on desktop) */}
            <section className="space-y-4 sm:space-y-5">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 text-center md:text-left">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066E6]">
                    <span className="w-6 h-[2px] bg-[#0066E6] rounded-full" aria-hidden="true" />
                    <span>Browse by Type</span>
                    <span className="md:hidden w-6 h-[2px] bg-[#0066E6] rounded-full" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl sm:text-3xl font-bold text-[#0B2559] mt-0.5">
                    Find Your Perfect Solution
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => openCategoryCatalog('all')}
                  className="hidden md:inline-flex items-center gap-1.5 text-sm font-semibold text-[#0066E6] hover:text-[#0B2559] transition-colors"
                >
                  <span>View All Products</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
                {solutionCards.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => openCategoryCatalog(item.categoryId)}
                    className="group text-left bg-white border border-slate-200/90 rounded-xl sm:rounded-2xl p-2 sm:p-4 shadow-2xs hover:shadow-md hover:border-sky-300 transition-all flex items-center gap-2 sm:gap-4 min-w-0 relative"
                  >
                    <div className="w-12 h-14 sm:w-28 sm:h-24 rounded-lg sm:rounded-xl bg-[#F4F8FD] overflow-hidden border border-slate-100 shrink-0">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>

                    <div className="flex-1 min-w-0 pr-1">
                      <h3 className="text-[11px] sm:text-base font-bold text-[#0B2559] leading-tight truncate group-hover:text-[#0066E6] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-[10px] sm:text-xs text-slate-600 mt-0.5 line-clamp-2 leading-tight sm:leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <span
                      aria-hidden="true"
                      className="w-5 h-5 sm:w-8 sm:h-8 rounded-full bg-[#38BDF8] group-hover:bg-[#0066E6] text-white flex items-center justify-center shrink-0 self-end transition-colors shadow-2xs"
                    >
                      <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Why Choose AquaPure? — Side-by-Side Split on Mobile AND Desktop */}
            <section className="rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-r from-[#E6F2FF] via-[#F2F8FF] to-[#D6E9FF] border border-sky-100 shadow-xs">
              <div className="grid grid-cols-12 items-center">
                <div className="col-span-7 p-4 sm:p-8 lg:p-10 space-y-2.5 sm:space-y-5">
                  <div className="inline-flex items-center gap-2 text-[10px] sm:text-xs font-semibold text-[#0066E6]">
                    <span className="hidden sm:inline-block w-6 h-[2px] bg-[#0066E6] rounded-full" aria-hidden="true" />
                    <span>Why Choose AquaPure?</span>
                  </div>

                  <h2 className="text-lg sm:text-3xl font-bold text-[#0B2559] leading-tight text-balance">
                    Smart Choice for Your Home
                  </h2>

                  <p className="text-[11px] sm:text-base text-slate-600 max-w-lg leading-snug sm:leading-relaxed">
                    Experience the perfect blend of innovation, design and purity.
                  </p>

                  <div className="hidden sm:grid grid-cols-3 gap-5 pt-1">
                    <div className="flex items-center gap-2.5 border-r border-sky-200/80 pr-4">
                      <div className="w-9 h-9 rounded-xl bg-white text-[#0066E6] border border-sky-100 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-[#0B2559] leading-tight">
                        100% Pure Water
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 border-r border-sky-200/80 pr-4">
                      <div className="w-9 h-9 rounded-xl bg-white text-[#0066E6] border border-sky-100 flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-[#0B2559] leading-tight">
                        Modern Design
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-white text-[#0066E6] border border-sky-100 flex items-center justify-center shrink-0">
                        <Headphones className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-[#0B2559] leading-tight">
                        Expert Support
                      </span>
                    </div>
                  </div>

                  <div className="pt-0.5 sm:pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('support')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 sm:px-6 sm:py-3 rounded-full bg-[#0B2559] text-white text-[11px] sm:text-sm font-semibold hover:bg-[#0066E6] transition-colors shadow-sm whitespace-nowrap"
                    >
                      <span>Learn More</span>
                      <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>
                </div>

                <div className="col-span-5 relative h-full min-h-[185px] sm:min-h-[320px] overflow-hidden">
                  <img
                    src={ASSET_IMAGES.countertopRo}
                    alt="AquaPure countertop smart RO purifier system"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#EBF4FF] via-[#EBF4FF]/50 to-transparent pointer-events-none"
                  />
                </div>
              </div>
            </section>

            {/* Featured Purifiers & Kits */}
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-2.5">
                    <span className="w-6 h-[2px] bg-[#0066E6] rounded-full" aria-hidden="true" />
                    <h2 className="text-xl sm:text-3xl font-bold text-[#0B2559]">
                      Featured Purifiers &amp; Kits
                    </h2>
                    <span className="hidden sm:inline-block w-6 h-[2px] bg-[#0066E6] rounded-full" aria-hidden="true" />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Premium solutions for a healthier you
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-white border border-[#0066E6]/40 text-[#0B2559] text-xs font-semibold hover:border-[#0066E6] hover:text-[#0066E6] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <span>Explore All</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0066E6]" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {featuredProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    isWishlisted={wishlistIds.includes(p.id)}
                    onSelect={onSelectProduct}
                    onAddToCart={(item) => addToCart(item, 1, false)}
                    onToggleWishlist={toggleWishlist}
                  />
                ))}
              </div>
            </section>

            {/* Best Sellers & Promo Code Highlight */}
            <section className="space-y-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#0B2559]">Best Sellers</h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Use code <span className="font-mono font-semibold text-[#0066E6]">AQUA10</span> for 10% off or{' '}
                  <span className="font-mono font-semibold text-[#0066E6]">PURE500</span> for ₹500 off orders above ₹5,000
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {bestSellers.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    isWishlisted={wishlistIds.includes(p.id)}
                    onSelect={onSelectProduct}
                    onAddToCart={(item) => addToCart(item, 1, false)}
                    onToggleWishlist={toggleWishlist}
                  />
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* CATALOG TAB */}
      {activeTab === 'catalog' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
          {/* Header & Search */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#0B2559]">AquaPure Product Catalog</h1>
              <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
                Showing {filteredProducts.length} of {publishedProducts.length} systems &amp; components
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              {/* Search Bar */}
              <div className="relative flex-1 sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => updateCatalogSearch(e.target.value)}
                  placeholder="Search purifiers, SKUs, membranes..."
                  className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-200 rounded-xl shadow-2xs focus:outline-none focus:border-[#0066E6] focus:ring-2 focus:ring-[#0066E6]/15 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => updateCatalogSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* User-Friendly Filter & Sort Control Strip */}
              <div className="flex items-center gap-2">
                {/* Filter Drawer Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    setFilterSheetOpen(true);
                    setSortMenuOpen(false);
                  }}
                  className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    activeFilterCount > 0
                      ? 'bg-[#EFF6FF] text-[#0066E6] border-[#0066E6]/40'
                      : 'bg-white text-[#0B2559] border-slate-200 hover:border-[#0066E6]/50'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-[#0066E6] text-white text-[10px] font-bold font-mono tabular-nums inline-flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {/* Custom Sort Dropdown */}
                <div className="relative flex-1 min-w-0 sm:flex-none">
                  <button
                    type="button"
                    onClick={() => setSortMenuOpen((v) => !v)}
                    aria-expanded={sortMenuOpen}
                    className="w-full sm:w-auto inline-flex items-center justify-between gap-2 px-3 sm:px-3.5 py-2.5 min-h-[42px] text-xs font-semibold bg-white text-[#0B2559] border border-slate-200 hover:border-[#0066E6]/50 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <ArrowUpDown className="w-3.5 h-3.5 text-[#0066E6] shrink-0" />
                      <span className="truncate">
                        {sortOptions.find((o) => o.id === sortBy)?.shortLabel || 'Featured'}
                      </span>
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${sortMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {sortMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setSortMenuOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-30">
                        {sortOptions.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSortBy(opt.id);
                              setSortMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2.5 text-xs rounded-lg text-left transition-colors ${
                              sortBy === opt.id
                                ? 'bg-[#EFF6FF] text-[#0066E6] font-semibold'
                                : 'text-slate-700 hover:bg-slate-50 font-medium'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {sortBy === opt.id && <Check className="w-3.5 h-3.5 text-[#0066E6]" />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Tactile In-Stock Switch Button */}
                <button
                  type="button"
                  onClick={() => setInStockOnly((v) => !v)}
                  aria-pressed={inStockOnly}
                  className={`inline-flex items-center gap-2 px-3 py-2.5 min-h-[42px] text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    inStockOnly
                      ? 'bg-[#0B2559] text-white border-[#0B2559]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#0066E6]/50'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center transition-colors ${
                      inStockOnly
                        ? 'bg-[#0066E6] border-[#0066E6] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {inStockOnly && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                  <span>In Stock</span>
                </button>
              </div>
            </div>
          </div>

          {/* Clean Scrollable Category Tab Strip */}
          <div className="bg-[#F4F8FD] p-1.5 rounded-2xl border border-sky-100">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3.5 py-2 text-xs rounded-xl whitespace-nowrap shrink-0 transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-[#0B2559] text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-[#0B2559] hover:bg-white/80 font-medium'
                }`}
              >
                All Systems ({publishedProducts.length})
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3.5 py-2 text-xs rounded-xl whitespace-nowrap shrink-0 transition-all ${
                    selectedCategory === c.id
                      ? 'bg-[#0B2559] text-white font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-[#0B2559] hover:bg-white/80 font-medium'
                  }`}
                >
                  {c.name} ({categoryCounts[c.id] || 0})
                </button>
              ))}
            </div>
          </div>

          {/* Active Filters Summary Bar */}
          {(activeFilterCount > 0 || searchQuery.trim()) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Active:</span>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#0B2559] border border-sky-200 font-medium hover:bg-sky-100"
                >
                  <span>{categories.find((c) => c.id === selectedCategory)?.name || 'Category'}</span>
                  <X className="w-3 h-3 text-[#0066E6]" />
                </button>
              )}
              {priceRange !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPriceRange('all')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#0B2559] border border-sky-200 font-medium hover:bg-sky-100"
                >
                  <span>{priceOptions.find((p) => p.id === priceRange)?.label}</span>
                  <X className="w-3 h-3 text-[#0066E6]" />
                </button>
              )}
              {minRating > 0 && (
                <button
                  type="button"
                  onClick={() => setMinRating(0)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#0B2559] border border-sky-200 font-medium hover:bg-sky-100"
                >
                  <span>{minRating}+ Stars</span>
                  <X className="w-3 h-3 text-[#0066E6]" />
                </button>
              )}
              {featuredOnly && (
                <button
                  type="button"
                  onClick={() => setFeaturedOnly(false)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#0B2559] border border-sky-200 font-medium hover:bg-sky-100"
                >
                  <span>Featured &amp; Best Sellers</span>
                  <X className="w-3 h-3 text-[#0066E6]" />
                </button>
              )}
              {inStockOnly && (
                <button
                  type="button"
                  onClick={() => setInStockOnly(false)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#0B2559] border border-sky-200 font-medium hover:bg-sky-100"
                >
                  <span>In Stock Only</span>
                  <X className="w-3 h-3 text-[#0066E6]" />
                </button>
              )}
              <button
                type="button"
                onClick={clearAllCatalogFilters}
                className="px-2 py-1 text-xs font-semibold text-[#0066E6] hover:underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="py-16 px-4 text-center bg-[#F4F8FD] border border-sky-100 rounded-2xl space-y-2">
              <p className="text-base font-semibold text-[#0B2559]">No matching systems found</p>
              <p className="text-sm text-slate-500">Try adjusting your price range, category, or search term.</p>
              <button
                type="button"
                onClick={clearAllCatalogFilters}
                className="mt-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B2559] rounded-xl hover:bg-[#0066E6] transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted={wishlistIds.includes(p.id)}
                  onSelect={onSelectProduct}
                  onAddToCart={(item) => addToCart(item, 1, false)}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </div>
          )}

          {/* User-Friendly Mobile Bottom Sheet / Desktop Filter Modal */}
          {filterSheetOpen && (
            <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
              <div
                className="fixed inset-0"
                onClick={() => setFilterSheetOpen(false)}
                aria-hidden="true"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Filter water purifiers and parts"
                className="relative z-10 bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
              >
                {/* Header */}
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                  <div>
                    <h2 className="text-base font-bold text-[#0B2559]">Filter Catalog</h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {filteredProducts.length} matching systems &amp; parts
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={clearAllCatalogFilters}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0066E6] hover:bg-[#EFF6FF] rounded-lg transition-colors"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setFilterSheetOpen(false)}
                      aria-label="Close filter panel"
                      className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 hover:text-[#0B2559] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Filter Sections */}
                <div className="p-5 overflow-y-auto space-y-6 flex-1">
                  {/* Category Grid */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#0B2559]">Category</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('all')}
                        className={`flex items-center justify-between px-3.5 py-2.5 text-xs rounded-xl border text-left transition-colors ${
                          selectedCategory === 'all'
                            ? 'bg-[#EFF6FF] border-[#0066E6] text-[#0B2559] font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <span>All Categories</span>
                        <span className="font-mono text-[11px] text-slate-500">{publishedProducts.length}</span>
                      </button>
                      {categories.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCategory(c.id)}
                          className={`flex items-center justify-between px-3.5 py-2.5 text-xs rounded-xl border text-left transition-colors ${
                            selectedCategory === c.id
                              ? 'bg-[#EFF6FF] border-[#0066E6] text-[#0B2559] font-semibold'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span className="truncate pr-2">{c.name}</span>
                          <span className="font-mono text-[11px] text-slate-500 shrink-0">
                            {categoryCounts[c.id] || 0}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Price Range */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#0B2559]">Price Range</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {priceOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPriceRange(opt.id)}
                          className={`px-3 py-2.5 text-xs rounded-xl border text-center transition-colors ${
                            priceRange === opt.id
                              ? 'bg-[#0B2559] border-[#0B2559] text-white font-semibold'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Minimum Rating */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#0B2559]">Customer Rating</p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { val: 0 as const, label: 'Any Rating' },
                        { val: 4.5 as const, label: '4.5 & above' },
                        { val: 4.8 as const, label: '4.8 & above' },
                      ].map((r) => (
                        <button
                          key={r.val}
                          type="button"
                          onClick={() => setMinRating(r.val)}
                          className={`inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs rounded-xl border transition-colors ${
                            minRating === r.val
                              ? 'bg-[#0B2559] border-[#0B2559] text-white font-semibold'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {r.val > 0 && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />}
                          <span>{r.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Availability & Highlights */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#0B2559]">Availability &amp; Highlights</p>
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setInStockOnly((v) => !v)}
                        className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors"
                      >
                        <div className="text-left">
                          <p className="text-xs font-semibold text-[#0B2559]">In Stock Ready to Ship</p>
                          <p className="text-[11px] text-slate-500">Hide temporarily out-of-stock SKUs</p>
                        </div>
                        <span
                          className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                            inStockOnly ? 'bg-[#0066E6] justify-end' : 'bg-slate-300 justify-start'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFeaturedOnly((v) => !v)}
                        className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors"
                      >
                        <div className="text-left">
                          <p className="text-xs font-semibold text-[#0B2559]">Featured &amp; Best Sellers</p>
                          <p className="text-[11px] text-slate-500">Show top residential &amp; commercial picks</p>
                        </div>
                        <span
                          className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                            featuredOnly ? 'bg-[#0066E6] justify-end' : 'bg-slate-300 justify-start'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sticky Footer */}
                <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={clearAllCatalogFilters}
                    className="px-4 py-3 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 whitespace-nowrap"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterSheetOpen(false)}
                    className="flex-1 py-3 px-4 bg-[#0B2559] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#0066E6] transition-colors"
                  >
                    Show {filteredProducts.length} Products
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* WISHLIST TAB */}
      {activeTab === 'wishlist' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <h1 className="text-2xl font-bold text-[#0B2559]">Saved Wishlist</h1>
          {!firebaseUser ? (
            <div className="p-8 bg-[#F4F8FD] border border-sky-100 rounded-2xl text-center space-y-3">
              <p className="text-sm text-slate-700">Sign in to sync your saved purifiers across devices.</p>
              <button
                type="button"
                onClick={() => openAuthModal('customer')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B2559] rounded-full"
              >
                Sign In
              </button>
            </div>
          ) : wishlistProducts.length === 0 ? (
            <div className="p-12 bg-[#F4F8FD] border border-sky-100 rounded-2xl text-center space-y-3">
              <Heart className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-600">No items saved in your wishlist yet.</p>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2559] rounded-full"
              >
                Explore Catalog
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {wishlistProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted
                  onSelect={onSelectProduct}
                  onAddToCart={(item) => addToCart(item, 1, false)}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <h1 className="text-2xl font-bold text-[#0B2559]">Order History &amp; Tracking</h1>
          {!firebaseUser ? (
            <div className="p-8 bg-[#F4F8FD] border border-sky-100 rounded-2xl text-center space-y-3">
              <p className="text-sm text-slate-700">Sign in to view your retail orders and delivery status.</p>
              <button
                type="button"
                onClick={() => openAuthModal('customer')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B2559] rounded-full"
              >
                Sign In
              </button>
            </div>
          ) : orders.filter((o) => o.orderType === 'customer').length === 0 ? (
            <div className="p-12 bg-[#F4F8FD] border border-sky-100 rounded-2xl text-center space-y-3">
              <Package className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-600">You have not placed any orders yet.</p>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2559] rounded-full"
              >
                Browse Purifiers
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders
                .filter((o) => o.orderType === 'customer')
                .map((order) => (
                  <div
                    key={order.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <p className="text-sm font-bold text-[#0B2559] font-mono">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-slate-500">
                          Status: <span className="font-semibold text-slate-800 uppercase">{order.orderStatus}</span> · Payment:{' '}
                          <span className="font-semibold text-slate-800 uppercase">
                            {order.paymentMethod} ({order.paymentStatus})
                          </span>
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-base font-bold text-[#0B2559] font-mono tabular-nums">
                          ₹{order.totalAmount.toLocaleString('en-IN')}
                        </p>
                        {order.orderStatus === 'placed' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await cancelOwnOrder(order.id);
                                showToast(`Order ${order.orderNumber} cancelled`, 'info');
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Unable to cancel order', 'error');
                              }
                            }}
                            className="text-xs text-red-600 hover:underline mt-0.5"
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {order.items.map((item) => (
                        <div key={item.productId} className="flex justify-between gap-3 text-sm">
                          <span className="text-slate-700 min-w-0 truncate">
                            {item.quantity} x {item.name}
                          </span>
                          <span className="font-mono tabular-nums text-slate-900 shrink-0">
                            ₹{item.lineTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="text-xs text-slate-500 flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-100">
                      <span>
                        Ship to: {order.shippingAddress.line1}, {order.shippingAddress.city}{' '}
                        {order.shippingAddress.postalCode}
                      </span>
                      {order.trackingNote && (
                        <span className="text-[#0066E6] font-medium">{order.trackingNote}</span>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* SERVICE BOOKING TAB */}
      {activeTab === 'service' && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xs">
            {lastBookedService ? (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                  <Check className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h1 className="text-lg font-bold text-[#0B2559]">Service Booking Confirmed</h1>
                    <p className="text-xs text-emerald-900 mt-0.5">
                      Booking ID: <span className="font-mono font-semibold">{lastBookedService.id}</span> · Status:{' '}
                      <span className="font-mono uppercase font-semibold">{lastBookedService.status}</span>
                    </p>
                  </div>
                </div>

                <div className="bg-[#F4F8FD] border border-sky-100 rounded-xl p-4 sm:p-5 space-y-3 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Service Type</p>
                      <p className="font-semibold text-[#0B2559] capitalize">
                        {lastBookedService.serviceType.replace('_', ' ')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Purifier Model</p>
                      <p className="font-semibold text-slate-900 break-words">{lastBookedService.productName}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Customer Name &amp; Phone</p>
                      <p className="font-medium text-slate-900">
                        {lastBookedService.customerName} ({lastBookedService.phone})
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Preferred Schedule</p>
                      <p className="font-medium text-slate-900">
                        {lastBookedService.preferredDate} · {lastBookedService.preferredSlot}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-sky-100">
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">Service Address</p>
                    <p className="font-medium text-slate-900 break-words">{lastBookedService.address}</p>
                    {typeof lastBookedService.latitude === 'number' && typeof lastBookedService.longitude === 'number' && (
                      <p className="text-xs font-mono text-slate-500 mt-1">
                        Map Coordinates: {lastBookedService.latitude.toFixed(5)}, {lastBookedService.longitude.toFixed(5)}
                      </p>
                    )}
                  </div>
                  {lastBookedService.notes && (
                    <div className="pt-2 border-t border-sky-100">
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Notes</p>
                      <p className="text-slate-700 break-words">{lastBookedService.notes}</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setLastBookedService(null)}
                    className="px-5 py-2.5 bg-[#0B2559] text-white text-xs sm:text-sm font-semibold rounded-full hover:bg-[#0066E6] transition-colors"
                  >
                    Book Another Service
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h1 className="text-xl font-bold text-[#0B2559]">Book Installation &amp; Maintenance</h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Pin your service address on OpenStreetMap for accurate technician dispatch.
                  </p>
                </div>

                <form onSubmit={handleBookService} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <label className="block text-xs font-medium text-slate-700 mb-1">Service Type</label>
                      <select
                        value={serviceType}
                        onChange={(e) => setServiceType(e.target.value as ServiceType)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                      >
                        <option value="installation">New Purifier Installation</option>
                        <option value="maintenance">Annual Preventive Maintenance</option>
                        <option value="repair">Breakdown / Repair Visit</option>
                        <option value="filter_replacement">Filter &amp; Membrane Replacement</option>
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="block text-xs font-medium text-slate-700 mb-1">Purifier Model</label>
                      <select
                        value={serviceProduct}
                        onChange={(e) => setServiceProduct(e.target.value)}
                        className="w-full max-w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white truncate"
                      >
                        {publishedProducts.slice(0, 20).map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Date</label>
                      <input
                        type="date"
                        required
                        value={serviceDate}
                        onChange={(e) => setServiceDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="block text-xs font-medium text-slate-700 mb-1">Time Slot</label>
                      <select
                        value={serviceSlot}
                        onChange={(e) => setServiceSlot(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                      >
                        <option value="10:00 AM - 01:00 PM">10:00 AM - 01:00 PM</option>
                        <option value="02:00 PM - 05:00 PM">02:00 PM - 05:00 PM</option>
                        <option value="05:00 PM - 08:00 PM">05:00 PM - 08:00 PM</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={serviceName}
                      onChange={(e) => setServiceName(e.target.value)}
                      placeholder="Contact Name"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                    <input
                      type="tel"
                      required
                      value={servicePhone}
                      onChange={(e) => setServicePhone(e.target.value)}
                      placeholder="Contact Phone"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                  </div>

                  <input
                    type="text"
                    required
                    value={serviceAddress}
                    onChange={(e) => setServiceAddress(e.target.value)}
                    placeholder="Complete service address (Apartment, Street, Landmark)"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />

                  <OpenStreetMapPicker
                    latitude={serviceLat}
                    longitude={serviceLng}
                    onLocationChange={({ lat, lng, addressLabel, parsed }) => {
                      setServiceLat(lat);
                      setServiceLng(lng);
                      if (addressLabel) {
                        setServiceAddress(addressLabel.slice(0, 180));
                      } else if (parsed?.line1) {
                        const combined = [parsed.line1, parsed.city, parsed.state, parsed.postalCode]
                          .filter(Boolean)
                          .join(', ');
                        if (combined) setServiceAddress(combined.slice(0, 180));
                      }
                    }}
                  />

                  <textarea
                    rows={2}
                    value={serviceNotes}
                    onChange={(e) => setServiceNotes(e.target.value)}
                    placeholder="Optional notes (e.g., feed water TDS, under-sink plumbing access)"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />

                  <button
                    type="submit"
                    disabled={submittingService}
                    className="w-full py-3 bg-[#0B2559] text-white text-sm font-semibold rounded-full hover:bg-[#0066E6] disabled:opacity-60 transition-colors"
                  >
                    {submittingService ? 'Booking Technician...' : 'Confirm Service Booking'}
                  </button>
                </form>
              </>
            )}
          </div>

          <div className="lg:col-span-5 min-w-0 space-y-4">
            <h2 className="text-lg font-bold text-[#0B2559]">Your Service History ({serviceBookings.length})</h2>
            {!firebaseUser ? (
              <div className="p-6 bg-[#F4F8FD] border border-sky-100 rounded-2xl space-y-3">
                <p className="text-sm text-slate-600">Sign in to view and track your service bookings.</p>
                <button
                  type="button"
                  onClick={() => openAuthModal('customer')}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2559] rounded-full"
                >
                  Sign In
                </button>
              </div>
            ) : serviceBookings.length === 0 ? (
              <div className="p-8 bg-[#F4F8FD] border border-sky-100 rounded-2xl text-center text-sm text-slate-500">
                No service requests submitted yet.
              </div>
            ) : (
              serviceBookings.map((srv) => (
                <div key={srv.id} className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold uppercase text-[#0066E6]">
                      {srv.serviceType.replace('_', ' ')}
                    </span>
                    <span className="text-xs font-mono uppercase font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-[#0B2559] border border-sky-200">
                      {srv.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 break-words">{srv.productName}</p>
                  <p className="text-[11px] font-mono text-slate-500 break-all">Booking ID: {srv.id}</p>
                  <div className="text-xs text-slate-700 space-y-1 pt-1 border-t border-slate-100">
                    <p className="font-medium text-slate-900">
                      Contact: {srv.customerName} ({srv.phone})
                    </p>
                    <p className="text-slate-600 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 shrink-0 text-[#0066E6]" />
                      <span className="break-words">
                        {srv.preferredDate} · {srv.preferredSlot || 'Standard Slot'}
                      </span>
                    </p>
                    <p className="text-slate-600 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0066E6]" />
                      <span className="break-words">{srv.address}</span>
                    </p>
                    {typeof srv.latitude === 'number' && typeof srv.longitude === 'number' && (
                      <p className="text-[11px] font-mono text-slate-500">
                        GPS Pin: {srv.latitude.toFixed(5)}, {srv.longitude.toFixed(5)}
                      </p>
                    )}
                    {srv.notes && (
                      <p className="text-xs text-slate-600 break-words">
                        <span className="font-medium text-slate-800">Notes:</span> {srv.notes}
                      </p>
                    )}
                  </div>
                  {srv.technicianName && (
                    <p className="text-xs font-medium text-slate-800 pt-1 border-t border-slate-100">
                      Assigned Technician: {srv.technicianName} ({srv.technicianPhone})
                    </p>
                  )}
                  {(srv.status === 'requested' || srv.status === 'approved') && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await cancelOwnServiceBooking(srv.id);
                            if (lastBookedService?.id === srv.id) {
                              setLastBookedService(null);
                            }
                            showToast('Service booking cancelled', 'info');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Unable to cancel booking', 'error');
                          }
                        }}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Cancel Booking
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* PROFILE & NOTIFICATIONS TAB */}
      {activeTab === 'account' && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
          {!firebaseUser ? (
            <div className="p-8 bg-[#F4F8FD] border border-sky-100 rounded-2xl text-center space-y-3">
              <p className="text-sm text-slate-700">Sign in to manage addresses, profile, and notifications.</p>
              <button
                type="button"
                onClick={() => openAuthModal('customer')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B2559] rounded-full"
              >
                Sign In
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
              <div className="space-y-5">
                <div className="p-5 bg-white border border-slate-200 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-bold text-[#0B2559] truncate">
                      {userProfile?.displayName || firebaseUser.displayName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {firebaseUser.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={logout}
                    className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-full hover:bg-slate-50"
                  >
                    Sign Out
                  </button>
                </div>

                {!firebaseUser.emailVerified && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-2.5 text-xs text-amber-900">
                    <p className="font-semibold">Verify Your Email Address</p>
                    <p className="text-amber-800">
                      Click the link sent to <span className="font-mono">{firebaseUser.email}</span> to enable orders, addresses, and technician bookings.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => resendVerificationEmail()}
                        className="px-3.5 py-1.5 bg-white border border-amber-300 rounded-lg font-medium hover:bg-amber-100"
                      >
                        Resend Link
                      </button>
                      <button
                        type="button"
                        onClick={() => refreshVerificationStatus()}
                        className="px-3.5 py-1.5 bg-[#0B2559] text-white rounded-lg font-semibold hover:bg-[#0066E6]"
                      >
                        Refresh Verification
                      </button>
                    </div>
                  </div>
                )}

                <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-4">
                  <h2 className="text-base font-semibold text-[#0B2559]">Saved Delivery Addresses</h2>
                  {(userProfile?.addresses || []).map((addr) => (
                    <div key={addr.id} className="p-3 bg-[#F4F8FD] border border-sky-100 rounded-xl text-xs flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {addr.label} — {addr.recipientName} ({addr.phone})
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          {addr.line1}, {addr.city}, {addr.state} {addr.postalCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const remaining = (userProfile?.addresses || []).filter((a) => a.id !== addr.id);
                            await updateUserAddresses(firebaseUser.uid, remaining);
                            showToast('Address removed', 'info');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Unable to remove address', 'error');
                          }
                        }}
                        className="text-red-600 hover:underline shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ))}

                  <form onSubmit={handleSaveAddress} className="space-y-2.5 pt-2 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-700">Add New Address</p>
                      <button
                        type="button"
                        onClick={() => setShowProfileMap((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066E6] hover:underline"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {showProfileMap ? 'Hide Map Picker' : 'Pick on OpenStreetMap'}
                      </button>
                    </div>
                    {showProfileMap && (
                      <OpenStreetMapPicker
                        latitude={newAddrLat}
                        longitude={newAddrLng}
                        onLocationChange={({ lat, lng, addressLabel, parsed }) => {
                          setNewAddrLat(lat);
                          setNewAddrLng(lng);
                          if (parsed) {
                            if (parsed.line1) setNewAddrLine1(parsed.line1);
                            if (parsed.city) setNewAddrCity(parsed.city);
                            if (parsed.state) setNewAddrState(parsed.state);
                            if (parsed.postalCode) setNewAddrPin(parsed.postalCode);
                          } else if (addressLabel) {
                            setNewAddrLine1(addressLabel.slice(0, 140));
                          }
                        }}
                      />
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newAddrLabel}
                        onChange={(e) => setNewAddrLabel(e.target.value)}
                        placeholder="Label (Home/Office)"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        required
                        value={newAddrRecipient}
                        onChange={(e) => setNewAddrRecipient(e.target.value)}
                        placeholder="Recipient Name"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <input
                      type="tel"
                      required
                      value={newAddrPhone}
                      onChange={(e) => setNewAddrPhone(e.target.value)}
                      placeholder="Phone"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={newAddrLine1}
                      onChange={(e) => setNewAddrLine1(e.target.value)}
                      placeholder="Street Address"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        value={newAddrCity}
                        onChange={(e) => setNewAddrCity(e.target.value)}
                        placeholder="City"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        required
                        value={newAddrState}
                        onChange={(e) => setNewAddrState(e.target.value)}
                        placeholder="State"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        required
                        value={newAddrPin}
                        onChange={(e) => setNewAddrPin(e.target.value)}
                        placeholder="PIN"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2559] rounded-full hover:bg-[#0066E6]"
                    >
                      Save Address
                    </button>
                  </form>
                </div>
              </div>

              <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#0B2559]">Notifications &amp; Push Alerts</h2>
                  <button
                    type="button"
                    onClick={handleEnablePush}
                    className="px-3.5 py-1.5 text-xs font-medium text-[#0066E6] bg-sky-50 border border-sky-200 rounded-full hover:bg-sky-100"
                  >
                    Enable Push Alerts
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-sm text-slate-500">No notifications yet.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={async () => {
                          if (n.isRead) return;
                          if (n.userId === 'all') {
                            markBroadcastNotificationRead(n.id);
                            return;
                          }
                          try {
                            await markNotificationRead(n.id);
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Unable to mark alert read', 'error');
                          }
                        }}
                        className={`p-3 border rounded-xl cursor-pointer ${
                          n.isRead ? 'bg-white border-slate-200' : 'bg-[#EFF6FF] border-sky-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-slate-900">{n.title}</span>
                          <span className="uppercase text-slate-500 shrink-0">{n.type}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{n.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* HELP & LEGAL TAB */}
      {activeTab === 'support' && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-[#0B2559]">AquaPure Support &amp; Policies</h1>
            <div className="flex items-center gap-1 p-1 bg-[#F4F8FD] border border-sky-100 rounded-full overflow-x-auto no-scrollbar">
              {[
                { id: 'faq', label: 'FAQs & Support' },
                { id: 'privacy', label: 'Privacy Policy' },
                { id: 'terms', label: 'Terms & Conditions' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLegalView(item.id as typeof legalView)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full whitespace-nowrap ${
                    legalView === item.id ? 'bg-[#0B2559] text-white font-semibold' : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {legalView === 'faq' && (
            <div className="space-y-4">
              {faqs.map((faq, idx) => (
                <div key={faq.q} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 text-sm font-semibold text-[#0B2559]"
                  >
                    <span>{faq.q}</span>
                    <HelpCircle className="w-4 h-4 text-[#0066E6] shrink-0" />
                  </button>
                  {openFaq === idx && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              ))}
              <div className="p-6 bg-[#0B2559] text-white rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold">Need Direct Engineering Support?</h2>
                  <p className="text-xs text-sky-200 mt-1">
                    Support Desk: support@aquapure-commerce.com · Commercial Hotline: +91 80 4500 9200
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('service')}
                  className="px-5 py-2.5 bg-[#0066E6] text-white text-xs font-semibold rounded-full hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
                >
                  Book Technician Visit
                </button>
              </div>
            </div>
          )}

          {legalView === 'privacy' && (
            <div className="p-6 bg-white border border-slate-200 rounded-2xl space-y-3 text-sm text-slate-600 leading-relaxed">
              <h2 className="text-lg font-bold text-[#0B2559]">Privacy Policy</h2>
              <p>
                AquaPure Commerce collects account identifiers, delivery addresses, OpenStreetMap service coordinates, and order metadata solely to fulfill product deliveries and technician service visits.
              </p>
              <p>
                Personal contact records are strictly access-controlled to the authenticated account owner. Payment card and UPI credentials are processed via Razorpay Secure Checkout and are never stored on AquaPure servers.
              </p>
            </div>
          )}

          {legalView === 'terms' && (
            <div className="p-6 bg-white border border-slate-200 rounded-2xl space-y-3 text-sm text-slate-600 leading-relaxed">
              <h2 className="text-lg font-bold text-[#0B2559]">Terms &amp; Conditions</h2>
              <p>
                All water purification systems and components carry manufacturer warranty coverage ranging from 3 months (consumable spun filters) to 36 months (stainless steel RO purifiers).
              </p>
              <p>
                Orders placed before 2:00 PM IST ship same business day from regional hubs. Warranty service visits can be scheduled directly from the Book Service tab.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Clean Mobile Bottom Bar (<= 15% height, 5 focused items) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-15 bg-white/95 backdrop-blur-sm border-t border-slate-200 px-1 flex items-center justify-around"
      >
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'catalog', label: 'Products', icon: Droplet },
          { id: 'service', label: 'Service', icon: Wrench },
          { id: 'orders', label: 'Orders', icon: Package },
          { id: 'account', label: 'Account', icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id as CustomerTab)}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] px-2 py-1 text-[10px] font-medium rounded-lg transition-colors ${
                active ? 'text-[#0066E6] font-semibold' : 'text-slate-500 hover:text-[#0B2559]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
