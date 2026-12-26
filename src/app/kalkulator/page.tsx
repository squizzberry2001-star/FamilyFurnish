"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Layers,
  Loader2,
  Minus,
  PackagePlus,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  calculateFurnitureEstimate,
  COLOR_TONES,
  FURNITURE_PRESETS,
} from "@/lib/calculator";
import { addDaysISO, cn, formatIDR, formatNumber, todayISO } from "@/lib/format";
import { Furniture3DStudio } from "@/components/Furniture3DStudio";
import type {
  FurnitureType,
  MaterialItem,
  PricingMode,
  ProjectItem,
  WorkshopSettings,
} from "@/types";

type CartItem = Omit<ProjectItem, "id" | "project_id" | "sort_order"> & {
  tempId: string;
};

export default function KalkulatorPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<MaterialItem[]>([]);
  const [settings, setSettings] = useState<WorkshopSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Furniture configurator state
  const [furnitureType, setFurnitureType] = useState<FurnitureType>("kitchen_lower");
  const [name, setName] = useState("Kitchen Set Kabinet Bawah");
  const [pricingMode, setPricingMode] = useState<PricingMode>("linear");
  const [lengthCm, setLengthCm] = useState(300);
  const [heightCm, setHeightCm] = useState(85);
  const [depthCm, setDepthCm] = useState(60);
  const [quantity, setQuantity] = useState(1);

  const [materialCode, setMaterialCode] = useState("MAT-PLY18");
  const [finishingCode, setFinishingCode] = useState("FIN-HPL");
  const [colorTone, setColorTone] = useState(COLOR_TONES[0].name);
  const [colorHex, setColorHex] = useState(COLOR_TONES[0].hex);

  const [doors, setDoors] = useState(4);
  const [drawers, setDrawers] = useState(3);
  const [shelves, setShelves] = useState(2);
  const [complexity, setComplexity] = useState<"standar" | "menengah" | "kompleks">("standar");
  const [includeLed, setIncludeLed] = useState(true);
  const [includeMirror, setIncludeMirror] = useState(false);
  const [includeInstallation, setIncludeInstallation] = useState(true);
  const [marginPercent, setMarginPercent] = useState(35);
  const [addonQtys, setAddonQtys] = useState<Record<string, number>>({});
  const [itemNotes, setItemNotes] = useState("");

  // Cart & Proposal save form state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [attachedRenders, setAttachedRenders] = useState<Array<{ id: string; preview: string }>>([]);
  const [projectTitle, setProjectTitle] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [targetDate, setTargetDate] = useState(addDaysISO(28));
  const [discountAmount, setDiscountAmount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [projectNotes, setProjectNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [copiedWa, setCopiedWa] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/materials").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ])
      .then(([mRes, sRes]) => {
        if (Array.isArray(mRes.materials)) setCatalog(mRes.materials);
        if (sRes.settings) {
          setSettings(sRes.settings);
          setMarginPercent(sRes.settings.default_margin_percent || 35);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const materialsList = useMemo(
    () => catalog.filter((c) => c.category === "material"),
    [catalog]
  );
  const finishingsList = useMemo(
    () => catalog.filter((c) => c.category === "finishing"),
    [catalog]
  );
  const addonsList = useMemo(
    () => catalog.filter((c) => c.category === "hardware"),
    [catalog]
  );

  const activeMaterial = useMemo(
    () => materialsList.find((m) => m.code === materialCode),
    [materialsList, materialCode]
  );
  const activeFinishing = useMemo(
    () => finishingsList.find((f) => f.code === finishingCode),
    [finishingsList, finishingCode]
  );

  const selectedAddonsArray = useMemo(
    () =>
      Object.entries(addonQtys)
        .filter(([, q]) => q > 0)
        .map(([code, qty]) => ({ code, qty })),
    [addonQtys]
  );

  const estimate = useMemo(
    () =>
      calculateFurnitureEstimate(
        {
          name,
          furnitureType,
          pricingMode,
          lengthCm,
          heightCm,
          depthCm,
          quantity,
          materialCode,
          finishingCode,
          colorTone,
          colorHex,
          doors,
          drawers,
          shelves,
          complexity,
          includeLed,
          includeMirror,
          includeInstallation,
          marginPercent,
          selectedAddons: selectedAddonsArray,
          notes: itemNotes,
        },
        catalog
      ),
    [
      name,
      furnitureType,
      pricingMode,
      lengthCm,
      heightCm,
      depthCm,
      quantity,
      materialCode,
      finishingCode,
      colorTone,
      colorHex,
      doors,
      drawers,
      shelves,
      complexity,
      includeLed,
      includeMirror,
      includeInstallation,
      marginPercent,
      selectedAddonsArray,
      itemNotes,
      catalog,
    ]
  );

  const applyPreset = (type: FurnitureType) => {
    const p = FURNITURE_PRESETS.find((x) => x.type === type);
    if (!p) return;
    setFurnitureType(p.type);
    setName(p.defaultName);
    setPricingMode(p.pricingMode);
    setLengthCm(p.lengthCm);
    setHeightCm(p.heightCm);
    setDepthCm(p.depthCm);
    setDoors(p.doors);
    setDrawers(p.drawers);
    setShelves(p.shelves);
  };

  const handleAddToCart = () => {
    const item: CartItem = {
      tempId: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || "Furniture Custom",
      furniture_type: furnitureType,
      pricing_mode: pricingMode,
      length_cm: lengthCm,
      height_cm: heightCm,
      depth_cm: depthCm,
      quantity,
      volume_metric: estimate.volumeMetric,
      material_code: materialCode,
      material_name: activeMaterial?.name ?? materialCode,
      finishing_code: finishingCode,
      finishing_name: activeFinishing?.name ?? finishingCode,
      color_tone: colorTone,
      addons: estimate.resolvedAddons,
      sheets_estimate: estimate.plywoodSheets,
      hpl_sheets_estimate: estimate.hplSheets,
      unit_cost: estimate.unitCost,
      unit_sell: estimate.unitSell,
      total_cost: estimate.totalCost,
      total_sell: estimate.totalSell,
      margin_percent: estimate.actualMarginPercent,
      specs: estimate.specs,
    };
    setCart((prev) => [...prev, item]);
    if (!projectTitle) {
      setProjectTitle(`Paket Custom ${item.name}`);
    }
  };

  const cartTotals = useMemo(() => {
    const subtotalCost = cart.reduce((s, i) => s + i.total_cost, 0);
    const subtotalSell = cart.reduce((s, i) => s + i.total_sell, 0);
    const totalSheets = cart.reduce((s, i) => s + i.sheets_estimate, 0);
    const totalHpl = cart.reduce((s, i) => s + i.hpl_sheets_estimate, 0);
    const afterDiscount = Math.max(0, subtotalSell - discountAmount);
    const grandTotal = Math.round(afterDiscount + (afterDiscount * taxPercent) / 100);
    const profit = grandTotal - subtotalCost;
    const margin = grandTotal > 0 ? Number(((profit / grandTotal) * 100).toFixed(1)) : 0;
    return { subtotalCost, subtotalSell, grandTotal, profit, margin, totalSheets, totalHpl };
  }, [cart, discountAmount, taxPercent]);

  const handleCopyWhatsApp = () => {
    const biz = settings?.business_name || "FamilyFurnish Studio";
    const itemsToQuote =
      cart.length > 0
        ? cart
        : [
            {
              name,
              length_cm: lengthCm,
              height_cm: heightCm,
              depth_cm: depthCm,
              quantity,
              material_name: activeMaterial?.name ?? materialCode,
              finishing_name: activeFinishing?.name ?? finishingCode,
              color_tone: colorTone,
              total_sell: estimate.totalSell,
            },
          ];

    const totalVal = cart.length > 0 ? cartTotals.grandTotal : estimate.totalSell;
    const lines = [
      `*ESTIMASI PENAWARAN MEBEL CUSTOM — ${biz.toUpperCase()}*`,
      customerName ? `Kepada Yth: ${customerName}` : "",
      `Tanggal: ${todayISO()}`,
      `─────────────────────`,
      ...itemsToQuote.map(
        (it, idx) =>
          `${idx + 1}. *${it.name}* (${it.quantity} unit)\n` +
          `   • Ukuran: ${it.length_cm} × ${it.height_cm} × ${it.depth_cm} cm\n` +
          `   • Bahan: ${it.material_name}\n` +
          `   • Finishing: ${it.finishing_name} (${it.color_tone})\n` +
          `   • Estimasi: *${formatIDR(it.total_sell)}*`
      ),
      `─────────────────────`,
      discountAmount > 0 && cart.length > 0 ? `Diskon: -${formatIDR(discountAmount)}` : "",
      `*TOTAL ESTIMASI: ${formatIDR(totalVal)}*`,
      `Skema Pembayaran: DP ${settings?.default_dp_percent ?? 50}% | Termin 2 ${settings?.default_termin2_percent ?? 30}% | Pelunasan ${settings?.default_pelunasan_percent ?? 20}%`,
      `\nTerima kasih telah mempercayakan interior Anda kepada ${biz}.`,
    ].filter(Boolean);

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 2500);
  };

  const handleSaveProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError("");

    const finalItems =
      cart.length > 0
        ? cart
        : [
            {
              tempId: "single",
              name: name.trim() || "Furniture Custom",
              furniture_type: furnitureType,
              pricing_mode: pricingMode,
              length_cm: lengthCm,
              height_cm: heightCm,
              depth_cm: depthCm,
              quantity,
              volume_metric: estimate.volumeMetric,
              material_code: materialCode,
              material_name: activeMaterial?.name ?? materialCode,
              finishing_code: finishingCode,
              finishing_name: activeFinishing?.name ?? finishingCode,
              color_tone: colorTone,
              addons: estimate.resolvedAddons,
              sheets_estimate: estimate.plywoodSheets,
              hpl_sheets_estimate: estimate.hplSheets,
              unit_cost: estimate.unitCost,
              unit_sell: estimate.unitSell,
              total_cost: estimate.totalCost,
              total_sell: estimate.totalSell,
              margin_percent: estimate.actualMarginPercent,
              specs: estimate.specs,
            },
          ];

    if (!customerName.trim()) {
      setSaveError("Masukkan nama customer terlebih dahulu.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: projectTitle.trim() || `Custom ${finalItems[0].name} — ${customerName}`,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_address: customerAddress.trim(),
          status: "diajukan",
          priority: "normal",
          proposal_date: todayISO(),
          target_date: targetDate,
          discount_amount: cart.length > 0 ? discountAmount : 0,
          tax_percent: cart.length > 0 ? taxPercent : 0,
          dp_percent: settings?.default_dp_percent ?? 50,
          termin2_percent: settings?.default_termin2_percent ?? 30,
          pelunasan_percent: settings?.default_pelunasan_percent ?? 20,
          notes: projectNotes.trim(),
          items: finalItems.map(({ tempId: _drop, ...rest }) => rest),
          render_ids: attachedRenders.map((r) => r.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Gagal menyimpan pengajuan.");
      } else {
        router.push(`/pengajuan/${data.project.id}`);
      }
    } catch {
      setSaveError("Terjadi gangguan jaringan saat menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-96 bg-white/80 rounded-2xl animate-pulse border border-[#E6DFD4]" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#241D19] text-[#F2CA9B] text-[11px] font-semibold mb-2">
            <Sparkles className="w-3 h-3" />
            Kalkulator RAB Presisi + AI 3D Visualizer
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1916]">
            Kalkulator Mebel Custom & AI 3D
          </h1>
          <p className="text-sm text-[#685F57] mt-1">
            Hitung HPP, kebutuhan lembar multipleks/HPL, margin laba, dan generate visual 3D langsung dari ukuran customer.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyWhatsApp}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#DDD4C7] text-xs font-semibold text-[#1E1916] transition cursor-pointer self-start sm:self-auto"
        >
          {copiedWa ? <Check className="w-4 h-4 text-[#265C4B]" /> : <Copy className="w-4 h-4 text-[#9A5B32]" />}
          <span>{copiedWa ? "Teks WhatsApp Tersalin!" : "Salin Penawaran WA"}</span>
        </button>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: CONFIGURATOR */}
        <div className="xl:col-span-6 space-y-5">
          {/* 1. Furniture Type Selector */}
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1E1916]">
                1. Pilih Tipe Furniture Custom
              </h2>
              <span className="text-[11px] font-mono text-[#7D4724] bg-[#F7EDE5] px-2 py-0.5 rounded-md">
                {pricingMode === "linear" ? "Meter Lari (m')" : pricingMode === "area" ? "Meter Persegi (m²)" : "Per Unit"}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FURNITURE_PRESETS.map((p) => {
                const active = furnitureType === p.type;
                return (
                  <button
                    key={p.type}
                    type="button"
                    onClick={() => applyPreset(p.type)}
                    className={cn(
                      "text-left p-2.5 rounded-xl border transition cursor-pointer",
                      active
                        ? "bg-[#241D19] text-white border-[#241D19] shadow-xs"
                        : "bg-[#FAF8F4] hover:bg-[#F2ECE3] text-[#1E1916] border-[#E8E0D5]"
                    )}
                  >
                    <div className="text-xs font-bold leading-snug">{p.shortLabel}</div>
                    <div
                      className={cn(
                        "text-[10px] mt-0.5",
                        active ? "text-[#D9C7B7]" : "text-[#7A7168]"
                      )}
                    >
                      {p.lengthCm}×{p.heightCm}×{p.depthCm} cm
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Nama Item Penawaran
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-sm font-medium focus:outline-none focus:border-[#9A5B32]"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Metode Hitung
                </label>
                <select
                  value={pricingMode}
                  onChange={(e) => setPricingMode(e.target.value as PricingMode)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-sm font-medium focus:outline-none focus:border-[#9A5B32]"
                >
                  <option value="linear">Per Meter Lari (m&apos;)</option>
                  <option value="area">Per Meter Persegi (m²)</option>
                  <option value="unit">Per Unit Custom</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2. Dimensions Sliders */}
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1E1916]">
                2. Ukuran Custom Presisi (cm)
              </h2>
              <span className="font-mono text-xs font-semibold text-[#265C4B] bg-[#E9F4F0] px-2.5 py-0.5 rounded-lg">
                Volume: {formatNumber(estimate.volumeMetric, 2)} {estimate.metricUnit}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Panjang */}
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#ECE4D8]">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#5E544C]">Panjang (P)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={30}
                      max={900}
                      value={lengthCm}
                      onChange={(e) => setLengthCm(Math.max(30, Number(e.target.value) || 30))}
                      className="w-16 text-right font-mono text-xs font-bold bg-white border border-[#DDD4C7] rounded-lg px-1.5 py-1"
                    />
                    <span className="text-[11px] text-[#7A7168]">cm</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={40}
                  max={600}
                  step={5}
                  value={Math.min(600, lengthCm)}
                  onChange={(e) => setLengthCm(Number(e.target.value))}
                  className="w-full accent-[#9A5B32]"
                />
              </div>

              {/* Tinggi */}
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#ECE4D8]">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#5E544C]">Tinggi (T)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={20}
                      max={400}
                      value={heightCm}
                      onChange={(e) => setHeightCm(Math.max(20, Number(e.target.value) || 20))}
                      className="w-16 text-right font-mono text-xs font-bold bg-white border border-[#DDD4C7] rounded-lg px-1.5 py-1"
                    />
                    <span className="text-[11px] text-[#7A7168]">cm</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={30}
                  max={320}
                  step={5}
                  value={Math.min(320, heightCm)}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="w-full accent-[#9A5B32]"
                />
              </div>

              {/* Dalam */}
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#ECE4D8]">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#5E544C]">Dalam / Lebar (D)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={5}
                      max={250}
                      value={depthCm}
                      onChange={(e) => setDepthCm(Math.max(5, Number(e.target.value) || 5))}
                      className="w-16 text-right font-mono text-xs font-bold bg-white border border-[#DDD4C7] rounded-lg px-1.5 py-1"
                    />
                    <span className="text-[11px] text-[#7A7168]">cm</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={10}
                  max={220}
                  step={2}
                  value={Math.min(220, depthCm)}
                  onChange={(e) => setDepthCm(Number(e.target.value))}
                  className="w-full accent-[#9A5B32]"
                />
              </div>
            </div>

            {/* Doors, Drawers, Shelves, Qty */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {[
                { label: "Jml Pintu", val: doors, set: setDoors, min: 0, max: 12 },
                { label: "Jml Laci", val: drawers, set: setDrawers, min: 0, max: 12 },
                { label: "Ambalan", val: shelves, set: setShelves, min: 0, max: 16 },
                { label: "Qty Unit", val: quantity, set: setQuantity, min: 1, max: 50 },
              ].map((ctrl) => (
                <div
                  key={ctrl.label}
                  className="flex flex-col items-center justify-between p-2.5 rounded-xl border border-[#E6DFD4] bg-white"
                >
                  <span className="text-[11px] font-semibold text-[#685F57] mb-1.5">
                    {ctrl.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => ctrl.set(Math.max(ctrl.min, ctrl.val - 1))}
                      className="w-7 h-7 rounded-lg bg-[#F3EDE5] hover:bg-[#E7DDD0] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono font-bold text-sm w-6 text-center">
                      {ctrl.val}
                    </span>
                    <button
                      type="button"
                      onClick={() => ctrl.set(Math.min(ctrl.max, ctrl.val + 1))}
                      className="w-7 h-7 rounded-lg bg-[#F3EDE5] hover:bg-[#E7DDD0] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Material, Finishing, Color Tone & Complexity */}
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[#1E1916]">
              3. Material, Finishing & Warna
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Material Rangka Utama
                </label>
                <select
                  value={materialCode}
                  onChange={(e) => setMaterialCode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm font-medium focus:outline-none focus:border-[#9A5B32]"
                >
                  {materialsList.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name} ({formatIDR(m.cost_price)}/{m.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Finishing Permukaan
                </label>
                <select
                  value={finishingCode}
                  onChange={(e) => setFinishingCode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm font-medium focus:outline-none focus:border-[#9A5B32]"
                >
                  {finishingsList.map((f) => (
                    <option key={f.code} value={f.code}>
                      {f.name} ({formatIDR(f.cost_price)}/{f.unit})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Color Swatches */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-2">
                Tone Warna Visual 3D: <span className="text-[#1E1916]">{colorTone}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {COLOR_TONES.map((c) => {
                  const selected = colorTone === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setColorTone(c.name);
                        setColorHex(c.hex);
                      }}
                      className={cn(
                        "flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer",
                        selected
                          ? "border-[#9A5B32] bg-[#F7EDE5] text-[#1E1916] ring-1 ring-[#9A5B32]"
                          : "border-[#E6DFD4] bg-white hover:bg-[#FAF8F4] text-[#5E544C]"
                      )}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Feature Toggles & Complexity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1.5">
                  Tingkat Kerumitan Desain
                </label>
                <div className="grid grid-cols-3 gap-1.5 bg-[#F3EDE5] p-1 rounded-xl">
                  {(["standar", "menengah", "kompleks"] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setComplexity(lvl)}
                      className={cn(
                        "py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer",
                        complexity === lvl
                          ? "bg-[#241D19] text-white"
                          : "text-[#685F57] hover:text-[#1E1916]"
                      )}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1.5">
                  Target Margin Profit: <span className="font-mono text-[#265C4B]">{marginPercent}%</span>
                </label>
                <input
                  type="range"
                  min={15}
                  max={65}
                  step={1}
                  value={marginPercent}
                  onChange={(e) => setMarginPercent(Number(e.target.value))}
                  className="w-full accent-[#265C4B] mt-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { label: "Lampu LED Strip 3000K", active: includeLed, toggle: () => setIncludeLed((v) => !v) },
                { label: "Kaca / Cermin Pintu", active: includeMirror, toggle: () => setIncludeMirror((v) => !v) },
                { label: "Termasuk Kirim & Pasang", active: includeInstallation, toggle: () => setIncludeInstallation((v) => !v) },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={t.toggle}
                  className={cn(
                    "px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer",
                    t.active
                      ? "bg-[#E9F4F0] border-[#A7D4C3] text-[#1F4A3B]"
                      : "bg-[#FAF8F4] border-[#E6DFD4] text-[#7A7168]"
                  )}
                >
                  <span
                    className={cn(
                      "w-3.5 h-3.5 rounded flex items-center justify-center border",
                      t.active ? "bg-[#265C4B] border-[#265C4B] text-white" : "border-[#C7BDB1]"
                    )}
                  >
                    {t.active && <Check className="w-2.5 h-2.5" />}
                  </span>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Addons / Hardware Khusus */}
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#1E1916]">
              4. Aksesoris & Top Table Tambahan (Opsional)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {addonsList.map((a) => {
                const q = addonQtys[a.code] ?? 0;
                return (
                  <div
                    key={a.code}
                    className={cn(
                      "p-3 rounded-xl border flex items-center justify-between gap-2 transition",
                      q > 0
                        ? "border-[#9A5B32] bg-[#FAF3EC]"
                        : "border-[#ECE4D8] bg-[#FAF8F4]"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1E1916] leading-snug">
                        {a.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#685F57] mt-0.5">
                        {formatIDR(a.sell_price)} / {a.unit}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setAddonQtys((prev) => ({
                            ...prev,
                            [a.code]: Math.max(0, (prev[a.code] ?? 0) - (a.unit === "unit" ? 1 : 0.5)),
                          }))
                        }
                        className="w-7 h-7 rounded-lg bg-white border border-[#DDD4C7] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono text-xs font-bold w-8 text-center">
                        {q}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAddonQtys((prev) => ({
                            ...prev,
                            [a.code]: Number(((prev[a.code] ?? 0) + (a.unit === "unit" ? 1 : 0.5)).toFixed(1)),
                          }))
                        }
                        className="w-7 h-7 rounded-lg bg-[#241D19] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: 3D AI STUDIO + PRICING + PROPOSAL CART */}
        <div className="xl:col-span-6 space-y-5 xl:sticky xl:top-6">
          {/* Interactive 3D & Generative AI Studio */}
          <Furniture3DStudio
            name={name}
            furnitureType={furnitureType}
            lengthCm={lengthCm}
            heightCm={heightCm}
            depthCm={depthCm}
            materialName={activeMaterial?.name ?? materialCode}
            finishingName={activeFinishing?.name ?? finishingCode}
            colorTone={colorTone}
            colorHex={colorHex}
            doors={doors}
            drawers={drawers}
            shelves={shelves}
            includeLed={includeLed}
            includeMirror={includeMirror}
            addons={estimate.resolvedAddons.map((a) => `${a.name} (${a.qty} ${a.unit})`)}
            onRenderSaved={(id, preview) =>
              setAttachedRenders((prev) => [...prev, { id, preview }])
            }
          />

          {/* Live RAB & Profit Calculation Summary */}
          <div className="bg-[#241D19] text-white rounded-2xl p-5 shadow-lg shadow-stone-900/10 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#C7B9AC] font-semibold">
                  Estimasi Harga Jual Customer ({quantity} unit)
                </div>
                <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white mt-0.5">
                  {formatIDR(estimate.totalSell)}
                </div>
                <div className="text-xs text-[#D5C6B8] mt-1">
                  Satuan: <span className="font-mono">{formatIDR(estimate.unitSell)}</span> •{" "}
                  {formatNumber(estimate.volumeMetric, 2)} {estimate.metricUnit}
                </div>
              </div>

              <div className="bg-white/10 rounded-xl px-3.5 py-2.5 text-right">
                <div className="text-[10px] uppercase tracking-wider text-[#D6C5B3]">
                  Est. Laba Bersih
                </div>
                <div className="font-mono tabular-nums text-base font-bold text-emerald-300">
                  {formatIDR(estimate.estimatedProfit)}
                </div>
                <div className="text-[11px] text-emerald-200/90 font-mono">
                  Margin {estimate.actualMarginPercent}%
                </div>
              </div>
            </div>

            {/* Workshop Sheet Estimation & Cost Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/10 text-xs">
              <div className="bg-white/[0.06] rounded-xl p-2.5">
                <div className="text-[10px] text-[#BFB2A6]">Total Modal (HPP)</div>
                <div className="font-mono font-bold text-amber-200 mt-0.5">
                  {formatIDR(estimate.totalCost)}
                </div>
              </div>
              <div className="bg-white/[0.06] rounded-xl p-2.5">
                <div className="text-[10px] text-[#BFB2A6]">Est. Multipleks</div>
                <div className="font-mono font-bold text-white mt-0.5 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-[#E8B78C]" />
                  {estimate.plywoodSheets} lbr
                </div>
              </div>
              <div className="bg-white/[0.06] rounded-xl p-2.5">
                <div className="text-[10px] text-[#BFB2A6]">Est. Lembar HPL</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  {estimate.hplSheets} lbr
                </div>
              </div>
              <div className="bg-white/[0.06] rounded-xl p-2.5">
                <div className="text-[10px] text-[#BFB2A6]">Upah & Pasang</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  {formatIDR((estimate.laborCost + estimate.installationCost) * quantity)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#CFC3B7]">
              <span>Bahan: {formatIDR(estimate.materialCost * quantity)}</span>
              <span>Finish: {formatIDR(estimate.finishingCost * quantity)}</span>
              <span>Hardware: {formatIDR(estimate.hardwareCost * quantity)}</span>
              <span>Add-ons: {formatIDR(estimate.addonsCost * quantity)}</span>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              className="w-full py-3 px-4 rounded-xl bg-[#C68553] hover:bg-[#B27140] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Tambahkan ke Daftar Pengajuan ({cart.length})</span>
            </button>
          </div>

          {/* Multi-Item Quotation Cart + Customer Save Form */}
          <form
            onSubmit={handleSaveProposal}
            className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1E1916] flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#9A5B32]" />
                Simpan Menjadi Pengajuan & Perencanaan RAB
              </h2>
              {cart.length > 0 && (
                <span className="text-xs font-mono font-semibold text-[#265C4B]">
                  {cart.length} item di keranjang
                </span>
              )}
            </div>

            {cart.length > 0 && (
              <div className="space-y-2">
                {cart.map((it) => (
                  <div
                    key={it.tempId}
                    className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E8E0D5] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1E1916] truncate">
                        {it.name} ({it.quantity}×)
                      </div>
                      <div className="text-[11px] text-[#685F57]">
                        {it.length_cm}×{it.height_cm}×{it.depth_cm} cm • {it.color_tone} • HPP{" "}
                        {formatIDR(it.total_cost)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-bold text-[#1E1916]">
                        {formatIDR(it.total_sell)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCart((p) => p.filter((x) => x.tempId !== it.tempId))}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#685F57] mb-1">
                      Diskon Khusus (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#685F57] mb-1">
                      PPN (%) Opsional
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      step={0.5}
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#EFF7F3] border border-[#CBE5D8] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-[#265C4B] font-semibold">Total Kontrak:</span>{" "}
                    <span className="font-mono font-bold text-sm text-[#1E1916]">
                      {formatIDR(cartTotals.grandTotal)}
                    </span>
                  </div>
                  <div className="text-[#265C4B] font-mono font-semibold">
                    Est. Profit {formatIDR(cartTotals.profit)} ({cartTotals.margin}%)
                  </div>
                </div>
              </div>
            )}

            {attachedRenders.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto py-1">
                {attachedRenders.map((r) => (
                  <div key={r.id} className="relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={r.preview}
                      alt="Lampiran 3D"
                      className="w-16 h-12 object-cover rounded-lg border border-[#DDD4C7]"
                    />
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#265C4B] text-white text-[9px] flex items-center justify-center font-bold">
                      3D
                    </span>
                  </div>
                ))}
                <span className="text-[11px] text-[#265C4B] font-medium">
                  {attachedRenders.length} visual 3D akan dilampirkan otomatis!
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Judul Pengajuan / Proyek
                </label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder={`Contoh: Paket ${name} Minimalis`}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm focus:outline-none focus:border-[#9A5B32]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Nama Customer *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ibu / Bpk. …"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm focus:outline-none focus:border-[#9A5B32]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  No. WhatsApp
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm focus:outline-none focus:border-[#9A5B32]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Alamat Pemasangan
                </label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Perumahan / Cluster / Kota"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm focus:outline-none focus:border-[#9A5B32]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Target Selesai / Pasang
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm focus:outline-none focus:border-[#9A5B32]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
                  Catatan Produksi / Permintaan Khusus
                </label>
                <textarea
                  rows={2}
                  value={projectNotes}
                  onChange={(e) => setProjectNotes(e.target.value)}
                  placeholder="Catatan tambahan survey, permintaan warna handle, akses angkut…"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm focus:outline-none focus:border-[#9A5B32]"
                />
              </div>
            </div>

            {saveError && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {saveError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 px-4 rounded-xl bg-[#265C4B] hover:bg-[#1E4B3D] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {saving
                  ? "Menyimpan ke Database…"
                  : cart.length > 0
                    ? `Simpan ${cart.length} Item ke Pengajuan & RAB`
                    : "Simpan Item Ini ke Pengajuan & RAB"}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
