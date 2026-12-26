import type {
  AddonSelection,
  FurnitureSpecs,
  FurnitureType,
  MaterialItem,
  PricingMode,
} from "@/types";

export interface FurniturePreset {
  type: FurnitureType;
  label: string;
  shortLabel: string;
  defaultName: string;
  pricingMode: PricingMode;
  pricingLabel: string;
  lengthCm: number;
  heightCm: number;
  depthCm: number;
  doors: number;
  drawers: number;
  shelves: number;
  surfaceMultiplier: number; // Multiplier for estimating plywood sheet area from box dims
  laborBaseMultiplier: number;
  description: string;
}

export const FURNITURE_PRESETS: FurniturePreset[] = [
  {
    type: "kitchen_lower",
    label: "Kitchen Set Kabinet Bawah",
    shortLabel: "Kitchen Bawah",
    defaultName: "Kitchen Set Kabinet Bawah",
    pricingMode: "linear",
    pricingLabel: "Per Meter Lari (m')",
    lengthCm: 300,
    heightCm: 85,
    depthCm: 60,
    doors: 4,
    drawers: 3,
    shelves: 2,
    surfaceMultiplier: 3.1,
    laborBaseMultiplier: 1.15,
    description: "Kabinet bawah dapur standar tinggi 80–85 cm, dalam 60 cm.",
  },
  {
    type: "kitchen_upper",
    label: "Kitchen Set Kabinet Atas",
    shortLabel: "Kitchen Atas",
    defaultName: "Kitchen Set Kabinet Atas",
    pricingMode: "linear",
    pricingLabel: "Per Meter Lari (m')",
    lengthCm: 300,
    heightCm: 80,
    depthCm: 38,
    doors: 5,
    drawers: 0,
    shelves: 4,
    surfaceMultiplier: 2.5,
    laborBaseMultiplier: 1.05,
    description: "Kabinet gantung dapur standar tinggi 75–90 cm, dalam 35–40 cm.",
  },
  {
    type: "wardrobe",
    label: "Lemari Pakaian (Wardrobe)",
    shortLabel: "Wardrobe",
    defaultName: "Lemari Pakaian Full Plafon",
    pricingMode: "area",
    pricingLabel: "Per Meter Persegi (m²)",
    lengthCm: 200,
    heightCm: 240,
    depthCm: 60,
    doors: 4,
    drawers: 3,
    shelves: 5,
    surfaceMultiplier: 2.85,
    laborBaseMultiplier: 1.1,
    description: "Lemari custom dihitung luas tampak depan (Panjang × Tinggi).",
  },
  {
    type: "backdrop_tv",
    label: "Backdrop TV & Kabinet",
    shortLabel: "Backdrop TV",
    defaultName: "Backdrop TV Minimalis + Floating Cabinet",
    pricingMode: "area",
    pricingLabel: "Per Meter Persegi (m²)",
    lengthCm: 240,
    heightCm: 220,
    depthCm: 40,
    doors: 0,
    drawers: 3,
    shelves: 2,
    surfaceMultiplier: 1.75,
    laborBaseMultiplier: 1.0,
    description: "Panel dinding TV, kisi-kisi/fluted, dan kabinet bawah gantung.",
  },
  {
    type: "credenza",
    label: "Credenza / Bufet / Rak Buku",
    shortLabel: "Credenza",
    defaultName: "Credenza Ruang Tamu Custom",
    pricingMode: "linear",
    pricingLabel: "Per Meter Lari (m')",
    lengthCm: 180,
    heightCm: 85,
    depthCm: 45,
    doors: 3,
    drawers: 2,
    shelves: 3,
    surfaceMultiplier: 2.6,
    laborBaseMultiplier: 1.0,
    description: "Kabinet penyimpanan rendah atau bufet pajangan custom.",
  },
  {
    type: "bed_frame",
    label: "Dipan / Tempat Tidur Custom",
    shortLabel: "Dipan",
    defaultName: "Dipan Queen + Laci Bawah & Headboard",
    pricingMode: "unit",
    pricingLabel: "Per Unit (berdasarkan luas ranjang)",
    lengthCm: 200,
    heightCm: 110,
    depthCm: 160,
    doors: 0,
    drawers: 4,
    shelves: 0,
    surfaceMultiplier: 2.4,
    laborBaseMultiplier: 1.15,
    description: "Rangka ranjang custom dengan opsi laci penyimpanan & headboard.",
  },
  {
    type: "table",
    label: "Meja Kerja / Meja Makan / Island",
    shortLabel: "Meja Custom",
    defaultName: "Meja Kerja / Belajar Custom",
    pricingMode: "linear",
    pricingLabel: "Per Meter Lari (m')",
    lengthCm: 160,
    heightCm: 75,
    depthCm: 65,
    doors: 1,
    drawers: 3,
    shelves: 1,
    surfaceMultiplier: 2.0,
    laborBaseMultiplier: 0.95,
    description: "Meja kerja, meja rias, meja makan, atau kitchen island.",
  },
  {
    type: "wall_panel",
    label: "Partisi / Wall Panel Kisi-Kisi",
    shortLabel: "Partisi / Panel",
    defaultName: "Partisi Ruangan / Wall Panel",
    pricingMode: "area",
    pricingLabel: "Per Meter Persegi (m²)",
    lengthCm: 200,
    heightCm: 260,
    depthCm: 12,
    doors: 0,
    drawers: 0,
    shelves: 2,
    surfaceMultiplier: 1.4,
    laborBaseMultiplier: 0.9,
    description: "Penyekat ruangan semi-transparan atau panel dinding dekoratif.",
  },
  {
    type: "custom",
    label: "Custom Bebas (Lainnya)",
    shortLabel: "Custom Bebas",
    defaultName: "Furniture Custom Spesial",
    pricingMode: "area",
    pricingLabel: "Per Meter Persegi (m²)",
    lengthCm: 150,
    heightCm: 150,
    depthCm: 50,
    doors: 2,
    drawers: 2,
    shelves: 3,
    surfaceMultiplier: 2.5,
    laborBaseMultiplier: 1.1,
    description: "Model furniture custom bebas sesuai desain khusus customer.",
  },
];

export const COLOR_TONES = [
  { name: "Oak Natural", hex: "#CFA679" },
  { name: "Jati Hangat", hex: "#A86C3E" },
  { name: "Walnut Gelap", hex: "#5C3D2E" },
  { name: "Putih Doff", hex: "#F2EFE9" },
  { name: "Krem Linen", hex: "#E5DAC8" },
  { name: "Abu Concrete", hex: "#9E9B95" },
  { name: "Sage Matte", hex: "#6F8578" },
  { name: "Charcoal Matte", hex: "#353432" },
];

export interface CalculatorInput {
  name: string;
  furnitureType: FurnitureType;
  pricingMode: PricingMode;
  lengthCm: number;
  heightCm: number;
  depthCm: number;
  quantity: number;
  materialCode: string;
  finishingCode: string;
  colorTone: string;
  colorHex: string;
  doors: number;
  drawers: number;
  shelves: number;
  complexity: "standar" | "menengah" | "kompleks";
  includeLed: boolean;
  includeMirror: boolean;
  includeInstallation: boolean;
  marginPercent: number;
  selectedAddons: Array<{ code: string; qty: number }>;
  notes?: string;
}

export interface CalculationResult {
  volumeMetric: number;
  metricUnit: string;
  frontAreaM2: number;
  linearMeter: number;
  plywoodSheets: number;
  hplSheets: number;
  materialCost: number;
  finishingCost: number;
  hardwareCost: number;
  addonsCost: number;
  addonsSell: number;
  laborCost: number;
  installationCost: number;
  unitCost: number;
  unitSell: number;
  totalCost: number;
  totalSell: number;
  estimatedProfit: number;
  actualMarginPercent: number;
  resolvedAddons: AddonSelection[];
  specs: FurnitureSpecs;
}

const COMPLEXITY_FACTOR: Record<"standar" | "menengah" | "kompleks", number> = {
  standar: 1.0,
  menengah: 1.18,
  kompleks: 1.38,
};

// Standard Indonesian plywood & HPL sheet = 122 cm × 244 cm = 2.9768 m²
const SHEET_AREA_M2 = 2.9768;
const WASTE_FACTOR = 1.15;

export function calculateFurnitureEstimate(
  input: CalculatorInput,
  catalog: MaterialItem[]
): CalculationResult {
  const preset =
    FURNITURE_PRESETS.find((p) => p.type === input.furnitureType) ?? FURNITURE_PRESETS[0];

  const L = Math.max(20, input.lengthCm) / 100; // meters
  const H = Math.max(20, input.heightCm) / 100;
  const D = Math.max(5, input.depthCm) / 100;
  const qty = Math.max(1, Math.round(input.quantity));

  const linearMeter = Number(L.toFixed(2));
  const frontAreaM2 = Number((L * H).toFixed(2));

  let volumeMetric = linearMeter;
  let metricUnit = "m'";
  if (input.pricingMode === "area") {
    volumeMetric = frontAreaM2;
    metricUnit = "m²";
  } else if (input.pricingMode === "unit") {
    // For unit items (e.g. bed frame), scale factor based on footprint area / 2.4m²
    const footprintFactor = Math.max(1, (L * D) / 1.6);
    volumeMetric = Number(footprintFactor.toFixed(2));
    metricUnit = "unit-eq";
  }

  // Depth adjustment if deeper than standard 60cm (for cabinets/wardrobes)
  const depthFactor =
    input.furnitureType === "wall_panel" || input.furnitureType === "bed_frame"
      ? 1.0
      : D > 0.6
        ? 1 + (D - 0.6) * 0.85
        : D < 0.35
          ? 0.88
          : 1.0;

  // Height adjustment for linear pricing if taller than standard 85cm
  const heightLinearFactor =
    input.pricingMode === "linear"
      ? H > 0.9
        ? 1 + (H - 0.85) * 0.65
        : H < 0.6
          ? 0.85
          : 1.0
      : 1.0;

  const effectiveMetric = volumeMetric * depthFactor * heightLinearFactor;

  const material = catalog.find((m) => m.code === input.materialCode);
  const finishing = catalog.find((m) => m.code === input.finishingCode);
  const laborService = catalog.find((m) => m.code === "SVC-TUKANG");
  const installService = catalog.find((m) => m.code === "SVC-PASANG");

  const matUnitCost = material?.cost_price ?? 680_000;
  const finUnitCost = finishing?.cost_price ?? 420_000;
  const laborBaseRate = laborService?.cost_price ?? 380_000;
  const installBaseRate = installService?.cost_price ?? 175_000;

  // Estimate plywood & HPL sheets needed per single unit
  const internalSurfaceArea =
    (L * H * preset.surfaceMultiplier + input.shelves * (L * D * 0.6) + input.drawers * 0.45) *
    depthFactor;
  const plywoodSheets = Number(((internalSurfaceArea * WASTE_FACTOR) / SHEET_AREA_M2).toFixed(1));
  const exposedSurfaceArea = (L * H * 1.35 + L * D + H * D * 2) * 1.12;
  const hplSheets = Number((exposedSurfaceArea / SHEET_AREA_M2).toFixed(1));

  // Component costs per unit
  const complexityMul = COMPLEXITY_FACTOR[input.complexity] ?? 1.0;

  const materialCost = Math.round(effectiveMetric * matUnitCost);
  const finishingCost = Math.round(effectiveMetric * finUnitCost * (0.95 + (complexityMul - 1) * 0.5));

  // Built-in standard hardware (hinges for doors, rails for drawers, handles, edging, screws/glue)
  const hingeCost = input.doors * 2 * 22_000; // 2 slow-motion hinges per door
  const drawerRailCost = input.drawers * 65_000; // 1 pair double track / tandem rail per drawer
  const handleCost = (input.doors + input.drawers) * 18_000;
  const consumablesCost = Math.round(effectiveMetric * 85_000); // lem, sekrup, edging PVC, paku tembak
  const ledCost = input.includeLed ? Math.round(Math.max(1.5, L) * 145_000) : 0;
  const mirrorCost = input.includeMirror ? Math.round(Math.max(0.8, L * H * 0.35) * 320_000) : 0;

  const hardwareCost = hingeCost + drawerRailCost + handleCost + consumablesCost + ledCost + mirrorCost;

  // Custom Addons selected from catalog
  const resolvedAddons: AddonSelection[] = [];
  let addonsCost = 0;
  let addonsSell = 0;

  for (const sel of input.selectedAddons) {
    if (sel.qty <= 0) continue;
    const item = catalog.find((m) => m.code === sel.code);
    if (!item) continue;
    const c = Math.round(item.cost_price * sel.qty);
    const s = Math.round(item.sell_price * sel.qty);
    addonsCost += c;
    addonsSell += s;
    resolvedAddons.push({
      code: item.code,
      name: item.name,
      unit: item.unit,
      qty: sel.qty,
      unit_cost: item.cost_price,
      unit_sell: item.sell_price,
    });
  }

  // Labor & installation
  const laborCost = Math.round(
    effectiveMetric * laborBaseRate * preset.laborBaseMultiplier * complexityMul
  );
  const installationCost = input.includeInstallation
    ? Math.round(Math.max(1, effectiveMetric) * installBaseRate)
    : 0;

  const coreUnitCost = materialCost + finishingCost + hardwareCost + laborCost + installationCost;
  const unitCost = coreUnitCost + addonsCost;

  // Margin calculation: Price = Cost / (1 - margin) OR markup?
  // In Indonesian furniture workshops, standard business owners think in "Margin / Profit dari Harga Jual" OR "Markup atas Modal".
  // Let's use clean markup-based selling price rounded to nearest Rp 10.000, AND report exact Gross Profit Margin %!
  // Wait: let's compute target sell from Gross Margin % (e.g., 35% margin => Sell = Cost / (1 - 0.35)) clamped safely at max 70%
  const clampedMargin = Math.min(70, Math.max(5, input.marginPercent));
  const rawCoreSell = coreUnitCost / (1 - clampedMargin / 100);
  const unitSell = Math.round((rawCoreSell + addonsSell) / 10_000) * 10_000;

  const totalCost = unitCost * qty;
  const totalSell = unitSell * qty;
  const estimatedProfit = totalSell - totalCost;
  const actualMarginPercent = totalSell > 0 ? Number(((estimatedProfit / totalSell) * 100).toFixed(1)) : 0;

  const specs: FurnitureSpecs = {
    doors: input.doors,
    drawers: input.drawers,
    shelves: input.shelves,
    complexity: input.complexity,
    includeLed: input.includeLed,
    includeMirror: input.includeMirror,
    includeInstallation: input.includeInstallation,
    laborCostPerUnit: laborCost + installationCost,
    colorHex: input.colorHex,
    notes: input.notes,
  };

  return {
    volumeMetric: Number(volumeMetric.toFixed(2)),
    metricUnit,
    frontAreaM2,
    linearMeter,
    plywoodSheets: Number((plywoodSheets * qty).toFixed(1)),
    hplSheets: Number((hplSheets * qty).toFixed(1)),
    materialCost,
    finishingCost,
    hardwareCost,
    addonsCost,
    addonsSell,
    laborCost,
    installationCost,
    unitCost,
    unitSell,
    totalCost,
    totalSell,
    estimatedProfit,
    actualMarginPercent,
    resolvedAddons,
    specs,
  };
}
