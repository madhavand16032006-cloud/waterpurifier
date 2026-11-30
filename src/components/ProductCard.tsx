import React, { useState } from 'react';
import { Droplets, Heart, ShoppingBag, Star } from 'lucide-react';
import type { Product } from '../types';
import { resolveProductPresentation } from '../utils/productVisuals';

interface ProductCardProps {
  product: Product;
  isDealerView?: boolean;
  isWishlisted?: boolean;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist?: (productId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isDealerView = false,
  isWishlisted = false,
  onSelect,
  onAddToCart,
  onToggleWishlist,
}) => {
  const [imgError, setImgError] = useState(false);
  const { imageUrl, imgStyle, backdropClass } = resolveProductPresentation(product);
  const activePrice = isDealerView ? product.wholesalePrice : product.retailPrice;
  const savingsPct = Math.round(
    ((product.retailPrice - product.wholesalePrice) / Math.max(1, product.retailPrice)) * 100
  );

  return (
    <article className="group bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col min-w-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-lg hover:shadow-sky-900/5">
      <div
        onClick={() => onSelect(product)}
        className={`relative aspect-4/3 bg-gradient-to-br ${backdropClass} overflow-hidden cursor-pointer border-b border-slate-100`}
      >
        {!imgError ? (
          <div className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]">
            <img
              src={imageUrl}
              alt={product.name}
              style={imgStyle}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#F4F8FD] text-slate-400 p-4 text-center">
            <Droplets className="w-8 h-8 mb-2 text-[#0066E6]" />
            <span className="text-xs font-medium text-slate-600">{product.name}</span>
          </div>
        )}

        {!isDealerView && onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200 flex items-center justify-center text-slate-500 hover:text-[#0066E6] hover:border-sky-300 transition-colors shadow-xs"
          >
            <Heart
              className={`w-4 h-4 ${isWishlisted ? 'fill-[#0066E6] text-[#0066E6]' : ''}`}
            />
          </button>
        )}
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
            <span className="truncate text-[#0066E6] font-medium">{product.categoryName || 'AquaPure'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono shrink-0">{product.sku}</span>
          </div>

          <h3
            onClick={() => onSelect(product)}
            className="text-base font-semibold text-[#0B2559] leading-snug line-clamp-2 cursor-pointer hover:text-[#0066E6] transition-colors"
          >
            {product.name}
          </h3>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 text-slate-800 font-medium tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
            <span>({product.reviewCount})</span>
            <span aria-hidden="true">·</span>
            <span>{product.warrantyMonths} mo warranty</span>
          </div>
        </div>

        <div className="pt-3.5 border-t border-slate-100 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-bold text-[#0B2559] font-mono tabular-nums">
              ₹{activePrice.toLocaleString('en-IN')}
            </p>
            {isDealerView ? (
              <p className="text-[11px] text-[#0066E6] font-medium tabular-nums leading-snug mt-0.5">
                MRP ₹{product.retailPrice.toLocaleString('en-IN')} · {savingsPct}% off · Min {product.minBulkQty}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                {product.stockQty > 0 ? `In stock (${product.stockQty})` : 'Out of stock'}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={product.stockQty <= 0}
            onClick={() => onAddToCart(product)}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-white bg-[#0B2559] rounded-full hover:bg-[#0066E6] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {isDealerView ? `Add ${product.minBulkQty}+` : 'Add'}
          </button>
        </div>
      </div>
    </article>
  );
};
