import type { CSSProperties } from 'react';
import { ASSET_IMAGES } from '../data/seedProducts';

export interface ProductVisualConfig {
  imageUrl: string;
  focusX?: number;
  focusY?: number;
  scale?: number;
  filter?: string;
  backdropClass?: string;
}

const LEGACY_SHARED_URLS = new Set<string>([
  '',
  ASSET_IMAGES.countertopRo,
  ASSET_IMAGES.commercialRo,
  ASSET_IMAGES.dispenser,
  ASSET_IMAGES.filterKit,
  ASSET_IMAGES.pumpParts,
]);

export const PRODUCT_VISUAL_BY_SKU: Record<string, ProductVisualConfig> = {
  // 1. RO Water Purifiers
  'AP-RO-101': {
    imageUrl: ASSET_IMAGES.heroKitchen,
    focusX: 0.62,
    focusY: 0.46,
    scale: 1.06,
    backdropClass: 'from-[#EFF6FF] to-[#DBEAFE]',
  },
  'AP-RO-102': {
    imageUrl: ASSET_IMAGES.copperAlkalineRo,
    focusX: 0.5,
    focusY: 0.5,
    scale: 1,
    backdropClass: 'from-[#FDF8F4] to-[#F3E8DF]',
  },
  'AP-RO-103': {
    imageUrl: ASSET_IMAGES.tankFaucet,
    focusX: 0.5,
    focusY: 0.5,
    scale: 1,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
  'AP-RO-104': {
    imageUrl: ASSET_IMAGES.countertopRo,
    focusX: 0.6,
    focusY: 0.48,
    scale: 1.15,
    backdropClass: 'from-[#F4F8FD] to-[#E0EEFF]',
  },
  'AP-RO-105': {
    imageUrl: ASSET_IMAGES.uvWallPurifier,
    focusX: 0.48,
    focusY: 0.5,
    scale: 1.05,
    filter: 'saturate(0.94) contrast(1.03)',
    backdropClass: 'from-[#EFF6FF] to-[#E0F2FE]',
  },
  'AP-RO-106': {
    imageUrl: ASSET_IMAGES.countertopRo,
    focusX: 0.54,
    focusY: 0.56,
    scale: 1.02,
    filter: 'brightness(1.03) saturate(1.06)',
    backdropClass: 'from-[#ECFEFF] to-[#E0F2FE]',
  },
  'AP-RO-107': {
    imageUrl: ASSET_IMAGES.copperAlkalineRo,
    focusX: 0.42,
    focusY: 0.44,
    scale: 1.26,
    backdropClass: 'from-[#FFF7ED] to-[#FFEDD5]',
  },
  'AP-RO-108': {
    imageUrl: ASSET_IMAGES.heroKitchen,
    focusX: 0.73,
    focusY: 0.36,
    scale: 1.42,
    backdropClass: 'from-[#F8FAFC] to-[#E2E8F0]',
  },

  // 2. UV & UF Purifiers
  'AP-UV-201': {
    imageUrl: ASSET_IMAGES.uvWallPurifier,
    focusX: 0.5,
    focusY: 0.5,
    scale: 1,
    backdropClass: 'from-[#EFF6FF] to-[#DBEAFE]',
  },
  'AP-UV-202': {
    imageUrl: ASSET_IMAGES.uvLampValve,
    focusX: 0.6,
    focusY: 0.5,
    scale: 1.25,
    backdropClass: 'from-[#F5F3FF] to-[#E0E7FF]',
  },
  'AP-UV-203': {
    imageUrl: ASSET_IMAGES.uvWallPurifier,
    focusX: 0.5,
    focusY: 0.6,
    scale: 1.24,
    filter: 'brightness(1.03) hue-rotate(-6deg)',
    backdropClass: 'from-[#F0F9FF] to-[#E0F2FE]',
  },
  'AP-UV-204': {
    imageUrl: ASSET_IMAGES.uvWallPurifier,
    focusX: 0.47,
    focusY: 0.42,
    scale: 1.1,
    filter: 'contrast(1.06)',
    backdropClass: 'from-[#EEF2FF] to-[#DBEAFE]',
  },
  'AP-UV-205': {
    imageUrl: ASSET_IMAGES.uvLampValve,
    focusX: 0.5,
    focusY: 0.5,
    scale: 1,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
  'AP-UV-206': {
    imageUrl: ASSET_IMAGES.copperAlkalineRo,
    focusX: 0.62,
    focusY: 0.54,
    scale: 1.2,
    backdropClass: 'from-[#FEF3C7]/40 to-[#FDE68A]/30',
  },

  // 3. Commercial RO Systems
  'AP-COM-301': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.5,
    focusY: 0.5,
    scale: 1,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
  'AP-COM-302': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.64,
    focusY: 0.52,
    scale: 1.28,
    backdropClass: 'from-[#EFF6FF] to-[#DBEAFE]',
  },
  'AP-COM-303': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.22,
    focusY: 0.54,
    scale: 1.45,
    backdropClass: 'from-[#F8FAFC] to-[#E2E8F0]',
  },
  'AP-COM-304': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.54,
    focusY: 0.42,
    scale: 1.24,
    backdropClass: 'from-[#F0F9FF] to-[#E0F2FE]',
  },
  'AP-COM-305': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.8,
    focusY: 0.52,
    scale: 1.42,
    backdropClass: 'from-[#EEF2FF] to-[#E2E8F0]',
  },
  'AP-COM-306': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.28,
    focusY: 0.46,
    scale: 1.32,
    backdropClass: 'from-[#ECFEFF] to-[#E0F2FE]',
  },
  'AP-COM-307': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.46,
    focusY: 0.52,
    scale: 1.34,
    backdropClass: 'from-[#F4F8FD] to-[#DBEAFE]',
  },

  // 4. Water Dispensers
  'AP-DIS-401': {
    imageUrl: ASSET_IMAGES.dispenser,
    focusX: 0.5,
    focusY: 0.5,
    scale: 1,
    backdropClass: 'from-[#F4F8FD] to-[#E2E8F0]',
  },
  'AP-DIS-402': {
    imageUrl: ASSET_IMAGES.dispenser,
    focusX: 0.52,
    focusY: 0.24,
    scale: 1.52,
    backdropClass: 'from-[#EFF6FF] to-[#DBEAFE]',
  },
  'AP-DIS-403': {
    imageUrl: ASSET_IMAGES.dispenser,
    focusX: 0.52,
    focusY: 0.4,
    scale: 1.72,
    backdropClass: 'from-[#F1F5F9] to-[#CBD5E1]/50',
  },
  'AP-DIS-404': {
    imageUrl: ASSET_IMAGES.heroKitchen,
    focusX: 0.74,
    focusY: 0.45,
    scale: 1.22,
    backdropClass: 'from-[#F8FAFC] to-[#E0F2FE]',
  },
  'AP-DIS-405': {
    imageUrl: ASSET_IMAGES.dispenser,
    focusX: 0.51,
    focusY: 0.19,
    scale: 1.65,
    backdropClass: 'from-[#ECFEFF] to-[#E0F2FE]',
  },
  'AP-DIS-406': {
    imageUrl: ASSET_IMAGES.dispenser,
    focusX: 0.5,
    focusY: 0.64,
    scale: 1.18,
    backdropClass: 'from-[#EEF2FF] to-[#E2E8F0]',
  },

  // 5. Membranes & Filters
  'AP-FLT-501': {
    imageUrl: ASSET_IMAGES.filterKit,
    focusX: 0.5,
    focusY: 0.5,
    scale: 1,
    backdropClass: 'from-[#F8FAFC] to-[#EFF6FF]',
  },
  'AP-FLT-502': {
    imageUrl: ASSET_IMAGES.roMembrane,
    focusX: 0.34,
    focusY: 0.5,
    scale: 1.48,
    backdropClass: 'from-[#EFF6FF] to-[#DBEAFE]',
  },
  'AP-FLT-503': {
    imageUrl: ASSET_IMAGES.filterKit,
    focusX: 0.66,
    focusY: 0.49,
    scale: 2.05,
    backdropClass: 'from-[#F0F9FF] to-[#DBEAFE]',
  },
  'AP-FLT-504': {
    imageUrl: ASSET_IMAGES.roMembrane,
    focusX: 0.3,
    focusY: 0.52,
    scale: 1.25,
    filter: 'contrast(1.06)',
    backdropClass: 'from-[#EEF2FF] to-[#DBEAFE]',
  },
  'AP-FLT-505': {
    imageUrl: ASSET_IMAGES.filterKit,
    focusX: 0.82,
    focusY: 0.52,
    scale: 2,
    backdropClass: 'from-[#ECFEFF] to-[#E0F2FE]',
  },
  'AP-FLT-506': {
    imageUrl: ASSET_IMAGES.filterKit,
    focusX: 0.35,
    focusY: 0.52,
    scale: 2.05,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
  'AP-FLT-507': {
    imageUrl: ASSET_IMAGES.filterKit,
    focusX: 0.18,
    focusY: 0.52,
    scale: 2.05,
    backdropClass: 'from-[#F8FAFC] to-[#E2E8F0]',
  },
  'AP-FLT-508': {
    imageUrl: ASSET_IMAGES.roMembrane,
    focusX: 0.34,
    focusY: 0.32,
    scale: 1.68,
    backdropClass: 'from-[#EFF6FF] to-[#E0F2FE]',
  },
  'AP-FLT-509': {
    imageUrl: ASSET_IMAGES.filterKit,
    focusX: 0.51,
    focusY: 0.52,
    scale: 2.05,
    backdropClass: 'from-[#F1F5F9] to-[#CBD5E1]/50',
  },
  'AP-FLT-510': {
    imageUrl: ASSET_IMAGES.roMembrane,
    focusX: 0.68,
    focusY: 0.5,
    scale: 1.48,
    backdropClass: 'from-[#F8FAFC] to-[#E2E8F0]',
  },

  // 6. Booster Pumps
  'AP-PMP-601': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.45,
    focusY: 0.4,
    scale: 1.45,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
  'AP-PMP-602': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.38,
    focusY: 0.42,
    scale: 1.62,
    backdropClass: 'from-[#EFF6FF] to-[#E2E8F0]',
  },
  'AP-PMP-603': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.5,
    focusY: 0.42,
    scale: 1.25,
    backdropClass: 'from-[#F8FAFC] to-[#DBEAFE]',
  },
  'AP-PMP-604': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.43,
    focusY: 0.66,
    scale: 2.35,
    backdropClass: 'from-[#EEF2FF] to-[#E2E8F0]',
  },
  'AP-PMP-605': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.64,
    focusY: 0.46,
    scale: 1.95,
    backdropClass: 'from-[#F1F5F9] to-[#CBD5E1]/60',
  },

  // 7. Valves & Fittings
  'AP-VLV-701': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.13,
    focusY: 0.63,
    scale: 2.35,
    backdropClass: 'from-[#FFFBEB] to-[#FEF3C7]/60',
  },
  'AP-VLV-702': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.41,
    focusY: 0.76,
    scale: 2.45,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
  'AP-VLV-703': {
    imageUrl: ASSET_IMAGES.uvLampValve,
    focusX: 0.12,
    focusY: 0.48,
    scale: 2.25,
    backdropClass: 'from-[#FEF3C7]/40 to-[#F1F5F9]',
  },
  'AP-VLV-704': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.15,
    focusY: 0.56,
    scale: 2.6,
    backdropClass: 'from-[#EFF6FF] to-[#E2E8F0]',
  },
  'AP-VLV-705': {
    imageUrl: ASSET_IMAGES.pumpParts,
    focusX: 0.86,
    focusY: 0.74,
    scale: 2,
    backdropClass: 'from-[#F8FAFC] to-[#E0F2FE]',
  },

  // 8. Testing & Accessories
  'AP-ACC-801': {
    imageUrl: ASSET_IMAGES.tdsMeter,
    focusX: 0.46,
    focusY: 0.55,
    scale: 1.06,
    backdropClass: 'from-[#E0F2FE] to-[#BAE6FD]/50',
  },
  'AP-ACC-802': {
    imageUrl: ASSET_IMAGES.tankFaucet,
    focusX: 0.28,
    focusY: 0.5,
    scale: 1.48,
    backdropClass: 'from-[#F8FAFC] to-[#E2E8F0]',
  },
  'AP-ACC-803': {
    imageUrl: ASSET_IMAGES.commercialRo,
    focusX: 0.51,
    focusY: 0.25,
    scale: 2.9,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
  'AP-ACC-804': {
    imageUrl: ASSET_IMAGES.uvLampValve,
    focusX: 0.63,
    focusY: 0.5,
    scale: 1.42,
    backdropClass: 'from-[#EEF2FF] to-[#E0E7FF]',
  },
  'AP-ACC-805': {
    imageUrl: ASSET_IMAGES.tankFaucet,
    focusX: 0.76,
    focusY: 0.48,
    scale: 1.48,
    backdropClass: 'from-[#F1F5F9] to-[#E2E8F0]',
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function inferVisualByProductName(name: string, categoryId?: string): ProductVisualConfig {
  const n = name.toLowerCase();

  if (n.includes('tds') || n.includes('ec ') || n.includes('meter')) {
    return { imageUrl: ASSET_IMAGES.tdsMeter, focusX: 0.46, focusY: 0.55, scale: 1.06 };
  }
  if (n.includes('faucet') || n.includes('tap')) {
    return { imageUrl: ASSET_IMAGES.tankFaucet, focusX: 0.76, focusY: 0.48, scale: 1.48 };
  }
  if (n.includes('tank') && (n.includes('pressure') || n.includes('hydro') || n.includes('bladder') || n.includes('12l'))) {
    if (n.includes('under-counter') || n.includes('under-sink')) {
      return { imageUrl: ASSET_IMAGES.tankFaucet, focusX: 0.5, focusY: 0.5, scale: 1 };
    }
    return { imageUrl: ASSET_IMAGES.tankFaucet, focusX: 0.28, focusY: 0.5, scale: 1.48 };
  }
  if (n.includes('pressure gauge')) {
    return { imageUrl: ASSET_IMAGES.commercialRo, focusX: 0.51, focusY: 0.25, scale: 2.9 };
  }
  if (n.includes('uv-c lamp') || n.includes('quartz sleeve') || n.includes('uv sterilizer')) {
    return { imageUrl: ASSET_IMAGES.uvLampValve, focusX: 0.6, focusY: 0.5, scale: 1.3 };
  }
  if (n.includes('solenoid valve')) {
    return { imageUrl: ASSET_IMAGES.pumpParts, focusX: 0.13, focusY: 0.63, scale: 2.35 };
  }
  if (n.includes('flow restrictor') || n.includes('check valve')) {
    return { imageUrl: ASSET_IMAGES.uvLampValve, focusX: 0.12, focusY: 0.48, scale: 2.25 };
  }
  if (n.includes('smps') || n.includes('power supply')) {
    return { imageUrl: ASSET_IMAGES.pumpParts, focusX: 0.41, focusY: 0.76, scale: 2.45 };
  }
  if (n.includes('tubing') || n.includes('elbow') || n.includes('fittings')) {
    return { imageUrl: ASSET_IMAGES.pumpParts, focusX: 0.86, focusY: 0.74, scale: 2 };
  }
  if (n.includes('pressure switch')) {
    return { imageUrl: ASSET_IMAGES.pumpParts, focusX: 0.15, focusY: 0.56, scale: 2.6 };
  }
  if (n.includes('pump head') || n.includes('rebuild')) {
    return { imageUrl: ASSET_IMAGES.pumpParts, focusX: 0.64, focusY: 0.46, scale: 1.95 };
  }
  if (n.includes('pump')) {
    return { imageUrl: ASSET_IMAGES.pumpParts, focusX: 0.46, focusY: 0.4, scale: 1.4 };
  }
  if (n.includes('alkaline') && n.includes('cartridge')) {
    return { imageUrl: ASSET_IMAGES.filterKit, focusX: 0.82, focusY: 0.52, scale: 2 };
  }
  if (n.includes('carbon block') || n.includes('cto')) {
    return { imageUrl: ASSET_IMAGES.filterKit, focusX: 0.35, focusY: 0.52, scale: 2.05 };
  }
  if (n.includes('granular activated carbon') || n.includes('gac')) {
    return { imageUrl: ASSET_IMAGES.filterKit, focusX: 0.51, focusY: 0.52, scale: 2.05 };
  }
  if (n.includes('spun sediment') || n.includes('pp spun')) {
    return { imageUrl: ASSET_IMAGES.filterKit, focusX: 0.18, focusY: 0.52, scale: 2.05 };
  }
  if (n.includes('jumbo sediment')) {
    return { imageUrl: ASSET_IMAGES.roMembrane, focusX: 0.68, focusY: 0.5, scale: 1.48 };
  }
  if (n.includes('membrane')) {
    return { imageUrl: ASSET_IMAGES.roMembrane, focusX: 0.34, focusY: 0.5, scale: 1.45 };
  }
  if (n.includes('filter kit')) {
    return { imageUrl: ASSET_IMAGES.filterKit, focusX: 0.5, focusY: 0.5, scale: 1 };
  }
  if (n.includes('dispenser') || n.includes('cooler')) {
    return { imageUrl: ASSET_IMAGES.dispenser, focusX: 0.5, focusY: 0.5, scale: 1 };
  }
  if (n.includes('copper') || n.includes('thermo')) {
    return { imageUrl: ASSET_IMAGES.copperAlkalineRo, focusX: 0.5, focusY: 0.5, scale: 1 };
  }
  if (n.includes('uv') || n.includes('uf')) {
    return { imageUrl: ASSET_IMAGES.uvWallPurifier, focusX: 0.5, focusY: 0.5, scale: 1 };
  }
  if (n.includes('lph') || n.includes('skid') || n.includes('plant') || categoryId === 'cat_commercial_ro') {
    return { imageUrl: ASSET_IMAGES.commercialRo, focusX: 0.5, focusY: 0.5, scale: 1 };
  }

  return { imageUrl: ASSET_IMAGES.countertopRo, focusX: 0.5, focusY: 0.5, scale: 1 };
}

export function resolveProductImageUrl(product: {
  sku?: string;
  name: string;
  imageUrl?: string;
  categoryId?: string;
}): string {
  // Preserve explicit admin-uploaded Cloudinary/custom remote image URLs
  if (product.imageUrl && /^https?:\/\//i.test(product.imageUrl)) {
    return product.imageUrl;
  }

  const skuConfig = product.sku ? PRODUCT_VISUAL_BY_SKU[product.sku] : undefined;
  if (skuConfig) {
    // If admin explicitly switched the SKU to another built-in studio asset, respect it
    if (
      product.imageUrl &&
      !LEGACY_SHARED_URLS.has(product.imageUrl) &&
      product.imageUrl !== skuConfig.imageUrl
    ) {
      return product.imageUrl;
    }
    return skuConfig.imageUrl;
  }

  if (product.imageUrl && !LEGACY_SHARED_URLS.has(product.imageUrl)) {
    return product.imageUrl;
  }

  return inferVisualByProductName(product.name, product.categoryId).imageUrl;
}

export function resolveProductPresentation(product: {
  sku?: string;
  name: string;
  imageUrl?: string;
  categoryId?: string;
}): {
  imageUrl: string;
  imgStyle: CSSProperties;
  backdropClass: string;
} {
  const imageUrl = resolveProductImageUrl(product);
  const config =
    (product.sku && PRODUCT_VISUAL_BY_SKU[product.sku]) ||
    inferVisualByProductName(product.name, product.categoryId);

  const customAssetSelected = product.imageUrl && product.imageUrl !== config.imageUrl && !LEGACY_SHARED_URLS.has(product.imageUrl);
  const scale = customAssetSelected ? 1 : config.scale ?? 1;
  const fx = customAssetSelected ? 0.5 : config.focusX ?? 0.5;
  const fy = customAssetSelected ? 0.5 : config.focusY ?? 0.5;

  const maxOffset = (scale - 1) / 2;
  const txPct = scale > 1 ? clamp(-scale * (fx - 0.5), -maxOffset, maxOffset) * 100 : 0;
  const tyPct = scale > 1 ? clamp(-scale * (fy - 0.5), -maxOffset, maxOffset) * 100 : 0;

  const transform =
    scale > 1
      ? `translate(${txPct.toFixed(2)}%, ${tyPct.toFixed(2)}%) scale(${scale.toFixed(3)})`
      : undefined;

  return {
    imageUrl,
    imgStyle: {
      transform,
      transformOrigin: 'center center',
      filter: customAssetSelected ? undefined : config.filter,
    },
    backdropClass: config.backdropClass || 'from-[#F4F8FD] to-[#E8F1FC]',
  };
}

export interface ProductGalleryPhoto {
  id: string;
  label: string;
  imageUrl: string;
  imgStyle: CSSProperties;
  backdropClass: string;
}

function getSecondaryGalleryConfig(
  primaryUrl: string,
  primaryConfig: ProductVisualConfig,
  product: { name: string; categoryId?: string }
): ProductGalleryPhoto {
  const n = product.name.toLowerCase();
  const isZoomedPrimary = (primaryConfig.scale ?? 1) > 1.25;

  // For tightly cropped parts/cartridges, show the full multi-part assembly as Image 2
  if (isZoomedPrimary) {
    return {
      id: 'photo-2',
      label: 'Kit & Assembly',
      imageUrl: primaryUrl,
      imgStyle: {
        transform: undefined,
        transformOrigin: 'center center',
      },
      backdropClass: 'from-[#EFF6FF] to-[#E0EEFF]',
    };
  }

  let secondaryUrl: string = ASSET_IMAGES.heroKitchen;
  let label = 'Installation View';
  let backdropClass = 'from-[#EFF6FF] to-[#DBEAFE]';
  let scale = 1;
  let focusX = 0.5;
  let focusY = 0.5;

  if (primaryUrl === ASSET_IMAGES.heroKitchen) {
    secondaryUrl = ASSET_IMAGES.countertopRo;
    label = 'Studio Front';
  } else if (primaryUrl === ASSET_IMAGES.countertopRo) {
    secondaryUrl = n.includes('under-sink') || n.includes('under-counter')
      ? ASSET_IMAGES.tankFaucet
      : ASSET_IMAGES.heroKitchen;
    label = n.includes('under-sink') || n.includes('under-counter') ? 'Tank & Faucet' : 'Kitchen View';
  } else if (primaryUrl === ASSET_IMAGES.copperAlkalineRo) {
    secondaryUrl = ASSET_IMAGES.heroKitchen;
    label = 'Countertop Setup';
  } else if (primaryUrl === ASSET_IMAGES.uvWallPurifier) {
    secondaryUrl = ASSET_IMAGES.uvLampValve;
    label = 'UV-C & Valves';
    backdropClass = 'from-[#F5F3FF] to-[#E0E7FF]';
  } else if (primaryUrl === ASSET_IMAGES.commercialRo) {
    secondaryUrl = ASSET_IMAGES.pumpParts;
    label = 'Pump & Controls';
    backdropClass = 'from-[#F1F5F9] to-[#E2E8F0]';
  } else if (primaryUrl === ASSET_IMAGES.dispenser) {
    secondaryUrl = ASSET_IMAGES.heroKitchen;
    label = 'Interior Placement';
  } else if (primaryUrl === ASSET_IMAGES.roMembrane) {
    secondaryUrl = ASSET_IMAGES.filterKit;
    label = 'Filter Pair Kit';
    backdropClass = 'from-[#ECFEFF] to-[#E0F2FE]';
  } else if (primaryUrl === ASSET_IMAGES.filterKit) {
    secondaryUrl = ASSET_IMAGES.roMembrane;
    label = 'Membrane Core';
  } else if (primaryUrl === ASSET_IMAGES.pumpParts) {
    secondaryUrl = ASSET_IMAGES.uvLampValve;
    label = 'Valve & UV Pair';
  } else if (primaryUrl === ASSET_IMAGES.uvLampValve) {
    secondaryUrl = ASSET_IMAGES.pumpParts;
    label = 'Power & Pump';
  } else if (primaryUrl === ASSET_IMAGES.tankFaucet) {
    secondaryUrl = ASSET_IMAGES.commercialRo;
    label = 'RO Connection';
  } else if (primaryUrl === ASSET_IMAGES.tdsMeter) {
    secondaryUrl = ASSET_IMAGES.heroKitchen;
    label = 'Water Testing';
  } else {
    // Custom remote image: provide zoomed detail crop as second view
    secondaryUrl = primaryUrl;
    label = 'Detail Close-up';
    scale = 1.38;
    focusX = 0.54;
    focusY = 0.42;
  }

  const maxOffset = (scale - 1) / 2;
  const txPct = scale > 1 ? clamp(-scale * (focusX - 0.5), -maxOffset, maxOffset) * 100 : 0;
  const tyPct = scale > 1 ? clamp(-scale * (focusY - 0.5), -maxOffset, maxOffset) * 100 : 0;

  return {
    id: 'photo-2',
    label,
    imageUrl: secondaryUrl,
    imgStyle: {
      transform: scale > 1 ? `translate(${txPct.toFixed(2)}%, ${tyPct.toFixed(2)}%) scale(${scale.toFixed(3)})` : undefined,
      transformOrigin: 'center center',
    },
    backdropClass,
  };
}

export function resolveProductMediaGallery(product: {
  sku?: string;
  name: string;
  imageUrl?: string;
  categoryId?: string;
}): {
  photos: [ProductGalleryPhoto, ProductGalleryPhoto];
} {
  const primary = resolveProductPresentation(product);
  const config =
    (product.sku && PRODUCT_VISUAL_BY_SKU[product.sku]) ||
    inferVisualByProductName(product.name, product.categoryId);

  const photo1: ProductGalleryPhoto = {
    id: 'photo-1',
    label: 'Studio View',
    imageUrl: primary.imageUrl,
    imgStyle: primary.imgStyle,
    backdropClass: primary.backdropClass,
  };

  const photo2 = getSecondaryGalleryConfig(primary.imageUrl, config, product);

  return {
    photos: [photo1, photo2],
  };
}
