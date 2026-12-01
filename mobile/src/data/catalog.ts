import type { ImageSourcePropType } from 'react-native';

export type ImageKey =
  | 'heroKitchen'
  | 'countertopRo'
  | 'copperAlkalineRo'
  | 'uvWallPurifier'
  | 'commercialRo'
  | 'dispenser'
  | 'filterKit'
  | 'roMembrane'
  | 'pumpParts'
  | 'uvLampValve'
  | 'tankFaucet'
  | 'tdsMeter';

export const BUNDLED_IMAGES: Record<ImageKey, ImageSourcePropType> = {
  heroKitchen: require('../../assets/images/hero_aquapure_kitchen_1796028576351.jpg'),
  countertopRo: require('../../assets/images/product_ro_countertop_1796028575351.jpg'),
  copperAlkalineRo: require('../../assets/images/product_copper_alkaline_ro_1796032191407.jpg'),
  uvWallPurifier: require('../../assets/images/product_uv_wall_purifier_1796032191112.jpg'),
  commercialRo: require('../../assets/images/product_undersink_commercial_1796028575789.jpg'),
  dispenser: require('../../assets/images/product_water_dispenser_1796028576928.jpg'),
  filterKit: require('../../assets/images/product_filter_cartridge_kit_1796028577859.jpg'),
  roMembrane: require('../../assets/images/product_ro_membrane_cartridge_1796032190514.jpg'),
  pumpParts: require('../../assets/images/product_booster_pump_parts_1796028577194.jpg'),
  uvLampValve: require('../../assets/images/product_uv_lamp_valve_kit_1796032191569.jpg'),
  tankFaucet: require('../../assets/images/product_stainless_ro_tank_1796032191632.jpg'),
  tdsMeter: require('../../assets/images/product_digital_tds_tester_1796032190287.jpg'),
};

export interface MobileCategory {
  id: string;
  name: string;
  slug: string;
}

export interface MobileProduct {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  imageUrl?: string;
  imageKey: ImageKey;
  secondaryImageKey?: ImageKey;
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
  description: string;
  specifications: Record<string, string>;
}

export const MOBILE_CATEGORIES: MobileCategory[] = [
  { id: 'all', name: 'All Items', slug: 'all' },
  { id: 'cat_ro_purifiers', name: 'RO Purifiers', slug: 'ro-water-purifiers' },
  { id: 'cat_uv_uf_purifiers', name: 'UV & UF', slug: 'uv-uf-purifiers' },
  { id: 'cat_commercial_ro', name: 'Commercial RO', slug: 'commercial-ro-systems' },
  { id: 'cat_water_dispensers', name: 'Dispensers', slug: 'water-dispensers' },
  { id: 'cat_membranes_filters', name: 'Filters & Membranes', slug: 'membranes-filters' },
  { id: 'cat_booster_pumps', name: 'Booster Pumps', slug: 'booster-pumps' },
  { id: 'cat_valves_fittings', name: 'Valves & Fittings', slug: 'valves-fittings' },
  { id: 'cat_testing_accessories', name: 'Testing & Spares', slug: 'testing-accessories' },
];

export interface MobileCoupon {
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  applicableRole: 'all' | 'customer' | 'dealer';
}

export const MOBILE_COUPONS: MobileCoupon[] = [
  { code: 'AQUA10', discountType: 'percentage', discountValue: 10, minOrderAmount: 2000, maxDiscount: 2500, applicableRole: 'customer' },
  { code: 'PURE500', discountType: 'flat', discountValue: 500, minOrderAmount: 5000, maxDiscount: 500, applicableRole: 'all' },
  { code: 'DEALERBULK15', discountType: 'percentage', discountValue: 15, minOrderAmount: 50000, maxDiscount: 15000, applicableRole: 'dealer' },
];

type CompactRow = [
  id: string,
  sku: string,
  name: string,
  categoryId: string,
  categoryName: string,
  imageKey: ImageKey,
  secondaryKey: ImageKey,
  retailPrice: number,
  wholesalePrice: number,
  minBulkQty: number,
  stockQty: number,
  warrantyMonths: number,
  rating: number,
  reviewCount: number,
  isFeatured: boolean,
  isBestSeller: boolean,
  description: string,
  stages: string,
  capacity: string,
  flowRate: string,
  tdsRange: string,
  power: string
];

const ROWS: CompactRow[] = [
  ['prod_ap_ro_101', 'AP-RO-101', 'AquaPure Horizon Pro 8-Stage RO+UV+Alkaline', 'cat_ro_purifiers', 'RO Water Purifiers', 'heroKitchen', 'countertopRo', 18490, 12900, 5, 42, 24, 4.8, 164, true, true, 'Flagship residential purifier combining high-rejection RO filtration, UV-C LED chamber, and pH-balanced mineral cartridge.', '8 Stages (RO+UV+UF+Copper+Alkaline)', '10L SS Tank', '18 LPH', 'Up to 2500 ppm', '45W / 24V DC'],
  ['prod_ap_ro_102', 'AP-RO-102', 'AquaPure Crest Copper RO+UV Purifier', 'cat_ro_purifiers', 'RO Water Purifiers', 'copperAlkalineRo', 'heroKitchen', 16200, 11350, 5, 36, 24, 4.7, 118, true, true, 'Countertop and wall-mountable RO purifier infused with food-grade active copper bio-granules and smart filter alerts.', '7 Stages (RO+UV+Copper+TDS Control)', '9L Food-Grade ABS', '15 LPH', 'Up to 2000 ppm', '40W / 24V DC'],
  ['prod_ap_ro_103', 'AP-RO-103', 'AquaPure Slimline Under-Counter RO 12L', 'cat_ro_purifiers', 'RO Water Purifiers', 'tankFaucet', 'commercialRo', 19900, 13900, 4, 24, 24, 4.9, 73, true, false, 'Compact under-sink RO system paired with a brushed stainless gooseneck faucet and hydrostatic tank.', '6 Stages (PP+CTO+TFC RO+Carbon)', '12L Pressurized Tank', '20 LPH', 'Up to 2200 ppm', '48W / 24V DC'],
  ['prod_ap_ro_104', 'AP-RO-104', 'AquaPure MineralGuard Tankless 600 GPD RO', 'cat_ro_purifiers', 'RO Water Purifiers', 'countertopRo', 'roMembrane', 28500, 19950, 3, 18, 36, 4.9, 51, true, false, 'Zero-stagnation direct-flow tankless RO purifier delivering 1.6 L/min on demand with 2:1 recovery.', '5 Stages + 600 GPD Membrane', 'Tankless Direct Flow', '95 LPH', 'Up to 1800 ppm', '75W / 24V DC'],
  ['prod_ap_ro_105', 'AP-RO-105', 'AquaPure Essential RO+TDS Smart 8L', 'cat_ro_purifiers', 'RO Water Purifiers', 'uvWallPurifier', 'filterKit', 11900, 8200, 8, 65, 12, 4.5, 210, false, true, 'Dependable everyday RO purifier engineered for borewell and tanker water up to 2000 ppm TDS.', '6 Stages (RO+UF+Mineral)', '8 Liters', '15 LPH', 'Up to 2000 ppm', '36W / 24V DC'],
  ['prod_ap_ro_106', 'AP-RO-106', 'AquaPure EcoSave High-Recovery RO 10L', 'cat_ro_purifiers', 'RO Water Purifiers', 'countertopRo', 'heroKitchen', 15400, 10800, 5, 31, 24, 4.6, 89, false, false, 'Water-saving RO purifier featuring dual reject-recirculation architecture for 55% pure water recovery.', '7 Stages High-Recovery RO+UV', '10 Liters', '16 LPH', 'Up to 2000 ppm', '42W / 24V DC'],
  ['prod_ap_ro_107', 'AP-RO-107', 'AquaPure ThermoPure Hot & Ambient RO', 'cat_ro_purifiers', 'RO Water Purifiers', 'copperAlkalineRo', 'dispenser', 24900, 17400, 4, 19, 24, 4.8, 62, true, false, 'Countertop purifier with instant 3-second ceramic heating presets (45C, 80C, 95C) and child safety lock.', '6 Stages RO+UV+Heating', '6 Liters Internal', '15 LPH', 'Up to 1500 ppm', '2100W / 36W'],
  ['prod_ap_ro_108', 'AP-RO-108', 'AquaPure Stainless Inox Wall RO 12L', 'cat_ro_purifiers', 'RO Water Purifiers', 'heroKitchen', 'tankFaucet', 21500, 15100, 4, 27, 36, 4.7, 44, false, false, 'Surgical-grade 304 stainless steel storage tank RO+UV system for plastic-free water contact.', '7 Stages RO+UV+Alkaline', '12L SS 304 Tank', '18 LPH', 'Up to 2500 ppm', '45W / 24V DC'],

  ['prod_ap_uv_201', 'AP-UV-201', 'AquaPure Luminex UV-C LED + UF Purifier', 'cat_uv_uf_purifiers', 'UV & UF Purifiers', 'uvWallPurifier', 'uvLampValve', 9490, 6600, 6, 54, 18, 4.7, 132, true, true, 'Mercury-free UV-C LED and 0.01-micron UF purifier for municipal water with zero reject water.', '5 Stages (UF+UV-C LED)', '7 Liters', '24 LPH', 'Up to 300 ppm', '18W / 12V DC'],
  ['prod_ap_uv_202', 'AP-UV-202', 'AquaPure Streamline Online UV Purifier', 'cat_uv_uf_purifiers', 'UV & UF Purifiers', 'uvLampValve', 'uvWallPurifier', 7200, 4950, 8, 48, 12, 4.5, 95, false, false, 'Continuous-flow 11W quartz UV chamber purifier with stainless steel sterilization barrel.', '4 Stages (UF+11W UV)', 'Online Direct Flow', '60 LPH', 'Up to 300 ppm', '16W / 230V AC'],
  ['prod_ap_uv_203', 'AP-UV-203', 'AquaPure Zero-Power Gravity UF 18L', 'cat_uv_uf_purifiers', 'UV & UF Purifiers', 'uvWallPurifier', 'filterKit', 3890, 2650, 10, 85, 12, 4.4, 176, false, true, 'Electricity-free hollow-fiber ultrafiltration tabletop purifier removing 99.99% bacteria and cysts.', '4 Stages Gravity UF', '18L Dual Chamber', '12 LPH Gravity', 'Up to 300 ppm', 'Non-Electric'],
  ['prod_ap_uv_204', 'AP-UV-204', 'AquaPure NanoUV Compact Kitchen Wall Unit', 'cat_uv_uf_purifiers', 'UV & UF Purifiers', 'uvWallPurifier', 'uvLampValve', 8600, 5900, 6, 39, 12, 4.6, 64, false, false, 'Space-saving wall purifier with dual-wavelength UV sterilization and auto-shutoff flow sensor.', '5 Stages (UF+UV+Mineral)', '6 Liters', '20 LPH', 'Up to 300 ppm', '20W / 24V DC'],
  ['prod_ap_uv_205', 'AP-UV-205', 'AquaPure Whole-House Dual UV Sterilizer 25 GPM', 'cat_uv_uf_purifiers', 'UV & UF Purifiers', 'uvLampValve', 'commercialRo', 22400, 15800, 2, 14, 24, 4.8, 29, false, false, 'Point-of-entry 316L stainless steel UV disinfection reactor with electronic ballast timer.', '3 Stages + 55W UV', 'Whole-House Continuous', '1500 LPH', 'All TDS', '60W / 230V AC'],
  ['prod_ap_uv_206', 'AP-UV-206', 'AquaPure CopperUV Countertop Edition', 'cat_uv_uf_purifiers', 'UV & UF Purifiers', 'copperAlkalineRo', 'uvWallPurifier', 10800, 7450, 6, 33, 18, 4.7, 58, false, false, 'UV+UF purifier combined with calibrated copper charging chamber and digital filter indicator.', '6 Stages (UF+UV+Copper)', '8 Liters', '22 LPH', 'Up to 300 ppm', '22W / 24V DC'],

  ['prod_ap_com_301', 'AP-COM-301', 'AquaPure Industrial Skid RO Plant 50 LPH', 'cat_commercial_ro', 'Commercial RO Systems', 'commercialRo', 'roMembrane', 34500, 24200, 2, 18, 18, 4.9, 47, true, true, 'Heavy-duty 50 LPH stainless steel commercial RO system with dual 300 GPD pumps and auto-flush.', '5 Stages Commercial RO', 'Continuous', '50 LPH', 'Up to 3000 ppm', '120W / 230V'],
  ['prod_ap_com_302', 'AP-COM-302', 'AquaPure Enterprise RO Skid 100 LPH', 'cat_commercial_ro', 'Commercial RO Systems', 'commercialRo', 'pumpParts', 52000, 36800, 2, 12, 24, 4.9, 38, true, false, '100 LPH commercial RO plant engineered for corporate campuses, restaurants, and schools.', '6 Stages + 4021 Array', 'Continuous Output', '100 LPH', 'Up to 3500 ppm', '370W / 230V'],
  ['prod_ap_com_303', 'AP-COM-303', 'AquaPure Commercial Compact 25 LPH Under-Sink', 'cat_commercial_ro', 'Commercial RO Systems', 'commercialRo', 'tankFaucet', 21800, 15200, 3, 26, 12, 4.7, 81, false, true, 'Cafe and boutique-office 25 LPH commercial RO purifier for espresso machines and pantry faucets.', '5 Stages + Twin 100 GPD', '40L Tank Ready', '25 LPH', 'Up to 2500 ppm', '72W / 24V DC'],
  ['prod_ap_com_304', 'AP-COM-304', 'AquaPure Stainless RO Plant 250 LPH', 'cat_commercial_ro', 'Commercial RO Systems', 'commercialRo', 'roMembrane', 89000, 64500, 1, 7, 24, 4.9, 19, false, false, '250 LPH industrial RO unit with vertical multistage pump, low-pressure trip, and auto TDS cut-off.', 'Multi-Media + 4040 RO', 'Continuous Output', '250 LPH', 'Up to 4500 ppm', '1.1 kW Single Ph'],
  ['prod_ap_com_305', 'AP-COM-305', 'AquaPure High-Capacity RO Skid 500 LPH', 'cat_commercial_ro', 'Commercial RO Systems', 'commercialRo', 'pumpParts', 148000, 108000, 1, 4, 24, 5.0, 11, false, false, 'Institutional 500 LPH twin-4040 RO plant with PLC controller, CIP flushing loop, and SS-304 skid.', 'Twin 4040 RO + UV', 'Industrial Continuous', '500 LPH', 'Up to 5000 ppm', '1.5 kW'],
  ['prod_ap_com_306', 'AP-COM-306', 'AquaPure ClinicLab Type-II RO+DI System 30 LPH', 'cat_commercial_ro', 'Commercial RO Systems', 'commercialRo', 'tdsMeter', 44500, 31900, 2, 9, 24, 4.8, 22, false, false, 'Diagnostic lab and dental clinic water purifier combining dual-pass RO with mixed-bed DI resin.', '6 Stages Dual RO + DI', 'Lab Loop Ready', '30 LPH', 'Output < 1 ppm', '95W / 230V'],
  ['prod_ap_com_307', 'AP-COM-307', 'AquaPure HoReCa ScaleStop RO 75 LPH', 'cat_commercial_ro', 'Commercial RO Systems', 'commercialRo', 'filterKit', 41200, 29400, 2, 15, 18, 4.7, 31, false, false, 'Commercial kitchen RO plant with mineral-blending bypass valve calibrated for specialty coffee brewers.', '5 Stages + Mineral Blend', 'Continuous Output', '75 LPH', 'Up to 3000 ppm', '180W / 230V'],

  ['prod_ap_dis_401', 'AP-DIS-401', 'AquaPure FrostTower Bottom-Load Hot & Cold UV Dispenser', 'cat_water_dispensers', 'Water Dispensers', 'dispenser', 'uvLampValve', 17900, 12600, 4, 29, 24, 4.8, 92, true, true, 'Concealed bottom-loading water dispenser with SS-304 reservoirs and self-cleaning UV sanitization.', 'Internal UV Sanitization', '3.2L Cold / 1.5L Hot', '5 L/hr Cooling', '20L Jars / RO Line', '520W / 95W'],
  ['prod_ap_dis_402', 'AP-DIS-402', 'AquaPure OfficePure Built-in RO+Hot+Cold Dispenser', 'cat_water_dispensers', 'Water Dispensers', 'dispenser', 'commercialRo', 32900, 23400, 2, 17, 24, 4.9, 54, true, false, 'Bottleless point-of-use floor standing dispenser integrating a 5-stage 100 GPD RO module.', '5 Stages Built-in RO+UV', '12L/4L Cold/2L Hot', '20 LPH RO', 'Up to 2000 ppm', '580W Max'],
  ['prod_ap_dis_403', 'AP-DIS-403', 'AquaPure Stainless Public Hydration Cooler 40/80L', 'cat_water_dispensers', 'Water Dispensers', 'dispenser', 'tankFaucet', 39500, 28600, 2, 11, 24, 4.7, 34, false, false, 'Heavy-duty SS-304 dual-faucet chilled drinking water cooler for schools, campuses, and factories.', 'Dual Faucet + UV', '80 Liters Storage', '40 LPH Cooling', 'Pre-Treated Feed', '480W Compressor'],
  ['prod_ap_dis_404', 'AP-DIS-404', 'AquaPure DeskMate Tabletop Hot & Cold Dispenser', 'cat_water_dispensers', 'Water Dispensers', 'heroKitchen', 'dispenser', 10900, 7750, 6, 40, 12, 4.5, 68, false, false, 'Compact countertop hot, cold, and ambient water dispenser with eco sleep mode and drip grid.', 'SS Reservoir', '2.0L Cold / 1.0L Hot', '3 L/hr Cooling', '20L Top-Load', '450W / 85W'],
  ['prod_ap_dis_405', 'AP-DIS-405', 'AquaPure TouchFree Sensor Pantry Dispenser', 'cat_water_dispensers', 'Water Dispensers', 'dispenser', 'uvWallPurifier', 27400, 19600, 3, 16, 24, 4.8, 27, false, false, 'Contactless IR-sensor floor standing water dispenser engineered for hospitals and co-working hubs.', 'Inline UF + UV-C LED', '8L Cold / 2L Hot', '30 LPH', 'Up to 500 ppm', '550W Max'],
  ['prod_ap_dis_406', 'AP-DIS-406', 'AquaPure TopLoad Classic 3-Tap Dispenser', 'cat_water_dispensers', 'Water Dispensers', 'dispenser', 'heroKitchen', 12400, 8700, 5, 44, 12, 4.6, 112, false, true, 'Reliable top-loading 3-tap floor water dispenser with integrated lower storage cabinet.', '3-Tap Cold/Normal/Hot', '3.0L Cold / 1.2L Hot', '4 L/hr Cooling', '20L Jar Compatible', '500W / 90W'],

  ['prod_ap_flt_501', 'AP-FLT-501', 'AquaPure Complete 5-Stage Annual RO Filter Kit', 'cat_membranes_filters', 'Membranes & Filters', 'filterKit', 'roMembrane', 2490, 1550, 10, 140, 6, 4.8, 312, true, true, 'Complete annual service kit: spun sediment, GAC, CTO carbon block, 80 GPD membrane, and alkaline cartridge.', '5 Cartridges + Elbows', '6000 Liters', 'Up to 18 LPH', 'Up to 2500 ppm', 'Passive'],
  ['prod_ap_flt_502', 'AP-FLT-502', 'AquaPure Hi-Reject 80 GPD TFC RO Membrane', 'cat_membranes_filters', 'Membranes & Filters', 'roMembrane', 'filterKit', 1290, 780, 20, 220, 6, 4.9, 245, false, true, 'High-salt-rejection 97% thin-film composite 1812-80 GPD RO membrane vacuum-sealed for purifiers.', '0.0001um Polyamide TFC', '8000 Liters', '80 GPD (12.6 LPH)', 'Up to 2500 ppm', '60-80 PSI Feed'],
  ['prod_ap_flt_503', 'AP-FLT-503', 'AquaPure 100 GPD High-Flow RO Membrane', 'cat_membranes_filters', 'Membranes & Filters', 'filterKit', 'roMembrane', 1490, 910, 20, 185, 6, 4.8, 164, false, false, 'High-flux 1812-100 GPD membrane element built for hard borewell water and fast refill cycles.', '0.0001um 11-Layer TFC', '9000 Liters', '100 GPD (15.8 LPH)', 'Up to 3000 ppm', '70-90 PSI Feed'],
  ['prod_ap_flt_504', 'AP-FLT-504', 'AquaPure Commercial 4040 Brackish RO Membrane', 'cat_membranes_filters', 'Membranes & Filters', 'roMembrane', 'commercialRo', 9800, 6750, 4, 32, 12, 4.9, 49, false, false, 'Industrial 4x40 inch FRP-wrapped brackish water membrane delivering 2400 GPD with 99.2% rejection.', 'Spiral-Wound Polyamide', '18-24 Months', '2400 GPD (378 LPH)', 'Up to 5000 ppm', '150-225 PSI'],
  ['prod_ap_flt_505', 'AP-FLT-505', 'AquaPure Alkaline + Mineral pH Booster Cartridge', 'cat_membranes_filters', 'Membranes & Filters', 'filterKit', 'copperAlkalineRo', 790, 460, 25, 260, 6, 4.7, 198, false, true, 'Inline bioceramic and tourmaline mineral cartridge raising RO permeate pH to 7.8-8.5.', 'Post-RO Alkaline', '6000 Liters', '1/4" Push-Fit', '+20-35 ppm Minerals', 'Passive'],
  ['prod_ap_flt_506', 'AP-FLT-506', 'AquaPure Coconut Shell Activated Carbon Block (CTO)', 'cat_membranes_filters', 'Membranes & Filters', 'filterKit', 'roMembrane', 550, 310, 30, 340, 6, 4.7, 141, false, false, '5-micron extruded coconut-shell carbon block removing chlorine, VOCs, pesticides, and odors.', '5um Carbon Block', '8000 Liters', '3.5 LPM', 'Universal Pre-Treat', 'Passive'],
  ['prod_ap_flt_507', 'AP-FLT-507', 'AquaPure PP Spun Sediment Filter 10" (Pack of 4)', 'cat_membranes_filters', 'Membranes & Filters', 'filterKit', 'roMembrane', 640, 360, 25, 410, 3, 4.6, 287, false, true, 'Multi-density melt-blown polypropylene 5-micron pre-filter pack trapping silt, sand, and rust.', '5um Gradient PP', '4000L / Cartridge', '5 LPM', '10" Housing Fit', 'Passive'],
  ['prod_ap_flt_508', 'AP-FLT-508', 'AquaPure Hollow-Fiber UF Membrane Cartridge 0.01um', 'cat_membranes_filters', 'Membranes & Filters', 'roMembrane', 'uvWallPurifier', 690, 410, 20, 150, 6, 4.7, 84, false, false, 'Inline 8-inch ultrafiltration membrane blocking bacteria, giardia, and colloidal particles down to 0.01um.', '0.01um Hollow Fiber', '7000 Liters', '2.5 LPM', 'All TDS', 'Passive'],
  ['prod_ap_flt_509', 'AP-FLT-509', 'AquaPure Granular Activated Carbon (GAC) Inline Cartridge', 'cat_membranes_filters', 'Membranes & Filters', 'filterKit', 'roMembrane', 490, 280, 30, 290, 6, 4.6, 110, false, false, 'Silver-impregnated inline GAC polishing cartridge eliminating residual chlorine and improving taste.', 'Bacteriostatic GAC', '6000 Liters', '2.8 LPM', 'Universal Inline', 'Passive'],
  ['prod_ap_flt_510', 'AP-FLT-510', 'AquaPure 20-Inch Commercial Jumbo Sediment & Carbon Set', 'cat_membranes_filters', 'Membranes & Filters', 'roMembrane', 'commercialRo', 1850, 1180, 10, 75, 6, 4.8, 53, false, false, 'Commercial 20" x 2.5" pre-treatment filter combo for 50 LPH and 100 LPH RO plants.', '20" PP + 20" CTO', '25,000 Liters', '12 LPM', 'Commercial RO', 'Passive'],

  ['prod_ap_pmp_601', 'AP-PMP-601', 'AquaPure Heavy-Duty 100 GPD Copper RO Booster Pump', 'cat_booster_pumps', 'Booster Pumps', 'pumpParts', 'uvLampValve', 2350, 1520, 10, 94, 12, 4.8, 175, true, true, 'Whisper-quiet 100% copper-wound 24V DC diaphragm booster pump rated up to 125 PSI.', '24V DC Diaphragm', 'Up to 100 GPD', '1.6 LPM Open', '30-125 PSI', '24V DC / 1.4A'],
  ['prod_ap_pmp_602', 'AP-PMP-602', 'AquaPure Standard 75 GPD Domestic RO Booster Pump', 'cat_booster_pumps', 'Booster Pumps', 'pumpParts', 'uvLampValve', 1890, 1220, 12, 130, 12, 4.7, 142, false, true, 'Compact 75 GPD booster pump engineered for residential wall-mounted RO purifiers.', '24V DC 3-Chamber', '50-80 GPD', '1.2 LPM Open', '75-110 PSI', '24V DC / 1.1A'],
  ['prod_ap_pmp_603', 'AP-PMP-603', 'AquaPure Commercial 300 GPD High-Pressure Pump', 'cat_booster_pumps', 'Booster Pumps', 'pumpParts', 'commercialRo', 4450, 3050, 6, 38, 12, 4.9, 44, false, false, 'High-torque 300 GPD 24V/36V commercial booster pump with 3/8-inch ports for 25-50 LPH systems.', 'Commercial Diaphragm', '300 GPD Systems', '3.2 LPM Open', 'Up to 130 PSI', '24V DC / 3.2A'],
  ['prod_ap_pmp_604', 'AP-PMP-604', 'AquaPure 400 GPD Dual-Head Commercial Booster Pump', 'cat_booster_pumps', 'Booster Pumps', 'commercialRo', 'pumpParts', 5890, 4100, 4, 22, 12, 4.8, 28, false, false, 'Continuous-duty 400 GPD booster pump featuring thermal overload protection and 3/8" ports.', '36V DC Dual-Head', '400-600 GPD', '4.1 LPM Open', 'Up to 135 PSI', '36V DC / 2.8A'],
  ['prod_ap_pmp_605', 'AP-PMP-605', 'AquaPure Booster Pump Head Rebuild Kit (100 GPD)', 'cat_booster_pumps', 'Booster Pumps', 'pumpParts', 'uvLampValve', 680, 410, 20, 165, 6, 4.6, 77, false, false, 'OEM replacement diaphragm cam and valve plate assembly to restore pressure on 75-100 GPD pumps.', 'Santoprene Diaphragm', '75-100 GPD Pumps', 'Restores 100+ PSI', '3-Screw Head', 'Mechanical'],

  ['prod_ap_vlv_701', 'AP-VLV-701', 'AquaPure Brass & Food-Grade 24V DC Solenoid Valve', 'cat_valves_fittings', 'Valves & Fittings', 'pumpParts', 'uvLampValve', 520, 310, 25, 240, 6, 4.8, 130, false, true, 'Normally-closed 24V DC 1/4-inch push-fit solenoid valve with pure copper coil.', '24V DC Normally Closed', '0-120 PSI', '1/4" Quick-Connect', 'Universal RO', '24V DC / 4.8W'],
  ['prod_ap_vlv_702', 'AP-VLV-702', 'AquaPure 24V 2.5A Isolated SMPS Power Supply', 'cat_valves_fittings', 'Valves & Fittings', 'pumpParts', 'uvLampValve', 690, 420, 20, 195, 12, 4.7, 115, false, false, 'Surge-protected waterproof 24V 2.5A DC SMPS adapter compatible with 75-100 GPD booster pumps.', 'Over-Voltage Protected', '60W Continuous', 'N/A', '140-280V AC In', '24V DC / 2.5A'],
  ['prod_ap_vlv_703', 'AP-VLV-703', 'AquaPure Flow Restrictor FR-450 & Check Valve Kit', 'cat_valves_fittings', 'Valves & Fittings', 'uvLampValve', 'pumpParts', 290, 165, 40, 380, 3, 4.6, 98, false, false, 'Precision-calibrated 450 cc/min capillary flow restrictor with non-return check valve elbow.', '450 ml/min Calibrated', '75-100 GPD', '450 cc/min', '1/4" Push-Fit', 'Passive'],
  ['prod_ap_vlv_704', 'AP-VLV-704', 'AquaPure High & Low Pressure Switch Dual Pack', 'cat_valves_fittings', 'Valves & Fittings', 'pumpParts', 'uvLampValve', 580, 340, 20, 145, 6, 4.7, 61, false, false, 'Dry-run protection low-pressure switch (LPS) and tank-full high-pressure switch (HPS).', 'LPS 5 PSI + HPS 40 PSI', 'Up to 10A', '1/4" Quick-Connect', 'Universal RO', '24V DC Signal'],
  ['prod_ap_vlv_705', 'AP-VLV-705', 'AquaPure Quick-Connect Elbow, Tee & Tubing 25-Piece Kit', 'cat_valves_fittings', 'Valves & Fittings', 'pumpParts', 'filterKit', 740, 430, 20, 210, 6, 4.8, 156, false, false, 'Technician installation kit with 10m food-grade 1/4" tubing, elbows, tees, and diverter valve.', 'NSF Acetal Fittings', '150 PSI Rated', '1/4" OD Standard', 'All Purifiers', 'Passive'],

  ['prod_ap_acc_801', 'AP-ACC-801', 'AquaPure Digital TDS / EC / Temperature Meter Pro', 'cat_testing_accessories', 'Testing & Accessories', 'tdsMeter', 'filterKit', 650, 380, 20, 275, 12, 4.8, 340, true, true, 'Factory-calibrated handheld digital TDS/EC meter with automatic temperature compensation and hold lock.', '0-9990 ppm Titanium', '1000+ Hrs Battery', '2-Sec Readout', '0 - 9990 ppm', '2 x LR44 Cells'],
  ['prod_ap_acc_802', 'AP-ACC-802', 'AquaPure Pressurized Hydro-Pneumatic Tank 12L', 'cat_testing_accessories', 'Testing & Accessories', 'tankFaucet', 'commercialRo', 2850, 1920, 6, 46, 12, 4.7, 68, false, false, 'NSF-grade butyl-diaphragm under-sink RO pressure storage tank (12L) with stainless tank ball valve.', 'Pre-Charged 7 PSI', '12L Total (8.5L)', 'High-Pressure Feed', 'Under-Sink RO', 'Passive'],
  ['prod_ap_acc_803', 'AP-ACC-803', 'AquaPure Liquid-Filled RO Pressure Gauge (0-160 PSI)', 'cat_testing_accessories', 'Testing & Accessories', 'commercialRo', 'pumpParts', 540, 325, 25, 140, 12, 4.8, 51, false, false, 'Glycerin-filled vibration-damped stainless pressure gauge with 1/4" NPT mount and inline tee.', 'Glycerin SS304 Dial', '0 - 160 PSI / 11 Bar', '1/4" Inline Tee', 'Pump Diagnostics', 'Mechanical'],
  ['prod_ap_acc_804', 'AP-ACC-804', 'AquaPure 11W UV-C Lamp & Quartz Sleeve Assembly', 'cat_testing_accessories', 'Testing & Accessories', 'uvLampValve', 'uvWallPurifier', 920, 560, 15, 120, 6, 4.7, 88, false, false, '254nm germicidal 11W 4-pin UV-C quartz lamp paired with optical-grade quartz sleeve and O-rings.', '254nm Germicidal UV-C', '9000 Hours Life', 'Up to 60 LPH', '11W UV Barrel', '11W / 4-Pin'],
  ['prod_ap_acc_805', 'AP-ACC-805', 'AquaPure Brushed Steel Dual-Flow RO Kitchen Faucet', 'cat_testing_accessories', 'Testing & Accessories', 'tankFaucet', 'heroKitchen', 1450, 920, 12, 84, 24, 4.8, 72, false, false, 'Lead-free SS-304 360-degree swivel gooseneck drinking water faucet with ceramic disc cartridge.', 'SS-304 Brushed Finish', '500k Cycles', 'Up to 4 LPM', '1/4" & 3/8" Stems', 'Mechanical'],
];

export const MOBILE_CATALOG: MobileProduct[] = ROWS.map((r) => ({
  id: r[0],
  sku: r[1],
  name: r[2],
  categoryId: r[3],
  categoryName: r[4],
  imageKey: r[5],
  secondaryImageKey: r[6],
  retailPrice: r[7],
  wholesalePrice: r[8],
  minBulkQty: r[9],
  stockQty: r[10],
  warrantyMonths: r[11],
  rating: r[12],
  reviewCount: r[13],
  isFeatured: r[14],
  isBestSeller: r[15],
  isPublished: true,
  description: r[16],
  specifications: {
    purificationStages: r[17],
    storageCapacity: r[18],
    flowRate: r[19],
    tdsRange: r[20],
    powerRating: r[21],
  },
}));

const CATALOG_BY_SKU = new Map<string, MobileProduct>(MOBILE_CATALOG.map((p) => [p.sku, p]));

export interface MobileProductVisual {
  imageKey: ImageKey;
  focusX: number;
  focusY: number;
  scale: number;
  backdropLight: string;
  backdropDark: string;
}

const SKU_VISUAL_OVERRIDES: Record<string, Partial<MobileProductVisual>> = {
  // 1. RO Water Purifiers
  'AP-RO-101': { focusX: 0.62, focusY: 0.46, scale: 1.06, backdropLight: '#E8F2FF', backdropDark: '#0F2542' },
  'AP-RO-102': { focusX: 0.5, focusY: 0.5, scale: 1.0, backdropLight: '#F9EFE6', backdropDark: '#261D17' },
  'AP-RO-103': { focusX: 0.5, focusY: 0.5, scale: 1.0, backdropLight: '#EDF2F7', backdropDark: '#172133' },
  'AP-RO-104': { focusX: 0.6, focusY: 0.48, scale: 1.15, backdropLight: '#EAF4FF', backdropDark: '#10243E' },
  'AP-RO-105': { focusX: 0.48, focusY: 0.5, scale: 1.05, backdropLight: '#E6F5FE', backdropDark: '#0E243C' },
  'AP-RO-106': { focusX: 0.54, focusY: 0.56, scale: 1.04, backdropLight: '#E5FAFC', backdropDark: '#0E2636' },
  'AP-RO-107': { focusX: 0.42, focusY: 0.44, scale: 1.26, backdropLight: '#FFF2E2', backdropDark: '#2B1F16' },
  'AP-RO-108': { focusX: 0.73, focusY: 0.36, scale: 1.42, backdropLight: '#EEF2F6', backdropDark: '#162032' },

  // 2. UV & UF Purifiers
  'AP-UV-201': { focusX: 0.5, focusY: 0.5, scale: 1.0, backdropLight: '#E8F2FF', backdropDark: '#10233D' },
  'AP-UV-202': { focusX: 0.6, focusY: 0.5, scale: 1.25, backdropLight: '#EEF0FF', backdropDark: '#1B1E38' },
  'AP-UV-203': { focusX: 0.5, focusY: 0.6, scale: 1.24, backdropLight: '#E5F6FF', backdropDark: '#0F253A' },
  'AP-UV-204': { focusX: 0.47, focusY: 0.42, scale: 1.12, backdropLight: '#E9EEFD', backdropDark: '#142038' },
  'AP-UV-205': { focusX: 0.5, focusY: 0.5, scale: 1.0, backdropLight: '#EDF2F7', backdropDark: '#172133' },
  'AP-UV-206': { focusX: 0.62, focusY: 0.54, scale: 1.2, backdropLight: '#FBF1DA', backdropDark: '#262015' },

  // 3. Commercial RO Systems
  'AP-COM-301': { focusX: 0.5, focusY: 0.5, scale: 1.0, backdropLight: '#EDF2F7', backdropDark: '#162133' },
  'AP-COM-302': { focusX: 0.64, focusY: 0.52, scale: 1.28, backdropLight: '#E6F1FE', backdropDark: '#11243D' },
  'AP-COM-303': { focusX: 0.22, focusY: 0.54, scale: 1.45, backdropLight: '#F1F5F9', backdropDark: '#182235' },
  'AP-COM-304': { focusX: 0.54, focusY: 0.42, scale: 1.24, backdropLight: '#E5F5FF', backdropDark: '#0F243A' },
  'AP-COM-305': { focusX: 0.8, focusY: 0.52, scale: 1.42, backdropLight: '#EAEFFE', backdropDark: '#162038' },
  'AP-COM-306': { focusX: 0.28, focusY: 0.46, scale: 1.32, backdropLight: '#E4FAFC', backdropDark: '#0F2737' },
  'AP-COM-307': { focusX: 0.46, focusY: 0.52, scale: 1.34, backdropLight: '#EAF3FF', backdropDark: '#12243E' },

  // 4. Water Dispensers
  'AP-DIS-401': { focusX: 0.5, focusY: 0.5, scale: 1.0, backdropLight: '#EDF3FA', backdropDark: '#162235' },
  'AP-DIS-402': { focusX: 0.52, focusY: 0.24, scale: 1.52, backdropLight: '#E8F2FF', backdropDark: '#10243C' },
  'AP-DIS-403': { focusX: 0.52, focusY: 0.4, scale: 1.72, backdropLight: '#E8EEF5', backdropDark: '#182334' },
  'AP-DIS-404': { focusX: 0.74, focusY: 0.45, scale: 1.22, backdropLight: '#ECF6FF', backdropDark: '#11253B' },
  'AP-DIS-405': { focusX: 0.51, focusY: 0.19, scale: 1.65, backdropLight: '#E4FAFC', backdropDark: '#0E2638' },
  'AP-DIS-406': { focusX: 0.5, focusY: 0.64, scale: 1.18, backdropLight: '#EBEFFE', backdropDark: '#172139' },

  // 5. Membranes & Filters
  'AP-FLT-501': { focusX: 0.5, focusY: 0.5, scale: 1.0, backdropLight: '#EFF6FF', backdropDark: '#13243B' },
  'AP-FLT-502': { focusX: 0.34, focusY: 0.5, scale: 1.48, backdropLight: '#E6F1FE', backdropDark: '#11253E' },
  'AP-FLT-503': { focusX: 0.66, focusY: 0.49, scale: 2.05, backdropLight: '#E5F4FF', backdropDark: '#0F263D' },
  'AP-FLT-504': { focusX: 0.3, focusY: 0.52, scale: 1.25, backdropLight: '#EAEFFE', backdropDark: '#16203B' },
  'AP-FLT-505': { focusX: 0.82, focusY: 0.52, scale: 2.0, backdropLight: '#E4FAFC', backdropDark: '#0E2637' },
  'AP-FLT-506': { focusX: 0.35, focusY: 0.52, scale: 2.05, backdropLight: '#EDF2F7', backdropDark: '#172133' },
  'AP-FLT-507': { focusX: 0.18, focusY: 0.52, scale: 2.05, backdropLight: '#EEF2F6', backdropDark: '#182235' },
  'AP-FLT-508': { focusX: 0.34, focusY: 0.32, scale: 1.68, backdropLight: '#E8F5FE', backdropDark: '#10263D' },
  'AP-FLT-509': { focusX: 0.51, focusY: 0.52, scale: 2.05, backdropLight: '#E9EEF5', backdropDark: '#162133' },
  'AP-FLT-510': { focusX: 0.68, focusY: 0.5, scale: 1.48, backdropLight: '#EDF2F7', backdropDark: '#172133' },

  // 6. Booster Pumps
  'AP-PMP-601': { focusX: 0.45, focusY: 0.4, scale: 1.45, backdropLight: '#EDF2F7', backdropDark: '#172133' },
  'AP-PMP-602': { focusX: 0.38, focusY: 0.42, scale: 1.62, backdropLight: '#EAF3FE', backdropDark: '#11243C' },
  'AP-PMP-603': { focusX: 0.5, focusY: 0.42, scale: 1.25, backdropLight: '#E8F2FF', backdropDark: '#12253E' },
  'AP-PMP-604': { focusX: 0.43, focusY: 0.66, scale: 2.35, backdropLight: '#EAEFFE', backdropDark: '#172139' },
  'AP-PMP-605': { focusX: 0.64, focusY: 0.46, scale: 1.95, backdropLight: '#E8EEF5', backdropDark: '#162032' },

  // 7. Valves & Fittings
  'AP-VLV-701': { focusX: 0.13, focusY: 0.63, scale: 2.35, backdropLight: '#FDF4DC', backdropDark: '#262115' },
  'AP-VLV-702': { focusX: 0.41, focusY: 0.76, scale: 2.45, backdropLight: '#EDF2F7', backdropDark: '#172133' },
  'AP-VLV-703': { focusX: 0.12, focusY: 0.48, scale: 2.25, backdropLight: '#F9F3DF', backdropDark: '#242016' },
  'AP-VLV-704': { focusX: 0.15, focusY: 0.56, scale: 2.6, backdropLight: '#EAF3FE', backdropDark: '#12243C' },
  'AP-VLV-705': { focusX: 0.86, focusY: 0.74, scale: 2.0, backdropLight: '#E9F5FE', backdropDark: '#11253B' },

  // 8. Testing & Accessories
  'AP-ACC-801': { focusX: 0.46, focusY: 0.55, scale: 1.06, backdropLight: '#DEF3FE', backdropDark: '#0D263C' },
  'AP-ACC-802': { focusX: 0.28, focusY: 0.5, scale: 1.48, backdropLight: '#EDF2F7', backdropDark: '#172133' },
  'AP-ACC-803': { focusX: 0.51, focusY: 0.25, scale: 2.9, backdropLight: '#E8EEF5', backdropDark: '#162032' },
  'AP-ACC-804': { focusX: 0.63, focusY: 0.5, scale: 1.42, backdropLight: '#ECEFFE', backdropDark: '#181E38' },
  'AP-ACC-805': { focusX: 0.76, focusY: 0.48, scale: 1.48, backdropLight: '#EDF2F7', backdropDark: '#172133' },
};

const STUDIO_FILENAME_TO_KEY: Array<[string, ImageKey]> = [
  ['hero_aquapure_kitchen', 'heroKitchen'],
  ['product_ro_countertop', 'countertopRo'],
  ['product_copper_alkaline_ro', 'copperAlkalineRo'],
  ['product_uv_wall_purifier', 'uvWallPurifier'],
  ['product_undersink_commercial', 'commercialRo'],
  ['product_water_dispenser', 'dispenser'],
  ['product_filter_cartridge_kit', 'filterKit'],
  ['product_ro_membrane_cartridge', 'roMembrane'],
  ['product_booster_pump_parts', 'pumpParts'],
  ['product_uv_lamp_valve_kit', 'uvLampValve'],
  ['product_stainless_ro_tank', 'tankFaucet'],
  ['product_digital_tds_tester', 'tdsMeter'],
];

export function resolveImageKeyFromUrl(imageUrl?: string): ImageKey | undefined {
  if (!imageUrl) return undefined;
  for (const [pattern, key] of STUDIO_FILENAME_TO_KEY) {
    if (imageUrl.includes(pattern)) return key;
  }
  return undefined;
}

export function resolveMobileProductVisual(
  product: Partial<MobileProduct> & { sku?: string; imageUrl?: string }
): MobileProductVisual {
  const matched = product.sku ? CATALOG_BY_SKU.get(product.sku) : undefined;
  const override = product.sku ? SKU_VISUAL_OVERRIDES[product.sku] : undefined;
  const urlKey = resolveImageKeyFromUrl(product.imageUrl);
  const resolvedKey = urlKey || override?.imageKey || product.imageKey || matched?.imageKey || 'countertopRo';
  const useOverrideCrop = Boolean(override && (!urlKey || !override.imageKey || urlKey === override.imageKey));
  return {
    imageKey: resolvedKey,
    focusX: useOverrideCrop ? (override?.focusX ?? 0.5) : 0.5,
    focusY: useOverrideCrop ? (override?.focusY ?? 0.5) : 0.5,
    scale: useOverrideCrop ? (override?.scale ?? 1.0) : 1.0,
    backdropLight: override?.backdropLight ?? '#EEF4FA',
    backdropDark: override?.backdropDark ?? '#162235',
  };
}

export function resolveMobileProductGallery(
  product: Partial<MobileProduct> & { sku?: string; imageUrl?: string }
): ImageSourcePropType[] {
  const matched = product.sku ? CATALOG_BY_SKU.get(product.sku) : undefined;
  const primary: ImageSourcePropType =
    product.imageUrl && (product.imageUrl.startsWith('http://') || product.imageUrl.startsWith('https://'))
      ? { uri: product.imageUrl }
      : BUNDLED_IMAGES[product.imageKey || matched?.imageKey || 'countertopRo'];

  const secondaryKey = product.secondaryImageKey || matched?.secondaryImageKey || 'filterKit';
  const secondary: ImageSourcePropType = BUNDLED_IMAGES[secondaryKey];

  return [primary, secondary];
}
