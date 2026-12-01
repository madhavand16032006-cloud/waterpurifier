import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Droplets,
  Heart,
  HelpCircle,
  Home,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
  User as UserIcon,
  Wrench,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProductDetailPage } from './components/ProductDetailPage';
import { AppProvider, useApp } from './context/AppContext';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { CustomerPortal, type CustomerTab } from './pages/customer/CustomerPortal';
import { DealerPortal } from './pages/dealer/DealerPortal';
import type { Product } from './types';

const AquaPureShell: React.FC = () => {
  const {
    portal,
    setPortal,
    firebaseUser,
    isAdmin,
    products,
    openAuthModal,
    addToCart,
    cartItems,
    dealerCartItems,
    wishlistIds,
    toast,
    showToast,
  } = useApp();

  const [customerTab, setCustomerTab] = useState<CustomerTab>('home');
  const [catalogCategory, setCatalogCategory] = useState<string>('all');
  const [dealerCategory, setDealerCategory] = useState<string>('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');

  const isDealerView = portal === 'dealer';
  const activeCartCount = (isDealerView ? dealerCartItems : cartItems).reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          return;
        }
        if (selectedProduct) {
          setSelectedProduct(null);
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        const key = e.key.toLowerCase();
        const target = e.target as HTMLElement | null;
        const isEditingText =
          target instanceof HTMLTextAreaElement ||
          target?.isContentEditable ||
          (target instanceof HTMLInputElement &&
            !['button', 'checkbox', 'radio', 'submit', 'reset'].includes(target.type) &&
            target.value.length > 0);

        if (key === 'm') {
          e.preventDefault();
          e.stopPropagation();
          setSelectedProduct(null);
          setPortal('admin');
          setMobileMenuOpen(false);
          setMobileSearchOpen(false);
          showToast('Admin Panel opened', 'info');
        } else if (key === 'n' || (key === 'z' && !isEditingText)) {
          e.preventDefault();
          e.stopPropagation();
          setSelectedProduct(null);
          setPortal('dealer');
          setMobileMenuOpen(false);
          setMobileSearchOpen(false);
          showToast('Dealer Portal opened', 'info');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [mobileMenuOpen, selectedProduct, setPortal, showToast]);

  const navigateCustomer = (tab: CustomerTab) => {
    setSelectedProduct(null);
    setPortal('customer');
    setCustomerTab(tab);
    setMobileMenuOpen(false);
  };

  const handleHeaderSearchChange = (value: string) => {
    setHeaderSearch(value);
    setSelectedProduct(null);
    if (portal !== 'customer') {
      setPortal('customer');
    }
    if (value.trim() && customerTab !== 'catalog') {
      setCustomerTab('catalog');
    }
  };

  const mobileMenuItems: Array<{
    id: CustomerTab;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: 'home',
      label: 'Home',
      subtitle: 'Storefront & water solutions',
      icon: Home,
    },
    {
      id: 'catalog',
      label: 'Products',
      subtitle: `Browse all ${products.filter((p) => p.isPublished).length} systems & kits`,
      icon: Droplets,
    },
    {
      id: 'service',
      label: 'Book Service',
      subtitle: 'Installation, AMC & repair visits',
      icon: Wrench,
    },
    {
      id: 'wishlist',
      label: 'Wishlist',
      subtitle: 'Saved water purifiers',
      icon: Heart,
      badge: wishlistIds.length,
    },
    {
      id: 'orders',
      label: 'My Orders',
      subtitle: 'Track shipments & invoices',
      icon: Package,
    },
    {
      id: 'support',
      label: 'Support & FAQ',
      subtitle: 'Help centre, privacy & terms',
      icon: HelpCircle,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 overflow-x-hidden">
      {/* Slim Top Royal Blue Announcement Strip */}
      <div className="bg-[#0B3B8C] text-white text-[11px] sm:text-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-8 sm:h-9 flex items-center justify-center gap-2.5 sm:gap-5 overflow-x-auto no-scrollbar whitespace-nowrap">
          <span className="inline-flex items-center gap-1 font-medium">
            <Droplets className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            Clean Water. Better Life.
          </span>
          <span className="text-white/35" aria-hidden="true">|</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-sky-100">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            Trusted Nationwide
          </span>
          <span className="hidden sm:inline text-white/35" aria-hidden="true">|</span>
          <span className="inline-flex items-center gap-1 text-sky-100">
            <Truck className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            Free Shipping Above ₹999
          </span>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          {/* Mobile Left: Hamburger Toggle */}
          <div className="flex items-center gap-2 shrink-0 md:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(true);
                setMobileSearchOpen(false);
              }}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center w-10 h-10 -ml-1 rounded-xl text-[#0B2559] hover:bg-[#EFF6FF] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateCustomer('home');
            }}
            className="inline-flex items-center gap-2 text-lg sm:text-xl font-bold tracking-tight text-[#0066E6] whitespace-nowrap shrink-0 font-display"
          >
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-[#29A5FF] to-[#0055CC] text-white flex items-center justify-center shadow-xs">
              <Droplets className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white/25" />
            </span>
            <span>AquaPure</span>
          </a>

          {/* Desktop Center Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700">
            <button
              type="button"
              onClick={() => navigateCustomer('home')}
              className={`h-16 inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                portal === 'customer' && customerTab === 'home'
                  ? 'border-[#0066E6] text-[#0066E6] font-semibold'
                  : 'border-transparent hover:text-[#0066E6]'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigateCustomer('catalog')}
              className={`h-16 inline-flex items-center gap-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                portal === 'customer' && customerTab === 'catalog'
                  ? 'border-[#0066E6] text-[#0066E6] font-semibold'
                  : 'border-transparent hover:text-[#0066E6]'
              }`}
            >
              <span>Products</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => navigateCustomer('service')}
              className={`h-16 inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                portal === 'customer' && customerTab === 'service'
                  ? 'border-[#0066E6] text-[#0066E6] font-semibold'
                  : 'border-transparent hover:text-[#0066E6]'
              }`}
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => navigateCustomer('orders')}
              className={`h-16 inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                portal === 'customer' && customerTab === 'orders'
                  ? 'border-[#0066E6] text-[#0066E6] font-semibold'
                  : 'border-transparent hover:text-[#0066E6]'
              }`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => navigateCustomer('support')}
              className={`h-16 inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                portal === 'customer' && customerTab === 'support'
                  ? 'border-[#0066E6] text-[#0066E6] font-semibold'
                  : 'border-transparent hover:text-[#0066E6]'
              }`}
            >
              Support
            </button>
          </nav>

          {/* Right Controls: Search + Cart + Desktop Login */}
          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            {portal === 'customer' && (
              <div className="hidden lg:flex items-center relative w-48 xl:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={headerSearch}
                  onChange={(e) => handleHeaderSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      navigateCustomer('catalog');
                    }
                  }}
                  placeholder="Search..."
                  aria-label="Search purifiers and parts"
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#EFF6FF] border border-sky-100 rounded-full text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0066E6] focus:bg-white transition-colors"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen((v) => !v);
                setMobileMenuOpen(false);
              }}
              aria-label="Toggle product search"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-[#0B2559] hover:bg-sky-50 transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            {portal !== 'admin' && (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label="Open shopping cart"
                className="relative inline-flex items-center justify-center w-10 h-10 rounded-full text-[#0B2559] hover:bg-sky-50 transition-colors shrink-0"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0066E6] text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center">
                  {activeCartCount}
                </span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSelectedProduct(null);
                  setPortal(portal === 'admin' ? 'customer' : 'admin');
                }}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 min-h-[38px] text-xs font-semibold text-[#0B2559] bg-sky-50 border border-sky-200 rounded-full hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#0066E6]" />
                <span>{portal === 'admin' ? 'Storefront' : 'Admin Panel'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSelectedProduct(null);
                if (firebaseUser) {
                  setPortal('customer');
                  setCustomerTab('account');
                } else {
                  openAuthModal(portal === 'dealer' ? 'dealer' : 'customer');
                }
              }}
              className="hidden md:inline-flex items-center gap-1.5 px-5 py-2 min-h-[38px] text-xs font-semibold text-white bg-[#0B2559] rounded-full hover:bg-[#0066E6] transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{firebaseUser ? 'Account' : 'Login'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Quick Search Bar */}
        {mobileSearchOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-4 py-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                autoFocus
                value={headerSearch}
                onChange={(e) => handleHeaderSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    navigateCustomer('catalog');
                    setMobileSearchOpen(false);
                  }
                }}
                placeholder="Search purifiers, RO plants, filters..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#EFF6FF] border border-sky-200 rounded-full focus:outline-none focus:border-[#0066E6]"
              />
            </div>
          </div>
        )}
      </header>

      {/* Clean Slide-Over Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            aria-hidden="true"
          />

          <aside
            aria-label="Mobile menu"
            className="relative z-10 w-[84%] max-w-xs h-full bg-white shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="px-4 h-16 border-b border-slate-100 flex items-center justify-between shrink-0">
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  navigateCustomer('home');
                }}
                className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-[#0066E6] font-display"
              >
                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#29A5FF] to-[#0055CC] text-white flex items-center justify-center shadow-xs">
                  <Droplets className="w-3.5 h-3.5 fill-white/25" />
                </span>
                <span>AquaPure</span>
              </a>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 hover:text-[#0B2559] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Account Summary Card */}
            <div className="p-4 border-b border-slate-100 shrink-0">
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#EBF4FF] to-[#F4F9FF] border border-sky-100 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B2559] truncate">
                    {firebaseUser ? firebaseUser.displayName || firebaseUser.email : 'Welcome to AquaPure'}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate mt-0.5">
                    {firebaseUser ? 'Manage orders & alerts' : 'Sign in for tracking & service'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSelectedProduct(null);
                    if (firebaseUser) {
                      setPortal('customer');
                      setCustomerTab('account');
                    } else {
                      openAuthModal('customer');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B2559] rounded-full hover:bg-[#0066E6] transition-colors whitespace-nowrap shrink-0"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>{firebaseUser ? 'Account' : 'Login'}</span>
                </button>
              </div>
            </div>

            {/* Clean Single-Column Navigation Links */}
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {mobileMenuItems.map((item) => {
                const Icon = item.icon;
                const active = portal === 'customer' && customerTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateCustomer(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors ${
                      active
                        ? 'bg-[#EFF6FF] text-[#0066E6]'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#0066E6] text-white'
                          : 'bg-[#F4F8FD] text-[#0066E6]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>

                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-tight ${active ? 'font-bold text-[#0B2559]' : 'font-semibold text-[#0B2559]'}`}>
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>

                    {typeof item.badge === 'number' && item.badge > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#0066E6] text-white text-[10px] font-bold font-mono">
                        {item.badge}
                      </span>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                );
              })}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSelectedProduct(null);
                    setPortal('admin');
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left bg-[#0B2559] text-white mt-2"
                >
                  <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-sky-300" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold leading-tight">Admin Panel</p>
                    <p className="text-[11px] text-sky-200 truncate mt-0.5">
                      Manage catalog, orders &amp; dealers
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-sky-200 shrink-0" />
                </button>
              )}
            </nav>

            <div className="px-4 py-3 border-t border-slate-100 bg-[#F8FBFF] text-[11px] text-slate-500 flex items-center justify-between shrink-0">
              <span>AquaPure Care</span>
              <span className="font-mono text-[#0066E6]">+91 80 4500 9200</span>
            </div>
          </aside>
        </div>
      )}

      {/* Active Workspace */}
      <main className="flex-1">
        {selectedProduct && portal !== 'admin' ? (
          <ProductDetailPage
            product={selectedProduct}
            isDealerView={isDealerView}
            onBack={() => setSelectedProduct(null)}
            onSelectCategory={(catId) => {
              setSelectedProduct(null);
              if (isDealerView) {
                setDealerCategory(catId);
              } else {
                setCatalogCategory(catId);
                setCustomerTab('catalog');
              }
            }}
            onSelectProduct={setSelectedProduct}
            onBuyNow={(item, qty) => {
              addToCart(item, qty, isDealerView);
              setCartOpen(true);
            }}
            onBookService={
              !isDealerView
                ? () => {
                    setSelectedProduct(null);
                    setCustomerTab('service');
                  }
                : undefined
            }
          />
        ) : (
          <>
            {portal === 'customer' && (
              <CustomerPortal
                activeTab={customerTab}
                setActiveTab={setCustomerTab}
                onSelectProduct={setSelectedProduct}
                onOpenCart={() => setCartOpen(true)}
                externalSearchQuery={headerSearch}
                onExternalSearchChange={setHeaderSearch}
                selectedCategory={catalogCategory}
                onSelectCategory={setCatalogCategory}
              />
            )}
            {portal === 'dealer' && (
              <DealerPortal
                onSelectProduct={setSelectedProduct}
                onOpenDealerCart={() => setCartOpen(true)}
                selectedCategory={dealerCategory}
                onSelectCategory={setDealerCategory}
              />
            )}
            {portal === 'admin' && <AdminDashboard />}
          </>
        )}
      </main>

      {/* Clean Customer Footer */}
      {portal !== 'admin' && (
        <footer className="border-t border-slate-200 bg-[#F4F8FD] pt-8 pb-24 md:py-8 px-4 sm:px-6 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <p className="text-slate-600">
              AquaPure Commerce · Residential &amp; Commercial Water Purification Systems
            </p>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => navigateCustomer('support')}
                className="hover:text-[#0066E6] transition-colors"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => navigateCustomer('support')}
                className="hover:text-[#0066E6] transition-colors"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => navigateCustomer('service')}
                className="hover:text-[#0066E6] transition-colors"
              >
                Service Support
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Modals & Drawers */}
      <AuthModal />
      <CartDrawer
        open={cartOpen}
        isDealerMode={isDealerView}
        onClose={() => setCartOpen(false)}
        onOrderComplete={() => {
          setSelectedProduct(null);
          if (!isDealerView) setCustomerTab('orders');
        }}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 left-4 sm:left-auto sm:max-w-sm z-50 px-4 py-3 rounded-xl text-xs font-medium shadow-lg border ${
            toast.type === 'error'
              ? 'bg-red-950 text-white border-red-800'
              : toast.type === 'success'
              ? 'bg-[#0B2559] text-white border-[#0066E6]'
              : 'bg-white text-slate-900 border-slate-300'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AquaPureShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
