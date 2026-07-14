"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Wallet, ArrowUpRight, ArrowDownLeft, PiggyBank,
  Target, TrendingUp, CreditCard, Bot, BarChart3, Calendar,
  Shield, Settings, HelpCircle, Receipt, Search, Download,
  ChevronDown, ChevronUp, Bell, Moon, Sun, Globe,
  Lock, Key, RefreshCw, Trash2, Edit, Plus,
  LogOut, Check, X, AlertTriangle, BookOpen, MessageCircle,
  TrendingDown, PieChart, Clock, Smartphone, User, Save, Palette, Mail, Info,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import api from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TransactionModal } from "@/components/dashboard/transaction-modal";
import { useTransactions, useSummary, useInsights, useGoals, useCreateGoal, useUpdateGoal, useDeleteGoal, useContributeToGoal, useAskAI, useBills, usePayBill, useDeleteBill, useBudgets, useCalendarEvents, type CalendarEvent, useProfile, useUpdateProfile } from "@/services/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useTheme } from "next-themes";

const sections: Record<string, { title: string; desc: string; icon: any }> = {
  income: { title: "Pemasukan", desc: "Kelola semua pemasukan. Lacak gaji, freelance, dan sumber pendapatan lainnya.", icon: ArrowUpRight },
  expense: { title: "Pengeluaran", desc: "Catat dan pantau setiap pengeluaran. Analisis kebiasaan belanja Anda.", icon: ArrowDownLeft },
  transactions: { title: "Transaksi", desc: "Riwayat lengkap semua transaksi pemasukan dan pengeluaran.", icon: Receipt },
  budget: { title: "Budget", desc: "Atur anggaran bulanan per kategori. Pantau progress real-time.", icon: Wallet },
  savings: { title: "Tabungan", desc: "Rencanakan tabungan untuk masa depan.", icon: Target },
  investments: { title: "Investasi", desc: "Pantau portofolio investasi: saham, crypto, emas, reksadana.", icon: TrendingUp },
  bills: { title: "Tagihan", desc: "Kelola tagihan bulanan. Dapatkan pengingat sebelum jatuh tempo.", icon: CreditCard },
  telegram: { title: "Telegram AI", desc: "Hubungkan bot Telegram untuk mencatat transaksi via chat.", icon: Bot },
  reports: { title: "Laporan", desc: "Export laporan keuangan dalam format PDF, Excel, atau CSV.", icon: BarChart3 },
  calendar: { title: "Kalender Keuangan", desc: "Lihat jadwal tagihan, target tabungan, dan transaksi berulang.", icon: Calendar },
  security: { title: "Keamanan", desc: "Atur pengaturan keamanan akun Anda.", icon: Shield },
  settings: { title: "Pengaturan", desc: "Sesuaikan preferensi akun, tema, dan notifikasi.", icon: Settings },
  help: { title: "Bantuan", desc: "Pusat bantuan dan panduan penggunaan WebFinance.", icon: HelpCircle },
};

// ─── SHARED COMPONENTS ──────────────────
function Skeleton({ className }: { className?: string }) {
  return <div className={`rounded-xl bg-muted/50 animate-pulse ${className}`} />;
}

function EmptyState({ icon: Icon, title, desc, action }: { icon: any; title: string; desc: string; action?: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="py-12 sm:py-16 text-center">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-3 sm:mb-4">
          <Icon className="w-6 h-6 sm:w-7 sm:h-7 text-muted-foreground" />
        </div>
        <p className="text-sm sm:text-base font-medium mb-1">{title}</p>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-xs mx-auto">{desc}</p>
        {action && <div className="mt-4">{action}</div>}
      </CardContent>
    </Card>
  );
}

function TxnRow({ tx }: { tx: any }) {
  const isIncome = tx.type === "income";
  const isSaving = tx.type === "saving";
  const cls = isSaving ? "text-purple-500" : isIncome ? "text-green-500" : "text-red-500";
  const bg = isSaving ? "bg-purple-500/10" : isIncome ? "bg-green-500/10" : "bg-red-500/10";
  const sign = isSaving ? "→ " : isIncome ? "+" : "-";
  const Icon = isIncome ? ArrowUpRight : isSaving ? PiggyBank : ArrowDownLeft;
  return (
    <div className="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-accent/30 transition-colors gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
          <Icon className={`w-4 h-4 ${cls}`} />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">{tx.description}</div>
          <div className="text-xs text-muted-foreground">{tx.category_name || "-"} &middot; {formatDate(tx.transaction_date)}</div>
        </div>
      </div>
      <span className={`text-sm font-semibold shrink-0 ml-3 ${cls}`}>{sign}{formatCurrency(tx.amount)}</span>
    </div>
  );
}

// ─── TRANSACTIONS ───────────────────────
function TransactionsView() {
  const { data: txns, isLoading } = useTransactions();
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | "income" | "expense" | "saving">("all");

  const filtered = (txns || []).filter((tx) => {
    if (filterType !== "all" && tx.type !== filterType) return false;
    if (search && !tx.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div>
            <CardTitle className="text-sm sm:text-base">Riwayat Transaksi</CardTitle>
            <CardDescription className="text-xs">{filtered.length} transaksi</CardDescription>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 mt-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <input type="text" placeholder="Cari transaksi..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-border/50 bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:bg-background transition-all" />
          </div>
          <div className="flex gap-1 bg-muted rounded-xl p-0.5 overflow-x-auto">
            {(["all", "income", "expense", "saving"] as const).map((t) => (
              <button key={t} onClick={() => setFilterType(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${filterType === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {t === "all" ? "Semua" : t === "income" ? "Masuk" : t === "saving" ? "Tabung" : "Keluar"}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        {isLoading ? (
          <div className="space-y-2 p-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : filtered.length > 0 ? (
          <div className="divide-y divide-border/50">
            {[...filtered].reverse().map((tx: any) => <TxnRow key={tx.id} tx={tx} />)}
          </div>
        ) : (
          <EmptyState icon={Receipt} title="Belum ada transaksi" desc="Catat transaksi pertama dari dashboard" />
        )}
      </CardContent>
    </Card>
  );
}

// ─── INVESTMENTS ────────────────────────
function InvestmentsView() {
  const types = [
    { name: "Saham", icon: TrendingUp, color: "text-blue-500", bg: "bg-blue-500/10", desc: "Pantau portofolio saham" },
    { name: "Crypto", icon: TrendingDown, color: "text-orange-500", bg: "bg-orange-500/10", desc: "Bitcoin, Ethereum, dll" },
    { name: "Emas", icon: Wallet, color: "text-yellow-500", bg: "bg-yellow-500/10", desc: "Harga emas terkini" },
    { name: "Reksadana", icon: PieChart, color: "text-purple-500", bg: "bg-purple-500/10", desc: "Reksadana pasar uang" },
    { name: "Deposito", icon: PiggyBank, color: "text-green-500", bg: "bg-green-500/10", desc: "Deposito bank" },
    { name: "Obligasi", icon: Shield, color: "text-cyan-500", bg: "bg-cyan-500/10", desc: "Obligasi pemerintah" },
  ];
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
      {types.map((t) => (
        <Card key={t.name} className="hover:border-primary/30 transition-colors">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${t.bg} flex items-center justify-center`}>
                <t.icon className={`w-4 h-4 sm:w-5 sm:h-5 ${t.color}`} />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm">{t.name}</div>
                <div className="text-xs text-muted-foreground truncate">{t.desc}</div>
              </div>
            </div>
            <div className="bg-muted/50 rounded-xl p-3 text-center">
              <div className="text-base sm:text-lg font-bold gradient-text">Segera Hadir</div>
              <div className="text-xs text-muted-foreground mt-0.5">Fitur tracking {t.name.toLowerCase()}</div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ─── BILLS ──────────────────────────────
function BillsView() {
  const { data: bills, isLoading } = useBills();
  const payBill = usePayBill();
  const deleteBill = useDeleteBill();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", amount: "", category: "other", due_date: "1" });
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const resetForm = () => { setForm({ name: "", amount: "", category: "other", due_date: "1" }); setShowForm(false); };

  const handleCreate = async () => {
    if (!form.name || !form.amount) return;
    try {
      await api.post("/bills/", {
        name: form.name,
        amount: parseFloat(form.amount),
        category: form.category === "other" ? form.name : form.category,
        due_date: parseInt(form.due_date),
        is_recurring: true,
      });
      toast("Tagihan berhasil dibuat", "success");
      resetForm();
    } catch { toast("Gagal membuat tagihan", "error"); }
  };

  const catIcons: Record<string, string> = {
    Listrik: "⚡", Internet: "🌐", Air: "💧", BPJS: "🏥",
    Hiburan: "🎬", Pendidikan: "📚", "Tempat Tinggal": "🏠",
    Pajak: "📋", "Kartu Kredit": "💳",
  };
  const getIcon = (cat: string) => catIcons[cat] || "📌";

  const catBadges = [
    "Listrik", "Internet", "Air", "BPJS", "Hiburan", "Pendidikan",
    "Tempat Tinggal", "Pajak", "Kartu Kredit",
  ];

  const today = new Date().getDate();

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-base sm:text-lg font-semibold">Tagihan Saya</h3>
        <Button size="sm" className="gap-1 h-9 text-xs sm:text-sm" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-3.5 h-3.5" /> Tagihan Baru
        </Button>
      </div>

      {/* Form */}
      {showForm && (
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-3">
            <Input placeholder="Nama tagihan (e.g. SPP Sekolah)" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 text-sm" />
            <Input placeholder="Nominal (Rp)" type="number" value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })} className="h-9 text-sm" />
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Tanggal Jatuh Tempo</label>
                <Input placeholder="Tanggal (1-31)" type="number" min={1} max={31} value={form.due_date}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="h-9 text-sm" />
              </div>
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Kategori</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full h-9 rounded-xl border border-input bg-muted/30 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                  {catBadges.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="other">Lainnya</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleCreate}>Buat Tagihan</Button>
              <Button size="sm" variant="ghost" onClick={resetForm}>Batal</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Bills Grid */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : bills && bills.length > 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {bills.map((b) => {
            const daysLeft = b.due_date - today;
            const isUrgent = daysLeft > 0 && daysLeft <= 3 && !b.is_paid;
            const isOverdue = daysLeft < 0 && !b.is_paid;
            const pct = Math.min((today / b.due_date) * 100, 100);
            return (
              <Card key={b.id} className={`${b.is_paid ? "border-green-500/50 opacity-70" : isOverdue ? "border-red-500/50" : isUrgent ? "border-orange-500/50" : "hover:border-primary/30"} transition-colors`}>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary/10 flex items-center justify-center text-lg shrink-0">
                        {getIcon(b.category)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{b.name}</div>
                        <div className="text-xs text-muted-foreground truncate">{b.category}</div>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {b.is_paid && <Badge className="text-[10px] h-5 bg-green-500/10 text-green-500 border-0">Lunas</Badge>}
                      {isOverdue && <Badge className="text-[10px] h-5 bg-red-500/10 text-red-500 border-0">Telat</Badge>}
                      {isUrgent && <Badge className="text-[10px] h-5 bg-orange-500/10 text-orange-500 border-0">{daysLeft} hr</Badge>}
                      {daysLeft > 3 && !b.is_paid && <Badge className="text-[10px] h-5 bg-blue-500/10 text-blue-500 border-0">{daysLeft} hr</Badge>}
                    </div>
                  </div>
                  <div className="text-base sm:text-lg font-bold">{formatCurrency(b.amount)}</div>
                  <div className="text-xs text-muted-foreground mt-1">Jatuh tempo tgl {b.due_date} setiap bulan</div>
                  <div className="w-full h-1.5 rounded-full bg-muted mt-3 overflow-hidden">
                    <div className={`h-full rounded-full ${b.is_paid ? "bg-green-500" : isOverdue ? "bg-red-500" : isUrgent ? "bg-orange-500" : "bg-green-500"}`}
                      style={{ width: `${b.is_paid ? 100 : pct}%` }} />
                  </div>
                  <div className="flex gap-2 mt-3">
                    {!b.is_paid ? (
                      <Button variant="outline" size="sm" className="flex-1 gap-1" onClick={() => payBill.mutateAsync(b.id)}>
                        <Check className="w-3 h-3" /> Bayar
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" className="flex-1" disabled>
                        <Check className="w-3 h-3" /> Sudah Dibayar
                      </Button>
                    )}
                    {deleteConfirm === b.id ? (
                      <div className="flex gap-1">
                        <Button size="sm" variant="destructive" className="h-8 px-2 text-xs gap-1" onClick={() => { deleteBill.mutateAsync(b.id); setDeleteConfirm(null); }}>
                          <Trash2 className="w-3 h-3" /> Yakin?
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setDeleteConfirm(null)}>
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <button onClick={() => setDeleteConfirm(b.id)}
                        className="p-1.5 hover:bg-red-500/10 rounded-lg transition-colors">
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={CreditCard} title="Belum ada tagihan" desc="Tagihan dari Telegram akan muncul di sini. Atau buat tagihan baru."
          action={<Button size="sm" className="gap-1" onClick={() => { resetForm(); setShowForm(true); }}><Plus className="w-3.5 h-3.5" /> Tagihan Baru</Button>} />
      )}
    </div>
  );
}

// ─── REPORTS ────────────────────────────
function ReportsView() {
  const { data: summary, isLoading: sumLoading } = useSummary();
  const { data: txns, isLoading: txnsLoading } = useTransactions();
  const { data: insights } = useInsights();

  const monthlyMap = new Map<string, { income: number; expense: number }>();
  const monthNames = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  (txns || []).forEach((tx) => {
    const d = new Date(tx.transaction_date);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    const cur = monthlyMap.get(key) || { income: 0, expense: 0 };
    if (tx.type === "income") cur.income += tx.amount;
    else if (tx.type === "expense") cur.expense += tx.amount;
    monthlyMap.set(key, cur);
  });
  const monthlyTrend = [...monthlyMap.entries()].sort(([a],[b]) => a.localeCompare(b)).slice(-6);

  const catMap = new Map<string, number>();
  (txns || []).filter(t => t.type === "expense").forEach((tx) => {
    const cat = tx.category_name || "Lainnya";
    catMap.set(cat, (catMap.get(cat) || 0) + tx.amount);
  });
  const totalExpense = [...catMap.values()].reduce((a, b) => a + b, 0);
  const categoryData = [...catMap.entries()].sort(([, a], [, b]) => b - a).slice(0, 6);
  const catColors = ["bg-blue-500", "bg-red-500", "bg-orange-500", "bg-purple-500", "bg-green-500", "bg-pink-500"];
  const maxTrend = Math.max(...monthlyTrend.flatMap(([, v]) => [v.income, v.expense]), 1);

  const handleExport = (fmt: string) => {
    if (!summary) { toast("Data belum siap", "error"); return; }
    const rows = txns?.map((tx) => `${tx.transaction_date},${tx.type},${tx.description},${tx.category_name || ""},${tx.amount}`).join("\n") || "";
    const csv = `Tanggal,Tipe,Deskripsi,Kategori,Jumlah\n${rows}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-keuangan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Laporan diunduh", "success");
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Live indicator */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
        </span>
        Live &mdash; diperbarui otomatis
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {sumLoading ? (
          [...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            {[
              { label: "Pemasukan", value: summary ? formatCurrency(summary.income) : "Rp0", color: "text-green-500", border: "border-green-500/30" },
              { label: "Pengeluaran", value: summary ? formatCurrency(summary.expense) : "Rp0", color: "text-red-500", border: "border-red-500/30" },
              { label: "Selisih", value: summary ? formatCurrency(summary.income - summary.expense) : "Rp0", color: "text-blue-500", border: "border-blue-500/30" },
              { label: "Saldo", value: summary ? formatCurrency(summary.balance) : "Rp0", color: "text-purple-500", border: "border-purple-500/30" },
            ].map((s) => (
              <Card key={s.label} className={s.border}>
                <CardContent className="p-4 sm:p-5 text-center">
                  <div className="text-xs text-muted-foreground mb-1">{s.label}</div>
                  <div className={`text-base sm:text-lg font-bold ${s.color}`}>{s.value}</div>
                  <div className="text-[10px] text-muted-foreground mt-1">{insights ? `Score ${insights.health_score}%` : "—"}</div>
                </CardContent>
              </Card>
            ))}
          </>
        )}
      </div>

      {/* Trend + Category */}
      <div className="grid lg:grid-cols-2 gap-4 sm:gap-5">
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <CardTitle className="text-sm">Tren Bulanan</CardTitle>
            </div>
            <CardDescription className="text-xs">{monthlyTrend.length} bulan terakhir</CardDescription>
          </CardHeader>
          <CardContent>
            {txnsLoading ? (
              <Skeleton className="h-44" />
            ) : monthlyTrend.length > 0 ? (
              <div className="relative h-44 sm:h-48">
                <svg className="w-full h-full" viewBox="0 0 500 180" preserveAspectRatio="none">
                  {/* Grid lines */}
                  {[0, 25, 50, 75, 100].map((pct) => (
                    <line key={pct} x1="0" y1={180 - (pct/100)*160} x2="500" y2={180 - (pct/100)*160}
                      stroke="currentColor" className="text-border/50" strokeWidth="0.5" strokeDasharray="4 2" />
                  ))}
                  {/* Area paths */}
                  <defs>
                    <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22c55e" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ef4444" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="#ef4444" stopOpacity="0.02" />
                    </linearGradient>
                    <filter id="glow">
                      <feGaussianBlur stdDeviation="2" result="blur" />
                      <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                    </filter>
                  </defs>
                  {/* Income area */}
                  <path d={
                    monthlyTrend.map(([key, val], i) => {
                      const x = (i / (monthlyTrend.length - 1 || 1)) * 470 + 15;
                      const y = 160 - (val.income / (maxTrend || 1)) * 140 + 10;
                      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                    }).join(" ") + ` L ${(monthlyTrend.length - 1 || 0) / (monthlyTrend.length - 1 || 1) * 470 + 15} 170 L 15 170 Z`
                  } fill="url(#incomeGrad)" />
                  {/* Expense area */}
                  <path d={
                    monthlyTrend.map(([key, val], i) => {
                      const x = (i / (monthlyTrend.length - 1 || 1)) * 470 + 15;
                      const y = 160 - (val.expense / (maxTrend || 1)) * 140 + 10;
                      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                    }).join(" ") + ` L ${(monthlyTrend.length - 1 || 0) / (monthlyTrend.length - 1 || 1) * 470 + 15} 170 L 15 170 Z`
                  } fill="url(#expenseGrad)" />
                  {/* Income line */}
                  <path d={
                    monthlyTrend.map(([key, val], i) => {
                      const x = (i / (monthlyTrend.length - 1 || 1)) * 470 + 15;
                      const y = 160 - (val.income / (maxTrend || 1)) * 140 + 10;
                      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                    }).join(" ")
                  } fill="none" stroke="#22c55e" strokeWidth="2" filter="url(#glow)" />
                  {/* Expense line */}
                  <path d={
                    monthlyTrend.map(([key, val], i) => {
                      const x = (i / (monthlyTrend.length - 1 || 1)) * 470 + 15;
                      const y = 160 - (val.expense / (maxTrend || 1)) * 140 + 10;
                      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                    }).join(" ")
                  } fill="none" stroke="#ef4444" strokeWidth="2" filter="url(#glow)" />
                  {/* Dots + labels */}
                  {monthlyTrend.map(([key, val], i) => {
                    const x = (i / (monthlyTrend.length - 1 || 1)) * 470 + 15;
                    const iY = 160 - (val.income / (maxTrend || 1)) * 140 + 10;
                    const eY = 160 - (val.expense / (maxTrend || 1)) * 140 + 10;
                    const [y, m] = key.split("-");
                    const label = `${monthNames[parseInt(m)-1]} ${y.slice(2)}`;
                    return (
                      <g key={key}>
                        <circle cx={x} cy={iY} r="3.5" fill="#22c55e" stroke="#09090b" strokeWidth="2" />
                        <circle cx={x} cy={eY} r="3.5" fill="#ef4444" stroke="#09090b" strokeWidth="2" />
                        <text x={x} y="175" textAnchor="middle" fill="currentColor"
                          className="fill-muted-foreground text-[9px]" fontSize="9">{label}</text>
                      </g>
                    );
                  })}
                </svg>
                {/* Legend */}
                <div className="absolute top-0 right-0 flex items-center gap-3 text-[10px]">
                  <div className="flex items-center gap-1"><div className="w-2.5 h-0.5 rounded bg-green-500" /> Pemasukan</div>
                  <div className="flex items-center gap-1"><div className="w-2.5 h-0.5 rounded bg-red-500" /> Pengeluaran</div>
                </div>
                {/* Current month totals */}
                {monthlyTrend.length > 0 && (() => {
                  const last = monthlyTrend[monthlyTrend.length - 1];
                  return (
                    <div className="flex gap-4 mt-1 text-[10px]">
                      <span className="text-green-500">↑ {formatCurrency(last[1].income)}</span>
                      <span className="text-red-500">↓ {formatCurrency(last[1].expense)}</span>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
                Belum ada data
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-primary" />
              <CardTitle className="text-sm">Pengeluaran per Kategori</CardTitle>
              <CardDescription className="text-xs">Total {formatCurrency(totalExpense)}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {categoryData.length > 0 ? categoryData.map(([cat, amt], i) => {
              const pct = totalExpense > 0 ? ((amt / totalExpense) * 100).toFixed(1) : "0";
              return (
                <div key={cat}>
                  <div className="flex justify-between text-xs sm:text-sm mb-1">
                    <span className="font-medium">{cat}</span>
                    <span className="text-muted-foreground tabular-nums">{formatCurrency(amt)} <span className="text-[10px]">({pct}%)</span></span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} className={`h-full rounded-full ${catColors[i % catColors.length]}`} />
                  </div>
                </div>
              );
            }) : (
              <div className="py-8 text-center text-sm text-muted-foreground">Belum ada pengeluaran</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent live feed */}
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Transaksi Langsung</CardTitle>
            <CardDescription className="text-xs">{txnsLoading ? "..." : `${(txns || []).length} transaksi`}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="px-2 sm:px-6 max-h-[400px] overflow-y-auto">
          {txnsLoading ? (
            <div className="space-y-2 p-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : txns && txns.length > 0 ? (
            <div className="divide-y divide-border/50">
              {[...txns].reverse().slice(0, 15).map((tx: any) => <TxnRow key={tx.id} tx={tx} />)}
            </div>
          ) : (
            <EmptyState icon={Receipt} title="Belum ada transaksi" desc="Mulai catat dari dashboard" />
          )}
        </CardContent>
      </Card>

      {/* Export */}
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Export Data</CardTitle>
            <CardDescription className="text-xs">{(txns || []).length} transaksi tersedia</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {[{ label: "Export CSV", fmt: "csv" }, { label: "Salin JSON", fmt: "json" }].map((e) => (
              <Button key={e.fmt} variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => handleExport(e.fmt)}>
                <Download className="w-3.5 h-3.5" /> {e.label}
              </Button>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground mt-3">Data yang diexport selalu up-to-date.</p>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── CALENDAR ──────────────────────────
function CalendarView() {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState(today.getMonth() + 1);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [selectedDay, setSelectedDay] = useState<number | null>(today.getDate());
  const { data: events, isLoading } = useCalendarEvents(viewMonth, viewYear);

  const days = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const monthNames = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

  const firstDay = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

  const prevMonth = () => { if (viewMonth === 1) { setViewMonth(12); setViewYear(viewYear - 1); } else setViewMonth(viewMonth - 1); setSelectedDay(null); };
  const nextMonth = () => { if (viewMonth === 12) { setViewMonth(1); setViewYear(viewYear + 1); } else setViewMonth(viewMonth + 1); setSelectedDay(null); };

  const eventsByDay: Record<number, CalendarEvent[]> = {};
  (events || []).forEach((e) => {
    if (!eventsByDay[e.day]) eventsByDay[e.day] = [];
    eventsByDay[e.day].push(e);
  });

  const dayEvents = selectedDay ? eventsByDay[selectedDay] || [] : [];
  const dayTotal = dayEvents.reduce((s, e) => s + (e.type !== "goal" ? e.amount : 0), 0);

  return (
    <div className="grid lg:grid-cols-2 gap-4 sm:gap-5">
      {/* Calendar Grid */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          {/* Header with nav */}
          <div className="flex items-center justify-between mb-4">
            <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-accent transition-colors">
              <ChevronDown className="w-4 h-4 rotate-90" />
            </button>
            <div className="text-base sm:text-lg font-bold">{monthNames[viewMonth - 1]} {viewYear}</div>
            <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-accent transition-colors">
              <ChevronDown className="w-4 h-4 -rotate-90" />
            </button>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-48" />
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
              {days.map((d) => (
                <div key={d} className="text-center text-[10px] sm:text-xs font-medium text-muted-foreground py-1.5 sm:py-2">{d}</div>
              ))}
              {Array.from({ length: firstDay }).map((_, i) => <div key={`e-${i}`} />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const date = i + 1;
                const isT = date === today.getDate() && viewMonth === today.getMonth() + 1 && viewYear === today.getFullYear();
                const isSelected = date === selectedDay;
                const dayEvts = eventsByDay[date];
                const hasUnpaid = dayEvts?.some((e) => !e.is_paid);
                const hasPaid = dayEvts?.some((e) => e.is_paid);
                return (
                  <button key={date} onClick={() => setSelectedDay(date)}
                    className={`text-center py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm relative transition-all ${
                      isSelected ? "bg-primary text-primary-foreground font-bold ring-2 ring-primary" : isT ? "bg-primary/20 text-primary font-bold" : "hover:bg-accent"
                    }`}>
                    {date}
                    {dayEvts && dayEvts.length > 0 && (
                      <div className="flex justify-center gap-0.5 mt-0.5">
                        {hasUnpaid && <div className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-red-500"}`} />}
                        {hasPaid && <div className={`w-1 h-1 rounded-full ${isSelected ? "bg-white/70" : "bg-green-500"}`} />}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Mini legend */}
          <div className="flex items-center gap-3 mt-3 text-[10px] text-muted-foreground">
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500" /> Belum</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500" /> Selesai</div>
            {dayEvents.length > 0 && <div className="ml-auto font-medium">{dayEvents.length} event</div>}
          </div>
        </CardContent>
      </Card>

      {/* Selected Day Events */}
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">
              {selectedDay ? `${selectedDay} ${monthNames[viewMonth - 1]}` : "Pilih tanggal"}
            </CardTitle>
            {dayTotal > 0 && <span className="text-xs font-semibold text-muted-foreground">Rp{dayTotal.toLocaleString()}</span>}
          </div>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {!selectedDay ? (
            <div className="py-8 text-center text-xs text-muted-foreground">Klik tanggal untuk lihat event</div>
          ) : isLoading ? (
            <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : dayEvents.length > 0 ? (
            dayEvents.map((e) => (
              <div key={e.id} className={`flex items-start gap-3 p-2.5 rounded-xl transition-colors ${
                e.is_paid ? "bg-green-500/5 border border-green-500/20" : "hover:bg-accent/50"
              }`}>
                <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-sm shrink-0 ${
                  e.is_paid ? "bg-green-500/10" : "bg-primary/10"
                }`}>
                  {e.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-medium truncate">{e.title}</span>
                    {e.is_paid && <span className="text-[10px] text-green-500 font-medium">✓ Lunas</span>}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                    <span>{e.category}</span>
                    {e.amount > 0 && <span className="font-medium tabular-nums">Rp{e.amount.toLocaleString()}</span>}
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${
                      e.type === "bill" ? "bg-blue-500/10 text-blue-500" :
                      e.type === "reminder" ? "bg-orange-500/10 text-orange-500" :
                      e.type === "goal" ? "bg-purple-500/10 text-purple-500" :
                      "bg-green-500/10 text-green-500"
                    }`}>
                      {e.type === "bill" ? "Tagihan" : e.type === "reminder" ? "Pengingat" : e.type === "goal" ? "Target" : "Transaksi"}
                    </span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center">
              <div className="w-10 h-10 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-2">
                <Calendar className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">Tidak ada event di tanggal ini</p>
              <p className="text-[10px] text-muted-foreground mt-1">Kirim ke Telegram: &ldquo;ingetin bayar listrik 350rb tgl 5&rdquo;</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── SECURITY ──────────────────────────
function SecurityView() {
  return (
    <div className="grid md:grid-cols-2 gap-3 sm:gap-4">
      <Card>
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><Lock className="w-4 h-4" /> Login & Auth</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {[
            { label: "Google OAuth", desc: "Masuk dengan akun Google", status: "Aktif", color: "text-green-500" },
            { label: "Sesi Aktif", desc: "1 perangkat", action: "Putuskan Semua", color: "text-red-500" },
          ].map((s) => (
            <div key={s.label} className="flex items-center justify-between py-2.5 border-b border-border/30 last:border-0">
              <div className="min-w-0">
                <div className="text-sm font-medium">{s.label}</div>
                <div className="text-xs text-muted-foreground">{s.desc}</div>
              </div>
              {s.action ? (
                <Button variant="ghost" size="sm" className={`${s.color} text-xs gap-1 h-8`}><LogOut className="w-3 h-3" /> {s.action}</Button>
              ) : (
                <Badge className={`${s.color} bg-transparent border-0 text-xs`}>{s.status}</Badge>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><Shield className="w-4 h-4" /> Enkripsi</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {[
            { label: "AES-256 Encryption", desc: "Data sensitif terenkripsi" },
            { label: "HTTPS / SSL", desc: "Koneksi aman" },
          ].map((s) => (
            <div key={s.label} className="flex items-center justify-between py-2.5 border-b border-border/30 last:border-0">
              <div className="min-w-0">
                <div className="text-sm font-medium">{s.label}</div>
                <div className="text-xs text-muted-foreground">{s.desc}</div>
              </div>
              <Check className="w-4 h-4 text-green-500 shrink-0" />
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><Key className="w-4 h-4" /> API Security</CardTitle></CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-2">
            {["JWT Access Token", "Refresh Token Rotation", "Rate Limiter", "CSRF Protection", "CORS Restriction"].map((item) => (
              <div key={item} className="flex items-center gap-2 py-1.5 text-xs sm:text-sm">
                <Check className="w-3 h-3 text-green-500 shrink-0" /> {item}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><Clock className="w-4 h-4" /> Audit Log</CardTitle></CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground mb-3">Semua aktivitas dicatat untuk keamanan maksimal.</div>
          <div className="bg-muted/50 rounded-xl p-3 space-y-2 text-xs">
            <div className="flex justify-between"><span>Login</span><span className="text-muted-foreground">Hari ini 12:30</span></div>
            <div className="flex justify-between"><span>Transaksi baru</span><span className="text-muted-foreground">Hari ini 12:15</span></div>
            <div className="flex justify-between"><span>Login</span><span className="text-muted-foreground">Kemarin 20:45</span></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── SETTINGS ──────────────────────────
function SettingsView() {
  const { theme, setTheme } = useTheme();
  const { data: profile, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();

  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("IDR");
  const [locale, setLocale] = useState("id");
  const [preferences, setPreferences] = useState<Record<string, any>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setCurrency(profile.currency || "IDR");
      setLocale(profile.locale || "id");
      setPreferences(profile.preferences || {});
    }
  }, [profile]);

  const handleSave = async () => {
    await updateProfile.mutateAsync({ name, currency, locale, preferences });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const togglePref = (key: string) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isPrefOn = (key: string, def = true) => preferences[key] !== undefined ? preferences[key] : def;

  if (isLoading) {
    return (
      <div className="max-w-2xl space-y-4 sm:space-y-5">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-48" />)}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5">

      {/* Profile */}
      <Card className="border-primary/10">
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Profil</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Avatar + Name row */}
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shrink-0">
              {name ? name.charAt(0).toUpperCase() : "U"}
            </div>
            <div className="min-w-0 flex-1">
              <Input value={name} onChange={(e) => setName(e.target.value)}
                className="h-10 text-sm font-medium" placeholder="Nama kamu" />
              <p className="text-xs text-muted-foreground mt-1">{profile?.email || ""}</p>
            </div>
          </div>

          {/* Currency + Locale */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Mata Uang</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-muted/30 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                {[{v:"IDR",l:"Rp - Indonesia Rupiah"},{v:"USD",l:"$ - US Dollar"},{v:"EUR",l:"€ - Euro"},{v:"SGD",l:"S$ - Singapore Dollar"},{v:"MYR",l:"RM - Malaysian Ringgit"},{v:"JPY",l:"¥ - Japanese Yen"}].map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Bahasa</label>
              <select value={locale} onChange={(e) => setLocale(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-muted/30 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="id">🇮🇩 Indonesia</option>
                <option value="en">🇬🇧 English</option>
              </select>
            </div>
          </div>

          <Button size="sm" onClick={handleSave} disabled={updateProfile.isPending} className="gap-1.5">
            {updateProfile.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saved ? "Tersimpan!" : "Simpan Profil"}
          </Button>
        </CardContent>
      </Card>

      {/* Tampilan */}
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Tampilan</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
            <div className="flex items-center gap-3">
              {theme === "dark" ? <Moon className="w-4 h-4 text-blue-400" /> : <Sun className="w-4 h-4 text-orange-500" />}
              <div>
                <div className="text-sm font-medium">{theme === "dark" ? "Dark Mode" : "Light Mode"}</div>
                <div className="text-xs text-muted-foreground">Atur tema tampilan aplikasi</div>
              </div>
            </div>
            <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${theme === "dark" ? "bg-blue-600" : "bg-gray-300"}`}>
              <div className={`w-5 h-5 rounded-full bg-white shadow absolute top-0.5 transition-transform flex items-center justify-center ${theme === "dark" ? "translate-x-6" : "translate-x-0.5"}`}>
                {theme === "dark" ? <Moon className="w-2.5 h-2.5 text-blue-600" /> : <Sun className="w-2.5 h-2.5 text-orange-500" />}
              </div>
            </button>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
            <div className="flex items-center gap-3">
              <Globe className="w-4 h-4 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">Bahasa Tampilan</div>
                <div className="text-xs text-muted-foreground">{locale === "id" ? "Bahasa Indonesia" : "English"}</div>
              </div>
            </div>
            <Badge variant="outline" className="text-xs">{locale === "id" ? "ID" : "EN"}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Notifikasi */}
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Notifikasi</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-1">
          {[
            { key: "push_enabled", label: "Push Notification", desc: "Notifikasi real-time transaksi", icon: Smartphone },
            { key: "email_report", label: "Laporan Bulanan", desc: "Ringkasan keuangan via email tiap bulan", icon: Mail },
            { key: "telegram_alert", label: "Telegram Alert", desc: "Peringatan & konfirmasi via bot Telegram", icon: MessageCircle },
            { key: "bill_reminder", label: "Pengingat Tagihan", desc: "Notifikasi sebelum tagihan jatuh tempo", icon: Bell },
          ].map((n) => (
            <div key={n.key} className="flex items-center justify-between py-2.5 px-1 rounded-xl hover:bg-accent/30 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <n.icon className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{n.label}</div>
                  <div className="text-xs text-muted-foreground">{n.desc}</div>
                </div>
              </div>
              <button onClick={() => togglePref(n.key)}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${isPrefOn(n.key, true) ? "bg-primary" : "bg-muted-foreground/30"}`}>
                <div className={`w-4 h-4 rounded-full bg-white shadow absolute top-1 transition-transform ${isPrefOn(n.key, true) ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Keamanan */}
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Keamanan</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-green-500" />
              <div>
                <div className="text-sm font-medium">Google OAuth</div>
                <div className="text-xs text-muted-foreground">Masuk dengan akun Google</div>
              </div>
            </div>
            <Badge className="bg-green-500/10 text-green-500 border-0 text-xs">Aktif</Badge>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
            <div className="flex items-center gap-3">
              <Key className="w-4 h-4 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">Sesi Aktif</div>
                <div className="text-xs text-muted-foreground">1 perangkat saat ini</div>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="text-red-500 text-xs gap-1 h-8"
              onClick={async () => {
                try { await api.post("/auth/logout"); toast("Semua sesi diputuskan", "success"); }
                catch { toast("Gagal memutuskan sesi", "error"); }
              }}>
              <LogOut className="w-3 h-3" /> Putuskan
            </Button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
            {[
              { label: "AES-256 Enkripsi", on: true },
              { label: "HTTPS / SSL", on: true },
              { label: "JWT Token", on: true },
              { label: "Rate Limit", on: true },
              { label: "CORS Protection", on: true },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-1.5 text-xs text-muted-foreground py-1">
                <Check className="w-3 h-3 text-green-500 shrink-0" /> {s.label}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">Tentang</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground space-y-1">
            <div className="flex justify-between"><span>Versi</span><span className="font-medium">1.0.0</span></div>
            <div className="flex justify-between"><span>Database</span><span className="font-medium">PostgreSQL</span></div>
            <div className="flex justify-between"><span>User ID</span><span className="font-medium font-mono text-[10px]">{profile?.id?.slice(0, 8) || "—"}...</span></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── HELP ──────────────────────────────
function HelpView() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackLoading, setFeedbackLoading] = useState(false);

  const faqs = [
    { q: "Bagaimana cara menghubungkan Telegram?", a: "Buka menu Telegram AI, masukkan Bot Token dari @BotFather dan Chat ID Anda. Klik Hubungkan." },
    { q: "Apakah data saya aman?", a: "Ya. Data dienkripsi AES-256, login via Google OAuth, koneksi pakai HTTPS/SSL." },
    { q: "Bagaimana cara export laporan?", a: "Buka menu Laporan, klik Export CSV. Data yang diexport selalu up-to-date." },
    { q: "Apa itu AI Financial Assistant?", a: "AI yang bisa jawab pertanyaan soal keuangan kamu dan kasih tips hemat." },
    { q: "Gimana cara atur reminder tagihan?", a: "Kirim ke Telegram: 'ingetin gw bayar listrik 350rb tgl 5' atau buka menu Tagihan." },
    { q: "Bisa untuk mata uang asing?", a: "Bisa. Buka Pengaturan > Mata Uang, pilih IDR, USD, EUR, SGD, MYR, atau JPY." },
  ];

  const filtered = faqs.filter((f) => searchQuery === "" || f.q.toLowerCase().includes(searchQuery.toLowerCase()) || f.a.toLowerCase().includes(searchQuery.toLowerCase()));

  const features = [
    { icon: Wallet, label: "Catat Transaksi", desc: "Pemasukan & pengeluaran", color: "bg-blue-500" },
    { icon: Target, label: "Target Tabungan", desc: "Goal nabung", color: "bg-purple-500" },
    { icon: CreditCard, label: "Tagihan", desc: "Pengingat otomatis", color: "bg-orange-500" },
    { icon: TrendingUp, label: "Laporan", desc: "Analisis real-time", color: "bg-green-500" },
    { icon: Bot, label: "AI Assistant", desc: "Tanya AI keuangan", color: "bg-pink-500" },
    { icon: MessageCircle, label: "Telegram Bot", desc: "Catat via chat", color: "bg-cyan-500" },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5">
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-blue-500/5">
        <CardContent className="p-4 sm:p-6">
          <div className="relative mb-3">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input type="text" placeholder="Cari bantuan..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-2xl border border-border/50 bg-background/80 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <p className="text-xs text-muted-foreground text-center">Selamat datang di WebFinance &mdash; kelola keuangan pribadi dengan mudah</p>
        </CardContent>
      </Card>

      <div className="grid sm:grid-cols-3 gap-3 sm:gap-4">
        {[
          { icon: BookOpen, label: "Panduan Cepat", desc: "Mulai dalam 5 menit", sub: "Catat transaksi → atur budget → hubungkan Telegram" },
          { icon: MessageCircle, label: "Telegram Bot", desc: "Setup bot", sub: "Dapatkan Bot Token dari @BotFather" },
          { icon: Smartphone, label: "Pusat Kontak", desc: "Butuh bantuan?", sub: "Tim siap bantu via email" },
        ].map((item) => (
          <Card key={item.label} className="hover:border-primary/30 transition-colors cursor-pointer group">
            <CardContent className="p-4 sm:p-5">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <item.icon className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
              </div>
              <div className="font-semibold text-sm">{item.label}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{item.desc}</div>
              <div className="text-[10px] text-muted-foreground/60 mt-2 leading-relaxed">{item.sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><BookOpen className="w-4 h-4 text-primary" /> Semua Fitur</CardTitle></CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
            {features.map((f) => (
              <div key={f.label} className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-accent/30 transition-colors">
                <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg ${f.color} flex items-center justify-center shrink-0`}>
                  <f.icon className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{f.label}</div>
                  <div className="text-xs text-muted-foreground">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><HelpCircle className="w-4 h-4 text-primary" /> FAQ</CardTitle></CardHeader>
        <CardContent className="space-y-1.5">
          {filtered.length > 0 ? filtered.map((faq, i) => (
            <div key={i} className="glass rounded-xl overflow-hidden">
              <button className="w-full flex items-center justify-between p-3 sm:p-4 text-left text-xs sm:text-sm font-medium gap-2"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                <span>{faq.q}</span>
                {openFaq === i ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
              </button>
              {openFaq === i && <div className="px-3 sm:px-4 pb-3 sm:pb-4 text-xs sm:text-sm text-muted-foreground leading-relaxed">{faq.a}</div>}
            </div>
          )) : (
            <div className="text-center py-6 text-sm text-muted-foreground">
              <Search className="w-5 h-5 mx-auto mb-2 opacity-50" />
              Tidak ada hasil untuk &ldquo;{searchQuery}&rdquo;
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-purple-500/5">
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><MessageCircle className="w-4 h-4 text-primary" /> Laporkan Masalah</CardTitle></CardHeader>
        <CardContent>
          {feedbackSent ? (
            <div className="text-center py-4">
              <Check className="w-8 h-8 text-green-500 mx-auto mb-2" />
              <p className="font-medium text-sm">Terima kasih!</p>
              <p className="text-xs text-muted-foreground mt-1">Laporan terkirim.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => { setFeedbackSent(false); setFeedbackText(""); }}>Kirim lagi</Button>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea rows={3} placeholder="Jelaskan masalah atau saran..." value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                className="w-full rounded-xl border border-border/50 bg-muted/30 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">{feedbackText.length}/500</span>
                <Button size="sm" onClick={async () => {
                  if (!feedbackText.trim()) return;
                  setFeedbackLoading(true);
                  try { await api.post("/feedback", { message: feedbackText.trim() }); setFeedbackSent(true); toast("Laporan terkirim", "success"); }
                  catch { toast("Gagal mengirim", "error"); } finally { setFeedbackLoading(false); }
                }} disabled={!feedbackText.trim() || feedbackText.length > 500 || feedbackLoading}>
                  {feedbackLoading ? "Mengirim..." : "Kirim"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="text-center text-[10px] text-muted-foreground/50 pb-4">WebFinance v1.0.0</div>
    </div>
  );
}

// ─── LIVE TRANSACTIONS ──────────────────
function LiveTransactionsView({ type }: { type: "income" | "expense" }) {
  const { data: txns, isLoading } = useTransactions(type);
  return (
    <Card>
      <CardHeader className="pb-2 sm:pb-3">
        <CardTitle className="text-sm">Riwayat {type === "income" ? "Pemasukan" : "Pengeluaran"}</CardTitle>
        <CardDescription className="text-xs">{txns?.length || 0} transaksi</CardDescription>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        {isLoading ? (
          <div className="space-y-2 p-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : txns && txns.length > 0 ? (
          <div className="divide-y divide-border/50">
            {[...txns].reverse().map((tx: any) => <TxnRow key={tx.id} tx={tx} />)}
          </div>
        ) : (
          <EmptyState icon={Receipt} title="Belum ada transaksi" desc={`Belum ada ${type === "income" ? "pemasukan" : "pengeluaran"}`} />
        )}
      </CardContent>
    </Card>
  );
}

// ─── BUDGET ─────────────────────────────
function BudgetView() {
  const { data: budgets, isLoading } = useBudgets();

  if (isLoading) {
    return (
      <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
    );
  }

  if (!budgets || budgets.length === 0) {
    return (
      <EmptyState icon={Wallet} title="Belum ada budget"
        desc="Kirim pesan ke Telegram: 'budget makanan 500 ribu' untuk buat budget."
      />
    );
  }

  const catColors = ["bg-blue-500","bg-green-500","bg-purple-500","bg-orange-500","bg-pink-500","bg-teal-500","bg-red-500","bg-cyan-500"];

  return (
    <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
      {budgets.map((b, idx) => {
        const spent = b.spent ?? 0;
        const pct = Math.min((spent / b.amount) * 100, 100);
        const isOver = spent > b.amount;
        return (
          <Card key={b.id || idx} className={isOver ? "border-red-500/50" : ""}>
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between mb-2 gap-2">
                <div className="font-semibold text-sm">{b.category_name}</div>
                <div className={`text-xs font-medium tabular-nums shrink-0 ${isOver ? "text-red-500" : "text-muted-foreground"}`}>
                  {formatCurrency(spent)} <span className="text-[10px]">/ {formatCurrency(b.amount)}</span>
                </div>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                  className={`h-full rounded-full ${isOver ? "bg-red-500" : catColors[idx % catColors.length]}`} />
              </div>
              {isOver && <div className="text-xs text-red-500 mt-1 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Over budget!</div>}
              <div className="text-xs text-muted-foreground mt-1">{pct.toFixed(0)}% terpakai</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

// ─── SAVINGS ────────────────────────────
function SavingsView() {
  const { data: goals, isLoading } = useGoals();
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();
  const contribute = useContributeToGoal();
  const askAI = useAskAI();

  const [showForm, setShowForm] = useState(false);
  const [showContribute, setShowContribute] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", target_amount: "", category: "general", color: "#8b5cf6" });
  const [contributeAmt, setContributeAmt] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");

  const [customCats, setCustomCats] = useState<{ value: string; label: string; color: string }[]>(() => {
    if (typeof window !== "undefined") { try { return JSON.parse(localStorage.getItem("savingCategories") || "[]"); } catch { return []; } }
    return [];
  });
  const [newCatName, setNewCatName] = useState("");

  const saveCustomCats = (cats: typeof customCats) => {
    setCustomCats(cats);
    localStorage.setItem("savingCategories", JSON.stringify(cats));
  };
  const addCustomCat = () => {
    if (!newCatName.trim()) return;
    const val = newCatName.trim().toLowerCase().replace(/\s+/g, "-");
    if (customCats.some((c) => c.value === val)) return;
    const colors = ["#ef4444","#f59e0b","#10b981","#3b82f6","#8b5cf6","#ec4899","#14b8a6","#f97316","#6366f1","#6b7280"];
    saveCustomCats([...customCats, { value: val, label: newCatName.trim(), color: colors[customCats.length % colors.length] }]);
    setNewCatName("");
  };
  const removeCustomCat = (val: string) => {
    saveCustomCats(customCats.filter((c) => c.value !== val));
    if (form.category === val) setForm({ ...form, category: "general", color: "#8b5cf6" });
  };

  const presetCats = [
    { value: "general", label: "Umum", color: "#8b5cf6" },
    { value: "dana-darurat", label: "Dana Darurat", color: "#ef4444" },
    { value: "liburan", label: "Liburan", color: "#f59e0b" },
    { value: "pendidikan", label: "Pendidikan", color: "#3b82f6" },
    { value: "kendaraan", label: "Kendaraan", color: "#10b981" },
    { value: "rumah", label: "Rumah", color: "#06b6d4" },
    { value: "investasi", label: "Investasi", color: "#8b5cf6" },
    { value: "pensiun", label: "Pensiun", color: "#6366f1" },
    { value: "nikah", label: "Pernikahan", color: "#ec4899" },
    { value: "gadget", label: "Gadget", color: "#14b8a6" },
    { value: "bisnis", label: "Bisnis", color: "#f97316" },
    { value: "other", label: "Lainnya", color: "#6b7280" },
  ];
  const allCats = [...presetCats, ...customCats];

  const resetForm = () => { setForm({ name: "", target_amount: "", category: "general", color: "#8b5cf6" }); setEditId(null); setShowForm(false); };

  const handleCreate = async () => {
    if (!form.name || !form.target_amount) return;
    if (editId) { await updateGoal.mutateAsync({ id: editId, ...form, target_amount: parseFloat(form.target_amount) }); }
    else { await createGoal.mutateAsync({ name: form.name, target_amount: parseFloat(form.target_amount), category: form.category, color: form.color }); }
    resetForm();
  };

  const handleContribute = async (goalId: string) => {
    const amt = parseFloat(contributeAmt);
    if (!amt || amt <= 0) return;
    await contribute.mutateAsync({ id: goalId, amount: amt });
    setShowContribute(null);
    setContributeAmt("");
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* AI Assistant */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-purple-500/5">
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
            <span className="font-semibold text-sm">AI Nabung Assistant</span>
          </div>
          <p className="text-xs text-muted-foreground mb-3">Contoh: &quot;Aku mau nabung 2 juta untuk dana darurat&quot;</p>
          <div className="flex gap-2">
            <Input placeholder="Ketik goal tabungan..." value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (async () => {
                if (!aiPrompt.trim()) return;
                setAiReply(""); const res = await askAI.mutateAsync(aiPrompt); setAiReply(res);
                const match = aiPrompt.match(/(\d[\d.]*)\s*(?:jt|juta|ribu|rb|k)?/i);
                if (match && confirm(`Auto-create goal?`)) {
                  const amt = parseFloat(match[1].replace(/\./g, "")) * (aiPrompt.includes("jt")||aiPrompt.includes("juta") ? 1_000_000 : aiPrompt.includes("rb")||aiPrompt.includes("ribu") ? 1_000 : 1);
                  const catName = form.name || "Goal Baru";
                  await createGoal.mutateAsync({ name: catName, target_amount: amt, category: catName.toLowerCase().replace(/\s+/g, "-"), color: "#8b5cf6" });
                  setAiReply(`${res}\n\n✅ Goal "${catName}" berhasil dibuat!`);
                }
                setAiPrompt("");
              })()}
              className="h-9 text-sm" />
            <Button size="sm" disabled={askAI.isPending} className="h-9" onClick={async () => {
              if (!aiPrompt.trim()) return;
              setAiReply(""); const res = await askAI.mutateAsync(aiPrompt); setAiReply(res);
              const match = aiPrompt.match(/(\d[\d.]*)\s*(?:jt|juta|ribu|rb|k)?/i);
              if (match && confirm(`Auto-create goal?`)) {
                const amt = parseFloat(match[1].replace(/\./g, "")) * (aiPrompt.includes("jt")||aiPrompt.includes("juta") ? 1_000_000 : aiPrompt.includes("rb")||aiPrompt.includes("ribu") ? 1_000 : 1);
                const catName = form.name || "Goal Baru";
                await createGoal.mutateAsync({ name: catName, target_amount: amt, category: catName.toLowerCase().replace(/\s+/g, "-"), color: "#8b5cf6" });
                setAiReply(`${res}\n\n✅ Goal "${catName}" berhasil dibuat!`);
              }
              setAiPrompt("");
            }}>
              {askAI.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
            </Button>
          </div>
          {aiReply && (
            <div className="mt-3 p-3 rounded-xl bg-muted/50 text-xs sm:text-sm whitespace-pre-wrap">
              {aiReply}
              <button className="block mt-2 text-xs text-primary hover:underline" onClick={() => setAiReply("")}>Tutup</button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-base sm:text-lg font-semibold">Target Tabungan</h3>
        <Button size="sm" className="gap-1 h-9 text-xs sm:text-sm" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-3.5 h-3.5" /> Goal Baru
        </Button>
      </div>

      {/* Form */}
      {showForm && (
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-3">
            <Input placeholder="Nama goal" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 text-sm" />
            <Input placeholder="Target nominal (Rp)" type="number" value={form.target_amount} onChange={(e) => setForm({ ...form, target_amount: e.target.value })} className="h-9 text-sm" />
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-2 block">KATEGORI</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {allCats.map((o) => (
                  <button key={o.value} type="button" onClick={() => setForm({ ...form, category: o.value, color: o.color })}
                    className={`group relative px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                      form.category === o.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border/50 hover:border-border text-muted-foreground"
                    }`}
                    style={form.category === o.value ? { borderColor: o.color, backgroundColor: o.color + "15", color: o.color } : {}}>
                    {o.label}
                    {!presetCats.find((p) => p.value === o.value) && (
                      <span onClick={(e) => { e.stopPropagation(); removeCustomCat(o.value); }}
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm hover:bg-red-600">
                        <X className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <Input placeholder="Kategori baru..." value={newCatName} onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addCustomCat()} className="h-8 text-xs" />
                <Button type="button" size="sm" variant="outline" onClick={addCustomCat} className="h-8 text-xs gap-1 shrink-0">
                  <Plus className="w-3 h-3" /> Tambah
                </Button>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleCreate} disabled={createGoal.isPending || updateGoal.isPending}>
                {editId ? "Simpan" : "Buat Goal"}
              </Button>
              <Button size="sm" variant="ghost" onClick={resetForm}>Batal</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-44" />)}
        </div>
      ) : goals && goals.length > 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {goals.map((g) => {
            const pct = Math.min((g.current_amount / g.target_amount) * 100, 100);
            return (
              <Card key={g.id} className={`${g.is_completed ? "border-green-500/50" : "hover:border-primary/30"} transition-colors`}>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: g.color + "20" }}>
                        <PiggyBank className="w-4 h-4 sm:w-5 sm:h-5" style={{ color: g.color }} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{g.name}</div>
                        <div className="text-xs text-muted-foreground truncate">{allCats.find((o) => o.value === g.category)?.label || g.category}</div>
                      </div>
                    </div>
                    <div className="flex gap-0.5 shrink-0">
                      <button onClick={() => { setEditId(g.id); setForm({ name: g.name, target_amount: String(g.target_amount), category: g.category, color: g.color }); setShowForm(true); }}
                        className="p-1.5 hover:bg-accent rounded-lg transition-colors">
                        <Edit className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                      <button onClick={() => { if (confirm(`Hapus "${g.name}"?`)) deleteGoal.mutateAsync(g.id); }}
                        className="p-1.5 hover:bg-red-500/10 rounded-lg transition-colors">
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium">{formatCurrency(g.current_amount)}</span>
                    <span className="text-muted-foreground">{formatCurrency(g.target_amount)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden mb-1">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                      className="h-full rounded-full transition-all" style={{ background: g.is_completed ? "linear-gradient(to right, #22c55e, #16a34a)" : `linear-gradient(to right, ${g.color}, ${g.color}dd)` }} />
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className={g.is_completed ? "text-green-500 font-medium" : "text-muted-foreground"}>{g.is_completed ? "✓ Tercapai!" : `${pct.toFixed(0)}%`}</span>
                    {g.deadline && <span className="text-muted-foreground">{new Date(g.deadline).toLocaleDateString("id-ID", { month: "short", year: "numeric" })}</span>}
                  </div>
                  {!g.is_completed && (
                    showContribute === g.id ? (
                      <div className="flex gap-2 mt-3">
                        <Input type="number" placeholder="Nominal" value={contributeAmt} onChange={(e) => setContributeAmt(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleContribute(g.id)} className="h-9 text-sm" />
                        <Button size="sm" onClick={() => handleContribute(g.id)} disabled={contribute.isPending} className="h-9">
                          {contribute.isPending ? <RefreshCw className="w-3 h-3 animate-spin" /> : "Simpan"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => { setShowContribute(null); setContributeAmt(""); }} className="h-9">
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <Button variant="outline" size="sm" className="w-full mt-3 gap-1" onClick={() => setShowContribute(g.id)}>
                        <Plus className="w-3 h-3" /> Nabung Sekarang
                      </Button>
                    )
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={Target} title="Belum ada target tabungan" desc="Buat goal tabungan pertama kamu!"
          action={<Button size="sm" className="gap-1" onClick={() => { resetForm(); setShowForm(true); }}><Plus className="w-3.5 h-3.5" /> Buat Goal</Button>} />
      )}
    </div>
  );
}

// ─── MAIN EXPORT ───────────────────────
export default function DashboardSectionPage() {
  const pathname = usePathname();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"income" | "expense">("expense");
  const slug = pathname.replace("/dashboard/", "").replace(/\/$/, "");
  const section = sections[slug];

  if (!section) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
          <HelpCircle className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground" />
        </div>
        <h2 className="text-lg sm:text-xl font-bold mb-2">Halaman Tidak Ditemukan</h2>
        <p className="text-sm text-muted-foreground mb-6">Halaman yang Anda cari belum tersedia.</p>
        <Link href="/dashboard"><Button>Kembali ke Dashboard</Button></Link>
      </div>
    );
  }

  const Icon = section.icon;

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold">{section.title}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 truncate">{section.desc}</p>
          </div>
        </div>
        {["income", "expense"].includes(slug) && (
          <Button size="sm" className="gap-1.5 h-9 text-xs sm:text-sm shrink-0" onClick={() => { setModalType(slug as any); setModalOpen(true); }}>
            <Plus className="w-3.5 h-3.5" /> Tambah {section.title}
          </Button>
        )}
      </div>

      {/* Content */}
      {slug === "transactions" && <TransactionsView />}
      {slug === "investments" && <InvestmentsView />}
      {slug === "bills" && <BillsView />}
      {slug === "reports" && <ReportsView />}
      {slug === "calendar" && <CalendarView />}
      {slug === "security" && <SecurityView />}
      {slug === "settings" && <SettingsView />}
      {slug === "help" && <HelpView />}
      {["income", "expense"].includes(slug) && <LiveTransactionsView type={slug as "income" | "expense"} />}
      {slug === "budget" && <BudgetView />}
      {slug === "savings" && <SavingsView />}

      {/* Under construction fallback */}
      {![
        "transactions","investments","bills","reports","calendar","security","settings","help",
        "income","expense","budget","savings","telegram",
      ].includes(slug) && (
        <Card>
          <CardContent className="py-12 sm:py-16 text-center">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
              <Icon className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold mb-2">{section.title}</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">Fitur ini sedang dalam pengembangan.</p>
          </CardContent>
        </Card>
      )}

      <TransactionModal open={modalOpen} onClose={() => setModalOpen(false)} defaultType={modalType} />
    </div>
  );
}

