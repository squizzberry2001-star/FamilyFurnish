"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cn, formatIDR } from "@/lib/format";
import type { MaterialCategory, MaterialItem, WorkshopSettings } from "@/types";

interface SystemInfo {
  dbMode: string;
  authEnabled: boolean;
  cloudflareConfigured: boolean;
  ai: {
    hasGemini: boolean;
    hasCloudflareAI: boolean;
    hasOpenAI: boolean;
    geminiKeySource: string;
    geminiModel: string;
    activeProvider: string;
  };
}

export default function PengaturanPage() {
  const [activeTab, setActiveTab] = useState<"katalog" | "profil" | "database" | "ai">("katalog");
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [settings, setSettings] = useState<WorkshopSettings | null>(null);
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  // Add new material form
  const [newMat, setNewMat] = useState({
    category: "material" as MaterialCategory,
    code: "",
    name: "",
    unit: "m'/m²",
    cost_price: 500000,
    sell_price: 800000,
    description: "",
  });

  // AI settings form
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash-image");
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingDb, setTestingDb] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [mRes, sRes] = await Promise.all([
        fetch("/api/materials?all=1").then((r) => r.json()),
        fetch("/api/settings").then((r) => r.json()),
      ]);
      if (Array.isArray(mRes.materials)) setMaterials(mRes.materials);
      if (sRes.settings) setSettings(sRes.settings);
      if (sRes.system) {
        setSystem(sRes.system);
        setGeminiModel(sRes.system.ai?.geminiModel || "gemini-2.5-flash-image");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    if (typeof window !== "undefined") {
      if (window.location.hash === "#database") setActiveTab("database");
      if (window.location.hash === "#ai") setActiveTab("ai");
    }
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleSaveMaterial = async (item: MaterialItem) => {
    const res = await fetch("/api/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    });
    if (res.ok) flashNotice(`Harga "${item.name}" berhasil diperbarui.`);
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newMat),
    });
    if (res.ok) {
      setNewMat({
        category: "material",
        code: "",
        name: "",
        unit: "m'/m²",
        cost_price: 500000,
        sell_price: 800000,
        description: "",
      });
      await loadAll();
      flashNotice("Item katalog baru ditambahkan.");
    }
  };

  const handleDeleteMaterial = async (id: string) => {
    if (!window.confirm("Hapus item ini dari katalog?")) return;
    await fetch(`/api/materials?id=${id}`, { method: "DELETE" });
    setMaterials((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) flashNotice("Profil bengkel & pengaturan penawaran tersimpan!");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload: Record<string, string> = { geminiImageModel: geminiModel };
      if (geminiKeyInput.trim()) payload.geminiApiKey = geminiKeyInput.trim();
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setGeminiKeyInput("");
        await loadAll();
        flashNotice("Konfigurasi AI 3D Gemini tersimpan!");
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleInitDb = async (seedSample = false) => {
    setTestingDb(true);
    try {
      const res = await fetch("/api/db/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seedSample }),
      });
      const data = await res.json();
      if (data.ok) {
        flashNotice(
          `Database (${data.dbMode}) terhubung sehat & skema tabel terverifikasi!`
        );
        await loadAll();
      } else {
        flashNotice(`Error DB: ${data.error}`);
      }
    } finally {
      setTestingDb(false);
    }
  };

  if (loading) {
    return <div className="h-96 bg-white/80 rounded-2xl animate-pulse border border-[#E6DFD4]" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1916]">
          Katalog Harga, Cloudflare D1 & AI Studio
        </h1>
        <p className="text-sm text-[#685F57] mt-1">
          Kelola harga dasar material untuk kalkulator, profil penawaran PDF, koneksi Cloudflare D1, dan API AI 3D.
        </p>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-[#E9F4F0] border border-[#B8DEC9] text-[#1F4A3B] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: "katalog", label: "Master Harga Bahan" },
          { id: "profil", label: "Profil Workshop & Bank" },
          { id: "database", label: "Cloudflare D1 & Vercel" },
          { id: "ai", label: "AI 3D & Keamanan" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer",
              activeTab === t.id
                ? "bg-[#241D19] text-white"
                : "bg-white border border-[#E6DFD4] text-[#5E544C] hover:bg-[#FAF7F2]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MASTER HARGA BAHAN */}
      {activeTab === "katalog" && (
        <div className="space-y-5">
          {/* Add Material Form */}
          <form
            onSubmit={handleCreateMaterial}
            className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-3"
          >
            <h2 className="text-sm font-bold text-[#1E1916] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#9A5B32]" /> Tambah Material / Finishing / Aksesoris Baru
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
              <select
                value={newMat.category}
                onChange={(e) =>
                  setNewMat({ ...newMat, category: e.target.value as MaterialCategory })
                }
                className="px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7]"
              >
                <option value="material">Material Utama</option>
                <option value="finishing">Finishing</option>
                <option value="hardware">Aksesoris / Add-on</option>
                <option value="service">Jasa</option>
              </select>
              <input
                type="text"
                required
                placeholder="Kode (cth: MAT-TEAK)"
                value={newMat.code}
                onChange={(e) => setNewMat({ ...newMat, code: e.target.value })}
                className="px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] font-mono"
              />
              <input
                type="text"
                required
                placeholder="Nama Material / Item"
                value={newMat.name}
                onChange={(e) => setNewMat({ ...newMat, name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] lg:col-span-2"
              />
              <input
                type="number"
                required
                placeholder="HPP Modal"
                value={newMat.cost_price}
                onChange={(e) =>
                  setNewMat({ ...newMat, cost_price: Number(e.target.value) || 0 })
                }
                className="px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] font-mono"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#9A5B32] hover:bg-[#7F4A26] text-white font-bold cursor-pointer"
              >
                Tambah
              </button>
            </div>
          </form>

          {/* Editable Catalog Table */}
          <div className="bg-white border border-[#E6DFD4] rounded-2xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E6DFD4] text-[11px] font-bold uppercase tracking-wider text-[#685F57]">
                    <th className="py-3 px-4">Kode & Kategori</th>
                    <th className="py-3 px-4">Nama Item</th>
                    <th className="py-3 px-4">Satuan</th>
                    <th className="py-3 px-4">Harga Modal (HPP)</th>
                    <th className="py-3 px-4">Harga Jual Std</th>
                    <th className="py-3 px-4 text-right">Simpan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE1] text-xs">
                  {materials.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-mono font-bold text-[#7D4724]">{m.code}</div>
                        <div className="text-[10px] uppercase text-[#8C8278]">{m.category}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <input
                          type="text"
                          value={m.name}
                          onChange={(e) =>
                            setMaterials((prev) =>
                              prev.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x))
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-[#DDD4C7] focus:border-[#9A5B32] focus:outline-none font-medium"
                        />
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#685F57]">{m.unit}</td>
                      <td className="py-2.5 px-4">
                        <input
                          type="number"
                          value={m.cost_price}
                          onChange={(e) =>
                            setMaterials((prev) =>
                              prev.map((x) =>
                                x.id === m.id ? { ...x, cost_price: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          className="w-32 px-2.5 py-1.5 rounded-lg border border-[#DDD4C7] font-mono text-right"
                        />
                      </td>
                      <td className="py-2.5 px-4">
                        <input
                          type="number"
                          value={m.sell_price}
                          onChange={(e) =>
                            setMaterials((prev) =>
                              prev.map((x) =>
                                x.id === m.id ? { ...x, sell_price: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          className="w-32 px-2.5 py-1.5 rounded-lg border border-[#DDD4C7] font-mono text-right"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSaveMaterial(m)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#265C4B] text-white font-semibold mr-1.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMaterial(m.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 bg-[#FAF8F4] border-t border-[#E6DFD4] text-[11px] text-[#685F57]">
              Catatan: Harga Modal (HPP) seperti {formatIDR(materials[0]?.cost_price ?? 680000)} langsung digunakan oleh Kalkulator Mebel Custom secara otomatis.
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROFIL WORKSHOP */}
      {activeTab === "profil" && settings && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#E6DFD4] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 text-xs max-w-3xl"
        >
          <h2 className="text-sm font-bold text-[#1E1916]">
            Identitas Workshop, Rekening & Default Penawaran
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">Nama Usaha / Studio</label>
              <input
                type="text"
                value={settings.business_name}
                onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">Tagline</label>
              <input
                type="text"
                value={settings.tagline}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">No. WhatsApp / Telepon</label>
              <input
                type="text"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">Email</label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#685F57] mb-1">Alamat Workshop</label>
              <input
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">Nama Bank</label>
              <input
                type="text"
                value={settings.bank_name}
                onChange={(e) => setSettings({ ...settings, bank_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">No. Rekening</label>
              <input
                type="text"
                value={settings.bank_account_no}
                onChange={(e) => setSettings({ ...settings, bank_account_no: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">Atas Nama Rekening</label>
              <input
                type="text"
                value={settings.bank_account_holder}
                onChange={(e) => setSettings({ ...settings, bank_account_holder: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#685F57] mb-1">Default Margin Kalkulator (%)</label>
              <input
                type="number"
                value={settings.default_margin_percent}
                onChange={(e) =>
                  setSettings({ ...settings, default_margin_percent: Number(e.target.value) || 35 })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#685F57] mb-1">
                Syarat & Ketentuan (Tampil di Cetak Penawaran PDF)
              </label>
              <textarea
                rows={4}
                value={settings.quotation_notes}
                onChange={(e) => setSettings({ ...settings, quotation_notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2.5 rounded-xl bg-[#241D19] hover:bg-[#3A2F28] text-white font-bold flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4 text-[#E8B78C]" />
            <span>{savingSettings ? "Menyimpan…" : "Simpan Pengaturan"}</span>
          </button>
        </form>
      )}

      {/* TAB 3: CLOUDFLARE D1 & VERCEL */}
      {activeTab === "database" && system && (
        <div id="database" className="space-y-5 max-w-3xl">
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-11 h-11 rounded-2xl flex items-center justify-center",
                    system.cloudflareConfigured
                      ? "bg-[#E9F4F0] text-[#265C4B]"
                      : "bg-amber-50 text-amber-700"
                  )}
                >
                  {system.cloudflareConfigured ? (
                    <Cloud className="w-5 h-5" />
                  ) : (
                    <Database className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#1E1916]">
                    Status Koneksi Database:{" "}
                    <span className="font-mono text-[#9A5B32]">{system.dbMode}</span>
                  </h2>
                  <p className="text-xs text-[#685F57]">
                    {system.cloudflareConfigured
                      ? "Terhubung langsung ke Cloudflare D1!"
                      : "Berjalan dengan SQLite lokal otomatis. Masukkan Env Cloudflare D1 di Vercel untuk penyimpanan cloud permanen."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleInitDb(false)}
                disabled={testingDb}
                className="px-3.5 py-2 rounded-xl bg-[#241D19] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {testingDb ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Tes & Migrasi Tabel</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#241D19] text-[#EFE9E1] text-xs font-mono space-y-2 overflow-x-auto">
              <div className="text-[#E8B78C] font-bold">
                # Langkah Setup Cloudflare D1 di Vercel Environment Variables:
              </div>
              <div>1. Buat database D1 di Cloudflare Dashboard → Workers & Pages → D1 SQL Database</div>
              <div>   (nama: familyfurnish-db) lalu salin Database ID & Account ID Anda.</div>
              <div>2. Buat API Token (My Profile → API Tokens → Custom Token → Account: D1 Edit).</div>
              <div>3. Tambahkan 3 variabel berikut di Vercel Project Settings → Environment Variables:</div>
              <pre className="p-3 rounded-lg bg-black/40 text-emerald-300 mt-2">
{`CLOUDFLARE_ACCOUNT_ID=xxxxxxxxxxxx
CLOUDFLARE_DATABASE_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
CLOUDFLARE_API_TOKEN=xxxxxxxxxxxx`}
              </pre>
              <div className="text-[#C7B9AC]">
                * Skema tabel (cloudflare/schema.sql) otomatis dibuat saat website pertama kali dibuka!
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AI 3D & SECURITY */}
      {activeTab === "ai" && system && (
        <div id="ai" className="space-y-5 max-w-3xl">
          <form
            onSubmit={handleSaveAiConfig}
            className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-4 text-xs"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#241D19] text-[#F2CA9B] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#1E1916]">
                  Konfigurasi AI 3D Photorealistic Render (Cloudflare FLUX.1 & Google Gemini)
                </h2>
                <p className="text-xs text-[#685F57]">
                  Mesin aktif saat ini:{" "}
                  <span
                    className={
                      system.ai.hasGemini || system.ai.hasCloudflareAI || system.ai.hasOpenAI
                        ? "text-[#265C4B] font-bold"
                        : "text-amber-700 font-bold"
                    }
                  >
                    {system.ai.activeProvider}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-[#685F57] mb-1">
                  Gemini API Key (Opsional jika belum diset di Vercel Env)
                </label>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy… (kosongkan jika tidak ingin mengubah)"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#685F57] mb-1">Model Gambar AI</label>
                <select
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] font-mono"
                >
                  <option value="gemini-2.5-flash-image">gemini-2.5-flash-image (Nano Banana)</option>
                  <option value="imagen-3.0-generate-002">imagen-3.0-generate-002 (Imagen 3)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2.5 rounded-xl bg-[#9A5B32] hover:bg-[#7F4A26] text-white font-bold flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Pengaturan AI 3D</span>
            </button>
          </form>

          {/* Private Website Lock Info */}
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-sm text-[#1E1916]">
              <Shield className="w-4 h-4 text-[#265C4B]" />
              Kunci Akses Website Pribadi:{" "}
              <span className={system.authEnabled ? "text-[#265C4B]" : "text-amber-700"}>
                {system.authEnabled ? "AKTIF" : "TERBUKA (Mode Preview)"}
              </span>
            </div>
            <p className="text-[#685F57] leading-relaxed">
              Untuk mengunci website pribadi Anda di produksi agar hanya Anda yang dapat membuka
              data keuangan dan proyek, tambahkan variabel <code className="font-mono bg-[#F3EDE5] px-1.5 py-0.5 rounded">APP_PASSWORD</code>{" "}
              dan <code className="font-mono bg-[#F3EDE5] px-1.5 py-0.5 rounded">APP_SESSION_SECRET</code> di Vercel Environment Variables lalu redeploy.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
