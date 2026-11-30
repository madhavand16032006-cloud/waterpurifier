import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Clock, PackageCheck, Search, ShieldAlert, ShoppingBag } from 'lucide-react';
import { ProductCard } from '../../components/ProductCard';
import { useApp } from '../../context/AppContext';
import { registerDealerApplication } from '../../services/firestoreService';
import type { Product } from '../../types';

interface DealerPortalProps {
  onSelectProduct: (product: Product) => void;
  onOpenDealerCart: () => void;
  selectedCategory?: string;
  onSelectCategory?: (categoryId: string) => void;
}

export const DealerPortal: React.FC<DealerPortalProps> = ({
  onSelectProduct,
  onOpenDealerCart,
  selectedCategory: externalCategory,
  onSelectCategory,
}) => {
  const {
    firebaseUser,
    userProfile,
    dealerAccount,
    isAdmin,
    isApprovedDealer,
    products,
    categories,
    dealerCartItems,
    orders,
    notifications,
    addToCart,
    openAuthModal,
    resendVerificationEmail,
    refreshVerificationStatus,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'wholesale' | 'orders' | 'profile'>('wholesale');
  const [searchQuery, setSearchQuery] = useState('');
  const [internalCategory, setInternalCategory] = useState('all');
  const selectedCategory = externalCategory ?? internalCategory;
  const setSelectedCategory = (cat: string) => {
    setInternalCategory(cat);
    onSelectCategory?.(cat);
  };

  // Inline application form if logged-in user hasn't registered a dealer profile yet
  const [businessName, setBusinessName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [contactPerson, setContactPerson] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [businessAddress, setBusinessAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);

  useEffect(() => {
    if (!contactPerson && userProfile?.displayName) setContactPerson(userProfile.displayName);
    if (!phone && userProfile?.phone) setPhone(userProfile.phone);
  }, [userProfile, contactPerson, phone]);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.isPublished),
    [products]
  );

  const filteredWholesale = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [publishedProducts, selectedCategory, searchQuery]);

  const dealerOrders = useMemo(
    () => orders.filter((o) => o.orderType === 'dealer'),
    [orders]
  );

  // Security gate: prevent plain customer accounts from accessing dealer features
  if (!firebaseUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <Building2 className="w-12 h-12 text-[#0A1D37] mx-auto" />
        <h1 className="text-2xl font-bold text-[#0A1D37]">AquaPure Authorized Dealer Portal</h1>
        <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
          Access wholesale pricing, bulk MOQ ordering, GST invoicing, and partner-exclusive commercial RO promotions. Sign in with an approved dealer account or submit your dealership application.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('dealer')}
          className="px-6 py-3 bg-[#0A1D37] text-white text-sm font-semibold rounded-xl hover:bg-[#132B4D] transition-colors"
        >
          Sign In / Register as Dealer
        </button>
      </div>
    );
  }

  if (!firebaseUser.emailVerified) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-amber-200 rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <Clock className="w-12 h-12 text-amber-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#0A1D37]">Email Verification Required</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Please verify <span className="font-mono text-slate-900">{firebaseUser.email}</span> using the link sent to your inbox. Once verified, your dealer GST application is automatically submitted for administrator approval.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => resendVerificationEmail()}
              className="px-4 py-2.5 text-xs font-semibold border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              Resend Verification Link
            </button>
            <button
              type="button"
              onClick={() => refreshVerificationStatus()}
              className="px-5 py-2.5 text-xs font-semibold bg-[#0A1D37] text-white rounded-xl hover:bg-[#132B4D]"
            >
              I&apos;ve Verified — Refresh Status
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (userProfile?.role === 'customer' && !dealerAccount && !isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
        <div className="p-5 sm:p-6 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <h1 className="text-base font-bold text-slate-900">
              Customer Account Restricted from B2B Wholesale Portal
            </h1>
            <p className="text-sm text-slate-700 mt-1 leading-relaxed">
              Your current profile ({firebaseUser.email}) is a retail customer account. To unlock dealer wholesale pricing and bulk ordering, submit a business verification application below for administrator approval.
            </p>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSubmittingApp(true);
            try {
              await registerDealerApplication({
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                businessName,
                gstNumber,
                contactPerson,
                phone,
                businessAddress,
                city,
                state: stateName,
                postalCode,
              });
              showToast('Dealer application submitted for admin review', 'success');
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Unable to submit dealer form', 'error');
            } finally {
              setSubmittingApp(false);
            }
          }}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-[#0A1D37]">Apply for Dealer B2B Partnership</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Legal Business Name"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value)}
              placeholder="GSTIN / Business Tax ID"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="Authorized Signatory"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Business Phone"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <input
            type="text"
            required
            value={businessAddress}
            onChange={(e) => setBusinessAddress(e.target.value)}
            placeholder="Registered Business Address"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="State"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="PIN Code"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={submittingApp}
            className="w-full sm:w-auto px-5 py-2.5 bg-[#0A1D37] text-white text-sm font-semibold rounded-xl hover:bg-[#132B4D]"
          >
            {submittingApp ? 'Submitting...' : 'Submit Dealer Application'}
          </button>
        </form>
      </div>
    );
  }

  // Dealer registered, waiting for admin approval or suspended/rejected
  if (!isApprovedDealer && !isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <Clock className="w-12 h-12 text-amber-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#0A1D37]">
            Dealer Account Status: {(dealerAccount?.status || 'pending').toUpperCase()}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {dealerAccount?.status === 'rejected'
              ? 'Your dealership application was declined by the compliance team. Please contact partner support.'
              : dealerAccount?.status === 'suspended'
              ? 'Your wholesale ordering privileges are currently suspended. Contact AquaPure partner operations.'
              : `Thank you for registering ${dealerAccount?.businessName || 'your business'} (GSTIN: ${dealerAccount?.gstNumber || 'Pending Verification'}). An AquaPure administrator must approve your account before wholesale pricing and bulk ordering are enabled.`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="bg-[#0A1D37] text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-sky-300">
            Authorized B2B Partner · {dealerAccount?.discountTier || 'Admin Preview Tier'}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold">
            {dealerAccount?.businessName || 'AquaPure Wholesale Catalog'}
          </h1>
          <p className="text-xs text-slate-300">
            Bulk promo code <span className="font-mono text-white">DEALERBULK15</span> applies 15% extra discount on bulk orders above INR 50,000.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-white/10 rounded-lg overflow-x-auto no-scrollbar">
            {[
              { id: 'wholesale', label: 'Wholesale Catalog' },
              { id: 'orders', label: `Bulk Orders (${dealerOrders.length})` },
              { id: 'profile', label: 'Business Profile' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item.id ? 'bg-white text-[#0A1D37] font-semibold' : 'text-slate-200 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenDealerCart}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0284C7] text-white text-xs font-semibold rounded-lg hover:bg-sky-500 whitespace-nowrap shrink-0 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            Bulk Cart ({dealerCartItems.reduce((s, i) => s + i.quantity, 0)})
          </button>
        </div>
      </div>

      {tab === 'wholesale' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wholesale SKUs..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                  selectedCategory === 'all'
                    ? 'bg-[#0A1D37] text-white border-[#0A1D37]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                    selectedCategory === c.id
                      ? 'bg-[#0A1D37] text-white border-[#0A1D37]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredWholesale.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isDealerView
                onSelect={onSelectProduct}
                onAddToCart={(item) => addToCart(item, item.minBulkQty, true)}
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {dealerOrders.length === 0 ? (
            <div className="p-12 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-2">
              <PackageCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-600">No wholesale bulk orders placed yet.</p>
            </div>
          ) : (
            dealerOrders.map((o) => (
              <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-sm font-bold font-mono text-[#0A1D37]">{o.orderNumber}</p>
                    <p className="text-xs text-slate-500 uppercase">
                      {o.orderStatus} · {o.paymentMethod} ({o.paymentStatus})
                    </p>
                  </div>
                  <p className="text-base font-bold font-mono tabular-nums text-[#0A1D37]">
                    INR {o.totalAmount.toLocaleString('en-IN')}
                  </p>
                </div>
                {o.items.map((item) => (
                  <div key={item.productId} className="flex justify-between gap-2 text-xs text-slate-700">
                    <span className="truncate">
                      {item.quantity} units x {item.name}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      INR {item.lineTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 text-sm">
            <h2 className="text-base font-bold text-[#0A1D37]">Registered Business Details</h2>
            <p><span className="text-slate-500">Business:</span> {dealerAccount?.businessName || 'Admin Mode'}</p>
            <p><span className="text-slate-500">GSTIN:</span> <span className="font-mono">{dealerAccount?.gstNumber || 'N/A'}</span></p>
            <p><span className="text-slate-500">Contact:</span> {dealerAccount?.contactPerson} ({dealerAccount?.phone})</p>
            <p><span className="text-slate-500">Address:</span> {dealerAccount?.businessAddress}, {dealerAccount?.city} {dealerAccount?.postalCode}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-bold text-[#0A1D37]">Dealer Notifications</h2>
            {notifications.filter((n) => n.type === 'dealer' || n.type === 'order').length === 0 ? (
              <p className="text-xs text-slate-500">No dealer notifications yet.</p>
            ) : (
              notifications
                .filter((n) => n.type === 'dealer' || n.type === 'order')
                .map((n) => (
                  <div key={n.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                    <p className="font-semibold text-slate-900">{n.title}</p>
                    <p className="text-slate-600 mt-0.5">{n.body}</p>
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
