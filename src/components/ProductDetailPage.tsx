import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Film,
  Heart,
  Play,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchReviewsForProduct, submitProductReview } from '../services/firestoreService';
import type { Product, Review } from '../types';
import { resolveProductMediaGallery } from '../utils/productVisuals';
import { ProductCard } from './ProductCard';
import { ProductVideoPlayer } from './ProductVideoPlayer';

interface ProductDetailPageProps {
  product: Product;
  isDealerView?: boolean;
  onBack: () => void;
  onSelectCategory?: (categoryId: string) => void;
  onSelectProduct: (product: Product) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onBookService?: () => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  isDealerView = false,
  onBack,
  onSelectCategory,
  onSelectProduct,
  onBuyNow,
  onBookService,
}) => {
  const {
    products,
    firebaseUser,
    userProfile,
    wishlistIds,
    toggleWishlist,
    addToCart,
    openAuthModal,
    showToast,
  } = useApp();

  const [qty, setQty] = useState(isDealerView ? product.minBulkQty : 1);
  const [activeMediaIdx, setActiveMediaIdx] = useState<0 | 1 | 2>(0);
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setActiveMediaIdx(0);
    setImgErrors({});
    setQty(isDealerView ? product.minBulkQty : 1);
    setLoadingReviews(true);
    fetchReviewsForProduct(product.id)
      .then((list) => setReviews(list))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product.id, product.minBulkQty, isDealerView]);

  const unitPrice = isDealerView ? product.wholesalePrice : product.retailPrice;
  const minQty = isDealerView ? product.minBulkQty : 1;
  const isWishlisted = wishlistIds.includes(product.id);
  const mediaGallery = resolveProductMediaGallery(product);
  const [photo1, photo2] = mediaGallery.photos;

  const savingsPct = Math.round(
    ((product.retailPrice - product.wholesalePrice) / Math.max(1, product.retailPrice)) * 100
  );

  const related = products
    .filter((p) => p.isPublished && p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 4);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthModal(isDealerView ? 'dealer' : 'customer');
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Please verify your email address before posting a product review.', 'error');
      return;
    }
    if (newComment.trim().length < 2) {
      showToast('Please enter at least 2 characters for your review.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitProductReview({
        productId: product.id,
        userId: firebaseUser.uid,
        userName: userProfile?.displayName || firebaseUser.displayName || 'Verified Buyer',
        rating: newRating,
        comment: newComment,
      });
      setNewComment('');
      const refreshed = await fetchReviewsForProduct(product.id);
      setReviews(refreshed);
      showToast('Review published', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="bg-white pb-16">
      {/* Top Breadcrumb & Back Strip */}
      <div className="bg-[#F4F8FD] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-[#0B2559] hover:border-[#0066E6] hover:text-[#0066E6] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="hover:text-[#0066E6] transition-colors hidden sm:inline shrink-0"
              >
                {isDealerView ? 'Wholesale Catalog' : 'Catalog'}
              </button>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              {product.categoryName && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectCategory ? onSelectCategory(product.categoryId) : onBack()
                    }
                    className="hover:text-[#0066E6] transition-colors truncate"
                  >
                    {product.categoryName}
                  </button>
                  <span aria-hidden="true">/</span>
                </>
              )}
              <span className="font-mono text-[#0B2559] font-medium shrink-0">{product.sku}</span>
            </nav>
          </div>

          {!isDealerView && onBookService && (
            <button
              type="button"
              onClick={onBookService}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066E6] hover:text-[#0B2559] transition-colors shrink-0"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Book Installation</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Product Showcase */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Multi-Image + Product Video Gallery + Assurance Row */}
          <div className="lg:col-span-6 space-y-3.5">
            <div className="relative aspect-4/3 rounded-2xl overflow-hidden border border-slate-200 shadow-xs bg-[#F4F8FD]">
              {activeMediaIdx === 2 ? (
                <ProductVideoPlayer
                  product={product}
                  primaryImageUrl={photo1.imageUrl}
                  secondaryImageUrl={photo2.imageUrl}
                />
              ) : (
                (() => {
                  const activePhoto = activeMediaIdx === 1 ? photo2 : photo1;
                  const failed = Boolean(imgErrors[activeMediaIdx]);
                  return (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${activePhoto.backdropClass}`}
                    >
                      {!failed ? (
                        <img
                          src={activePhoto.imageUrl}
                          alt={`${product.name} — ${activePhoto.label}`}
                          style={activePhoto.imgStyle}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setImgErrors((prev) => ({ ...prev, [activeMediaIdx]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-[#F4F8FD] text-slate-400 p-6 text-center">
                          <Droplets className="w-10 h-10 mb-2 text-[#0066E6]" />
                          <span className="text-sm font-medium text-slate-600">{product.name}</span>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}

              {/* Subtle Top Media Indicator + Prev/Next Buttons when viewing photos */}
              {activeMediaIdx !== 2 && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#0B2559]/80 backdrop-blur-xs text-white text-[11px] font-medium flex items-center gap-1.5">
                  <span className="font-mono tabular-nums">{activeMediaIdx + 1}/3</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMediaIdx === 1 ? photo2.label : photo1.label}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  setActiveMediaIdx((idx) => ((idx + 2) % 3) as 0 | 1 | 2)
                }
                aria-label="Previous product media"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 border border-slate-200/80 text-[#0B2559] hover:bg-[#0B2559] hover:text-white flex items-center justify-center shadow-sm transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveMediaIdx((idx) => ((idx + 1) % 3) as 0 | 1 | 2)
                }
                aria-label="Next product media"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 border border-slate-200/80 text-[#0B2559] hover:bg-[#0B2559] hover:text-white flex items-center justify-center shadow-sm transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Thumbnail Strip: Photo 1 + Photo 2 + Product Video */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[photo1, photo2].map((photo, idx) => {
                const selected = activeMediaIdx === idx;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActiveMediaIdx(idx as 0 | 1)}
                    className={`group relative flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 rounded-xl border text-left transition-all ${
                      selected
                        ? 'border-[#0066E6] bg-[#EFF6FF] ring-2 ring-[#0066E6]/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-full aspect-16/10 sm:aspect-auto sm:w-14 sm:h-11 rounded-lg overflow-hidden bg-gradient-to-br ${photo.backdropClass} shrink-0 border border-slate-100`}
                    >
                      <img
                        src={photo.imageUrl}
                        alt={photo.label}
                        style={photo.imgStyle}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 w-full">
                      <p className="text-[11px] sm:text-xs font-semibold text-[#0B2559] truncate">
                        Photo {idx + 1}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{photo.label}</p>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setActiveMediaIdx(2)}
                className={`group relative flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 rounded-xl border text-left transition-all ${
                  activeMediaIdx === 2
                    ? 'border-[#0066E6] bg-[#EFF6FF] ring-2 ring-[#0066E6]/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="relative w-full aspect-16/10 sm:aspect-auto sm:w-14 sm:h-11 rounded-lg overflow-hidden bg-[#0B2559] shrink-0 flex items-center justify-center">
                  <img
                    src={photo1.imageUrl}
                    alt={`${product.name} video preview`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-50"
                  />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-6 h-6 rounded-full bg-[#0066E6] text-white flex items-center justify-center shadow-xs">
                      <Play className="w-3 h-3 fill-white ml-0.5" />
                    </span>
                  </span>
                </div>
                <div className="min-w-0 w-full">
                  <p className="text-[11px] sm:text-xs font-semibold text-[#0B2559] truncate flex items-center gap-1">
                    <Film className="w-3 h-3 text-[#0066E6] shrink-0 hidden sm:inline" />
                    <span>Product Video</span>
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono truncate">Demo · 0:15</p>
                </div>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="p-3 rounded-xl bg-[#F4F8FD] border border-sky-100 flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#0066E6] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-xs font-semibold text-[#0B2559] truncate">
                    {product.warrantyMonths} Mo Warranty
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">Manufacturer care</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F8FD] border border-sky-100 flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#0066E6] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-xs font-semibold text-[#0B2559] truncate">
                    {isDealerView ? 'Bulk Dispatch' : 'Free Shipping'}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {isDealerView ? 'Free above ₹50k' : 'Above ₹999'}
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F8FD] border border-sky-100 flex items-center gap-2.5">
                <Droplets className="w-4 h-4 text-[#0066E6] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-xs font-semibold text-[#0B2559] truncate">
                    Genuine OEM
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">Certified grade</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Purchase & Technical Summary */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0066E6]">
                <span>{product.categoryName || 'AquaPure Systems'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-500">{product.sku}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-[2.1rem] font-bold text-[#0B2559] leading-tight">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-600 pt-1">
                <span className="inline-flex items-center gap-1 font-semibold text-[#0B2559] tabular-nums">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {product.rating.toFixed(1)}
                </span>
                <span>{product.reviewCount} verified ratings</span>
                <span aria-hidden="true">·</span>
                <span className={product.stockQty > 0 ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                  {product.stockQty > 0 ? `In stock (${product.stockQty} units ready)` : 'Currently out of stock'}
                </span>
              </div>
            </div>

            <div className="py-4 border-y border-slate-200 flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">
                  {isDealerView
                    ? 'Authorized Dealer Wholesale Rate'
                    : 'Retail Price (Inclusive of GST)'}
                </p>
                <p className="text-3xl sm:text-4xl font-bold text-[#0B2559] font-mono tabular-nums mt-1">
                  ₹{unitPrice.toLocaleString('en-IN')}
                </p>
              </div>

              {isDealerView ? (
                <div className="text-left sm:text-right text-xs text-slate-500">
                  <p className="line-through font-mono">
                    MRP ₹{product.retailPrice.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[#0066E6] font-semibold mt-0.5">
                    Save {savingsPct}% · Min Bulk Qty: {product.minBulkQty}
                  </p>
                </div>
              ) : (
                <div className="text-left sm:text-right text-xs text-slate-500">
                  <p className="font-medium text-slate-700">Warranty: {product.warrantyMonths} Months</p>
                  <p className="mt-0.5">
                    Use <span className="font-mono font-semibold text-[#0066E6]">AQUA10</span> for 10% off
                  </p>
                </div>
              )}
            </div>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {product.description}
            </p>

            {/* Quick Spec Highlights */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FBFF] border border-sky-100 rounded-xl p-3.5">
              <div>
                <p className="text-slate-500">Flow / Output</p>
                <p className="font-semibold text-[#0B2559] mt-0.5">{product.specifications.flowRate}</p>
              </div>
              <div>
                <p className="text-slate-500">Capacity</p>
                <p className="font-semibold text-[#0B2559] mt-0.5">{product.specifications.storageCapacity}</p>
              </div>
              <div>
                <p className="text-slate-500">TDS Compatibility</p>
                <p className="font-semibold text-[#0B2559] mt-0.5">{product.specifications.tdsRange}</p>
              </div>
              <div>
                <p className="text-slate-500">Power Rating</p>
                <p className="font-semibold text-[#0B2559] mt-0.5">{product.specifications.powerRating}</p>
              </div>
            </div>

            {/* Quantity + Cart Actions */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center border border-slate-300 rounded-full bg-white h-12">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(minQty, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-11 h-full text-base font-medium text-slate-700 hover:bg-slate-100 rounded-l-full"
                  >
                    -
                  </button>
                  <span className="px-4 text-sm font-mono font-semibold tabular-nums text-[#0B2559]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(product.stockQty || 999, q + 1))}
                    aria-label="Increase quantity"
                    className="w-11 h-full text-base font-medium text-slate-700 hover:bg-slate-100 rounded-r-full"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stockQty <= 0}
                  onClick={() => addToCart(product, qty, isDealerView)}
                  className="flex-1 min-w-[170px] h-12 px-6 bg-[#0B2559] text-white text-sm font-semibold rounded-full hover:bg-[#0066E6] disabled:opacity-40 transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isDealerView ? `Add ${qty} Units` : 'Add to Cart'}</span>
                </button>

                <button
                  type="button"
                  disabled={product.stockQty <= 0}
                  onClick={() => onBuyNow(product, qty)}
                  className="h-12 px-5 bg-[#EFF6FF] border border-[#0066E6]/40 text-[#0B2559] text-sm font-semibold rounded-full hover:bg-[#0066E6] hover:text-white hover:border-[#0066E6] disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  Buy Now
                </button>

                {!isDealerView && (
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    className="w-12 h-12 border border-slate-300 rounded-full text-slate-600 hover:text-[#0066E6] hover:border-[#0066E6] transition-colors flex items-center justify-center shrink-0"
                  >
                    <Heart
                      className={`w-5 h-5 ${isWishlisted ? 'fill-[#0066E6] text-[#0066E6]' : ''}`}
                    />
                  </button>
                )}
              </div>

              {!isDealerView && onBookService && (
                <button
                  type="button"
                  onClick={onBookService}
                  className="sm:hidden w-full py-2.5 border border-slate-200 rounded-full text-xs font-semibold text-[#0066E6] flex items-center justify-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Book Installation or Maintenance Service</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Full Technical Specifications */}
        <section className="space-y-4 pt-8 border-t border-slate-200">
          <h2 className="text-lg sm:text-xl font-bold text-[#0B2559]">Technical Specifications</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-sm">
            {[
              ['Purification Technology', product.specifications.purificationStages],
              ['Storage Capacity', product.specifications.storageCapacity],
              ['Flow Rate', product.specifications.flowRate],
              ['Supported TDS Range', product.specifications.tdsRange],
              ['Power Rating', product.specifications.powerRating],
              ['Dimensions', product.specifications.dimensions],
            ].map(([label, val]) => (
              <div key={label} className="p-4 bg-[#F4F8FD] border border-slate-200/80 rounded-xl">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="font-semibold text-[#0B2559] mt-1">{val}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Customer Reviews */}
        <section className="space-y-5 pt-8 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-[#0B2559]">
              Customer Reviews ({product.reviewCount})
            </h2>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B2559]">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)} out of 5
            </span>
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="bg-[#F4F8FD] border border-sky-100 rounded-2xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-medium text-[#0B2559]">
                Share your experience with {product.name}
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setNewRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="p-1"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= newRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={
                  firebaseUser
                    ? 'Write a review on filtration clarity, taste, or build quality...'
                    : 'Sign in to write a verified customer review'
                }
                className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-full focus:outline-none focus:border-[#0066E6]"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="px-6 py-2.5 text-xs font-semibold text-white bg-[#0B2559] rounded-full hover:bg-[#0066E6] whitespace-nowrap shrink-0 transition-colors"
              >
                {submittingReview ? 'Posting...' : 'Post Review'}
              </button>
            </div>
          </form>

          {loadingReviews ? (
            <p className="text-xs text-slate-500">Loading verified reviews...</p>
          ) : reviews.length === 0 ? (
            <p className="text-sm text-slate-500">
              No written comments yet for this model. Overall verified rating: {product.rating.toFixed(1)}/5 ({product.reviewCount} ratings).
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-4 border border-slate-200 rounded-xl bg-white">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B2559] inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#0066E6]" />
                      {rev.userName}
                    </span>
                    <span className="font-mono font-semibold text-amber-600">{rev.rating}/5</span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Related Systems */}
        {related.length > 0 && (
          <section className="space-y-5 pt-8 border-t border-slate-200">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-bold text-[#0B2559]">Related Systems</h2>
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-semibold text-[#0066E6] hover:text-[#0B2559]"
              >
                View Full Catalog
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {related.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  isDealerView={isDealerView}
                  isWishlisted={wishlistIds.includes(item.id)}
                  onSelect={onSelectProduct}
                  onAddToCart={(p) => addToCart(p, isDealerView ? p.minBulkQty : 1, isDealerView)}
                  onToggleWishlist={!isDealerView ? toggleWishlist : undefined}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
