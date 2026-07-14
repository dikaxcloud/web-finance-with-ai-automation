"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Wallet, TrendingUp, TrendingDown, PiggyBank, Plus,
  ArrowUpRight, ArrowDownLeft, BrainCircuit, Target, AlertCircle,
  RefreshCw, Receipt, Bell, Trash2, CheckCircle2,
  Sparkles, BarChart3,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TransactionModal } from "@/components/dashboard/transaction-modal";
import { useSummary, useTransactions, useInsights, useBills, usePayBill, useDeleteBill, useWeeklyChart } from "@/services/api";
import { formatCurrency } from "@/lib/utils";

// ─── SKELETON ──────────────────────────
function Skeleton({ className }: { className?: string }) {
  return <div className={`rounded-lg sm:rounded-xl bg-muted/50 animate-pulse ${className}`} />;
}

// ─── STAT CARD ─────────────────────────
function StatCard({ icon: Icon, label, value, change, trend, color, loading }: {
  icon: any; label: string; value: string; change?: string; trend?: "up" | "down"; color: string; loading?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${color} flex items-center justify-center shrink-0`}>
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
        </div>
        {!loading && change && (
          <span className={`text-[10px] sm:text-xs font-medium flex items-center gap-1 ${trend === "up" ? "text-green-500" : "text-red-500"}`}>
            {trend === "up" ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {change}
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="h-7 sm:h-8 w-24 mb-1.5" />
      ) : (
        <div className="text-lg sm:text-xl md:text-2xl font-bold mb-1 truncate">{value}</div>
      )}
      <div className="text-xs sm:text-sm text-muted-foreground truncate">{label}</div>
    </motion.div>
  );
}

// ─── TRANSACTION ITEM ──────────────────
function TransactionItem({ icon: Icon, label, category, amount, date, type }: {
  icon: any; label: string; category: string | null; amount: number; date: string; type: "income" | "expense" | "saving";
}) {
  const d = new Date(date);
  const dateStr = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  const isSaving = type === "saving";
  const colorClass = isSaving ? "text-purple-500" : type === "income" ? "text-green-500" : "text-red-500";
  const bgClass = isSaving ? "bg-purple-500/10" : type === "income" ? "bg-green-500/10" : "bg-red-500/10";
  return (
    <div className="flex items-center justify-between py-2.5 group cursor-pointer hover:bg-accent/30 rounded-xl px-3 -mx-3 transition-colors gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className={`w-9 h-9 rounded-xl ${bgClass} flex items-center justify-center shrink-0`}>
          <Icon className={`w-4 h-4 ${colorClass}`} />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">{label}</div>
          <div className="text-xs text-muted-foreground truncate">{category || "-"} &middot; {dateStr}</div>
        </div>
      </div>
      <span className={`text-sm font-semibold ${colorClass} whitespace-nowrap shrink-0`}>
        {isSaving ? "→ " : type === "income" ? "+" : "-"}{formatCurrency(amount)}
      </span>
    </div>
  );
}

// ─── MINI CHART ─────────────────────────
function WeeklyChart({ data }: { data: { label: string; income: number; expense: number }[] }) {
  const max = Math.max(...data.flatMap((d) => [d.income, d.expense]), 1);
  return (
    <div className="flex items-end gap-1.5 h-36 sm:h-40">
      {data.map((d) => (
        <div key={d.label} className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end">
          <div className="w-full flex flex-col items-center gap-0.5">
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${(d.expense / max) * 100}%` }}
              className="w-2 sm:w-2.5 rounded-t bg-red-400/70"
            />
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${(d.income / max) * 100}%` }}
              className="w-2 sm:w-2.5 rounded-t bg-green-400/70"
            />
          </div>
          <span className="text-[10px] text-muted-foreground mt-1">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// ─── BUDGET BAR ─────────────────────────
function BudgetBar({ label, spent, total, color }: {
  label: string; spent: number; total: number; color: string;
}) {
  const pct = Math.min((spent / total) * 100, 100);
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs sm:text-sm">
        <span className="font-medium truncate">{label}</span>
        <span className="text-muted-foreground shrink-0 ml-2 tabular-nums">
          {formatCurrency(spent)} <span className="text-[10px]">/ {formatCurrency(total)}</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
    </div>
  );
}

// ─── EMPTY STATE ────────────────────────
function EmptyState({ icon: Icon, title, desc }: { icon: any; title: string; desc: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 sm:py-10 text-center">
      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-muted flex items-center justify-center mb-3">
        <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium mb-1">{title}</p>
      <p className="text-xs text-muted-foreground max-w-[180px] sm:max-w-[220px]">{desc}</p>
    </div>
  );
}

// ─── MAIN PAGE ─────────────────────────
export default function DashboardPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"income" | "expense">("expense");

  const { data: summary, isLoading: summaryLoading } = useSummary();
  const { data: txns, isLoading: txnsLoading } = useTransactions();
  const { data: insights, isLoading: insightsLoading } = useInsights();
  const { data: bills, isLoading: billsLoading } = useBills();
  const { data: weeklyData, isLoading: weeklyLoading } = useWeeklyChart();
  const payBill = usePayBill();
  const deleteBill = useDeleteBill();

  const openModal = (type: "income" | "expense") => {
    setModalType(type);
    setModalOpen(true);
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      {/* ─── HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl md:text-2xl font-bold">Dashboard</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Ringkasan keuangan Anda
            {!summaryLoading && summary && ` — ${summary.month < 10 ? "0" : ""}${summary.month}/${summary.year}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs sm:text-sm" onClick={() => openModal("income")}>
            <Plus className="w-3.5 h-3.5" /> Pemasukan
          </Button>
          <Button size="sm" className="h-9 gap-1.5 text-xs sm:text-sm shadow-lg shadow-primary/20" onClick={() => openModal("expense")}>
            <Plus className="w-3.5 h-3.5" /> Pengeluaran
          </Button>
        </div>
      </div>

      {/* ─── STATS ─── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={Wallet} label="Saldo" value={summary ? formatCurrency(summary.balance) : "Rp0"} color="bg-blue-500" loading={summaryLoading} />
        <StatCard icon={TrendingUp} label="Pemasukan" value={summary ? formatCurrency(summary.income) : "Rp0"} change="Bulan ini" trend="up" color="bg-green-500" loading={summaryLoading} />
        <StatCard icon={TrendingDown} label="Pengeluaran" value={summary ? formatCurrency(summary.expense) : "Rp0"} change="Bulan ini" trend={summary && summary.income > summary.expense ? "up" : "down"} color="bg-red-500" loading={summaryLoading} />
        <StatCard icon={PiggyBank} label="Tabungan" value={summary ? formatCurrency(Math.max(summary.income - summary.expense, 0)) : "Rp0"} color="bg-purple-500" loading={summaryLoading} />
      </div>

      {/* ─── MAIN GRID ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* CHART */}
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              <div>
                <CardTitle className="text-sm">Minggu Ini</CardTitle>
                <CardDescription className="text-xs">Pemasukan vs Pengeluaran</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {weeklyLoading ? <Skeleton className="h-36" /> : <WeeklyChart data={weeklyData || []} />}
          </CardContent>
        </Card>

        {/* AI INSIGHTS */}
        <Card className="bg-gradient-to-br from-primary/5 via-purple-500/5 to-pink-500/5 border-primary/20">
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 sm:w-5 sm:h-5 text-primary shrink-0" />
              <CardTitle className="text-sm">AI Insight</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {insightsLoading ? (
              <div className="space-y-3"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
            ) : insights ? (
              <>
                {/* Health score */}
                <div className="text-center">
                  <div className="text-2xl sm:text-3xl font-bold gradient-text">{insights.health_score}</div>
                  <div className="text-[10px] sm:text-xs text-muted-foreground">Health Score</div>
                  <div className="w-full h-1.5 rounded-full bg-muted mt-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${insights.health_score}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-red-500 via-yellow-500 to-green-500"
                    />
                  </div>
                </div>

                {/* Snap stats */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="glass rounded-lg p-2.5">
                    <div className="text-[10px] text-muted-foreground">Masuk</div>
                    <div className="text-xs sm:text-sm font-semibold text-green-500 truncate">{formatCurrency(insights.total_income)}</div>
                  </div>
                  <div className="glass rounded-lg p-2.5">
                    <div className="text-[10px] text-muted-foreground">Keluar</div>
                    <div className="text-xs sm:text-sm font-semibold text-red-500 truncate">{formatCurrency(insights.total_expense)}</div>
                  </div>
                </div>

                {/* Savings rate */}
                <div className="glass rounded-lg p-2.5 flex items-center gap-2.5">
                  <PiggyBank className="w-4 h-4 text-primary shrink-0" />
                  <div>
                    <div className="text-[10px] text-muted-foreground">Menabung</div>
                    <div className="text-sm font-semibold">{insights.savings_rate}% dari pemasukan</div>
                  </div>
                </div>

                {/* Tips */}
                {insights.tips?.slice(0, 3).map((tip, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs sm:text-sm">
                    <Sparkles className="w-3 h-3 text-primary mt-0.5 shrink-0" />
                    <span className="text-muted-foreground">{tip}</span>
                  </div>
                ))}
              </>
            ) : (
              <EmptyState icon={BrainCircuit} title="Belum ada insight" desc="Catat transaksi untuk mulai" />
            )}
          </CardContent>
        </Card>

        {/* BUDGET */}
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-primary" />
                <CardTitle className="text-sm">Budget</CardTitle>
              </div>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => window.location.href = "/dashboard/budget"}>Atur</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {summaryLoading ? (
              <div className="space-y-3"><Skeleton className="h-8" /><Skeleton className="h-8" /></div>
            ) : (
              <>
                <BudgetBar label="Makanan" spent={summary?.expense ? summary.expense * 0.35 : 0} total={2500000} color="bg-blue-500" />
                <BudgetBar label="Transport" spent={summary?.expense ? summary.expense * 0.2 : 0} total={1500000} color="bg-green-500" />
                <BudgetBar label="Belanja" spent={summary?.expense ? summary.expense * 0.18 : 0} total={2000000} color="bg-purple-500" />
                <BudgetBar label="Tagihan" spent={summary?.expense ? summary.expense * 0.15 : 0} total={1000000} color="bg-orange-500" />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ─── TRANSAKSI + TAGIHAN ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Recent transactions */}
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-primary" />
                <div>
                  <CardTitle className="text-sm">Transaksi Terbaru</CardTitle>
                  <CardDescription className="text-xs">{txnsLoading ? "..." : `${txns?.length || 0} transaksi`}</CardDescription>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => openModal("expense")}>+ Tambah</Button>
            </div>
          </CardHeader>
          <CardContent className="max-h-[340px] overflow-y-auto">
            {txnsLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3"><Skeleton className="w-9 h-9 rounded-xl shrink-0" /><Skeleton className="flex-1 h-6" /></div>
                ))}
              </div>
            ) : txns && txns.length > 0 ? (
              <div className="space-y-0.5">
                {[...txns].reverse().slice(0, 6).map((tx) => (
                  <TransactionItem
                    key={tx.id}
                    icon={tx.type === "income" ? ArrowUpRight : ArrowDownLeft}
                    label={tx.description}
                    category={tx.category_name}
                    amount={tx.amount}
                    date={tx.transaction_date}
                    type={tx.type as "income" | "expense"}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon={Receipt} title="Belum ada transaksi" desc="Klik Tambah untuk mulai" />
            )}
          </CardContent>
        </Card>

        {/* Bills */}
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 shrink-0" />
              <div>
                <CardTitle className="text-sm">Tagihan</CardTitle>
                <CardDescription className="text-xs">Berlangganan & berulang</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="max-h-[340px] overflow-y-auto space-y-2">
            {billsLoading ? (
              <div className="space-y-2">{[...Array(2)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
            ) : bills && bills.length > 0 ? (
              <div className="space-y-2">
                {bills.slice(0, 5).map((b) => {
                  const today = new Date().getDate();
                  const overdue = !b.is_paid && b.due_date <= today;
                  return (
                    <div key={b.id} className={`flex items-center justify-between p-3 rounded-xl gap-2 ${b.is_paid ? "bg-green-500/5" : overdue ? "bg-red-500/10" : "glass"}`}>
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${b.is_paid ? "bg-green-500/20" : overdue ? "bg-red-500/20" : "bg-orange-500/10"}`}>
                          {b.is_paid ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <Bell className={`w-4 h-4 ${overdue ? "text-red-500" : "text-orange-500"}`} />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{b.name}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                            Tgl {b.due_date}
                            {b.is_paid ? <span className="text-green-500">Lunas</span> : overdue && <span className="text-red-500">Telat</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className={`text-xs sm:text-sm font-semibold whitespace-nowrap ${b.is_paid ? "text-green-500 line-through" : overdue ? "text-red-500" : ""}`}>
                          {formatCurrency(b.amount)}
                        </span>
                        {!b.is_paid && (
                          <button
                            onClick={() => payBill.mutate(b.id)}
                            className="w-7 h-7 rounded-lg bg-green-500/10 flex items-center justify-center hover:bg-green-500/20 shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                          </button>
                        )}
                        <button
                          onClick={() => deleteBill.mutate(b.id)}
                          className="w-7 h-7 rounded-lg bg-red-500/10 flex items-center justify-center hover:bg-red-500/20 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={Bell} title="Belum ada tagihan" desc="Tambah tagihan berulang" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* ─── QUICK ACTIONS ─── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <ActionCard icon={TrendingDown} label="Catat Pengeluaran" desc="Keluar uang" color="bg-red-500" onClick={() => openModal("expense")} />
        <ActionCard icon={TrendingUp} label="Catat Pemasukan" desc="Masuk uang" color="bg-green-500" onClick={() => openModal("income")} />
        <ActionCard icon={RefreshCw} label="Sinkron Telegram" desc="Chat bot" color="bg-purple-500" onClick={() => window.location.href = "/dashboard/telegram"} />
        <ActionCard icon={BarChart3} label="Lihat Laporan" desc="Analisis" color="bg-orange-500" onClick={() => window.location.href = "/dashboard/reports"} />
      </div>

      {/* Modal */}
      <TransactionModal open={modalOpen} onClose={() => setModalOpen(false)} defaultType={modalType} />
    </div>
  );
}

// ─── ACTION CARD ────────────────────────
function ActionCard({ icon: Icon, label, desc, color, onClick }: {
  icon: any; label: string; desc: string; color: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="glass-card rounded-xl p-4 sm:p-5 text-left hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 group"
    >
      <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${color} flex items-center justify-center mb-2.5 sm:mb-3 group-hover:scale-110 transition-transform`}>
        <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
      </div>
      <div className="text-sm font-semibold">{label}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{desc}</div>
    </button>
  );
}
