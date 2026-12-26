"use client";

import React, { useEffect, useState } from "react";
import { Armchair, ArrowRight, Lock, ShieldCheck } from "lucide-react";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<"checking" | "locked" | "open">("checking");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d: { enabled?: boolean; authenticated?: boolean }) => {
        if (d.enabled && !d.authenticated) {
          setStatus("locked");
        } else {
          setStatus("open");
        }
      })
      .catch(() => setStatus("open"));
  }, []);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Kata sandi tidak sesuai");
      } else {
        setStatus("open");
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F5F0]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#241D19] text-[#E8C8A9] flex items-center justify-center animate-pulse">
            <Armchair className="w-5 h-5" />
          </div>
          <p className="text-sm text-[#685F57] font-medium">Memuat FamilyFurnish Studio…</p>
        </div>
      </div>
    );
  }

  if (status === "locked") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#F7F5F0] relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-40 bg-[radial-gradient(circle_at_20%_20%,#DFCBB5_0%,transparent_45%),radial-gradient(circle_at_85%_80%,#D9E5DF_0%,transparent_45%)]" />
        <div className="relative w-full max-w-md bg-white border border-[#E6DFD4] rounded-3xl shadow-xl shadow-stone-900/5 p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#241D19] text-[#E8C8A9] flex items-center justify-center shadow-sm">
              <Armchair className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold text-[#1E1916]">
                FamilyFurnish Studio
              </h1>
              <p className="text-xs text-[#685F57]">Ruang Kerja Pribadi & Manajemen Keuangan</p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F7F5F0] border border-[#E6DFD4] p-4 mb-6 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#265C4B] shrink-0 mt-0.5" />
            <p className="text-xs text-[#595149] leading-relaxed">
              Akses website ini dilindungi kata sandi pribadi (`APP_PASSWORD`). Masukkan kata sandi
              untuk membuka data keuangan dan pengajuan proyek Anda.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#685F57] mb-1.5">
                Kata Sandi / PIN Akses
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8C8278] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi pribadi…"
                  required
                  autoFocus
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#9A5B32]/30 focus:border-[#9A5B32]"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-[#B54534] bg-[#FDEEEB] border border-[#F5C6BD] rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#241D19] hover:bg-[#382E28] text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <span>{submitting ? "Memverifikasi…" : "Buka Studio"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
