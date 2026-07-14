"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp, Wallet, Search,
  Bot, Globe, Sparkles, Clock,
  Banknote, Briefcase, Gift, Award, PieChart,
  Activity, Zap, Smartphone,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { useSSE } from "@/hooks/useSSE";
import { useIncome } from "@/services/api";
import { useQueryClient } from "@tanstack/react-query";

const categoryMeta: Record<string, { icon: any; color: string }> = {
  Gaji: { icon: Briefcase, color: "from-blue-500 to-blue-600" },
  Freelance: { icon: Sparkles, color: "from-purple-500 to-purple-600" },
  Bonus: { icon: Gift, color: "from-orange-500 to-orange-600" },
  Hadiah: { icon: Award, color: "from-pink-500 to-pink-600" },
  Investasi: { icon: TrendingUp, color: "from-emerald-500 to-emerald-600" },
  Lainnya: { icon: Banknote, color: "from-gray-500 to-gray-600" },
};

export default function IncomePage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [telegramFeed, setTelegramFeed] = useState<any[]>([]);
  const feedRef = useRef<HTMLDivElement>(null);

  const { data, isLoading: dataLoading } = useIncome({ page, limit: 50, search: search || undefined });

  // Live Telegram activity — SSE handled by layout, just listen
  useSSE({
    onIncomeTransaction: useCallback((evt: any) => {
      if (evt.source === "telegram") {
        const item = {
          id: evt.id + "-live",
          amount: evt.amount,
          description: evt.description,
          category_name: evt.category_name || "Lainnya",
          source: "telegram",
          created_at: new Date().toISOString(),
          _live: true,
        };
        setTelegramFeed((prev) => [item, ...prev].slice(0, 10));
        // Auto-scroll feed
        setTimeout(() => feedRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 100);
      }
    }, [qc]),
  });

  // Clear live indicators after 5s
  useEffect(() => {
    if (telegramFeed.length === 0) return;
    const t = setTimeout(() => {
      setTelegramFeed((prev) => prev.map((i) => ({ ...i, _live: false })));
    }, 5000);
    return () => clearTimeout(t);
  }, [telegramFeed.length]);

  // Auth check handled by layout

  const items = data?.items || [];
  const telegramRecent = data?.telegram_recent || [];
  const categories = data?.categories || [];
  const sources = data?.sources || {};
  const telegramCount = sources["telegram"]?.count || 0;
  const telegramTotal = sources["telegram"]?.total || 0;
  const webCount = sources["web"]?.count || 0;
  const webTotal = sources["web"]?.total || 0;

  // Animated counter effect
  const [animMonthly, setAnimMonthly] = useState(0);
  useEffect(() => {
    if (!data?.monthly_total) return;
    const target = data.monthly_total;
    const dur = 800;
    const start = performance.now();
    const raf = requestAnimationFrame(function tick(now) {
      const p = Math.min((now - start) / dur, 1);
      setAnimMonthly(target * easeOut(p));
      if (p < 1) requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [data?.monthly_total]);

  if (dataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-green-500" />
            Pemasukan
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            Real-time sinkron dari Web & Telegram AI
          </p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={Wallet}
          label="Bulan Ini"
          value={formatCurrency(animMonthly || data?.monthly_total || 0)}
          color="bg-green-500"
          sub="Pemasukan bulan berjalan"
        />
        <StatCard
          icon={Clock}
          label="Hari Ini"
          value={formatCurrency(data?.today_total || 0)}
          color="bg-blue-500"
          sub="Pemasukan hari ini"
        />
        <StatCard
          icon={Bot}
          label="Dari Telegram"
          value={`${telegramCount} transaksi`}
          valueSub={formatCurrency(telegramTotal)}
          color="bg-sky-500"
          sub={telegramCount > 0 ? `Rp ${(telegramTotal / (telegramCount || 1)).toLocaleString("id-ID", { maximumFractionDigits: 0 })} /tx` : "-"}
        />
        <StatCard
          icon={Globe}
          label="Dari Web"
          value={`${webCount} transaksi`}
          valueSub={formatCurrency(webTotal)}
          color="bg-indigo-500"
          sub={webCount > 0 ? `Rp ${(webTotal / (webCount || 1)).toLocaleString("id-ID", { maximumFractionDigits: 0 })} /tx` : "-"}
        />
      </div>

      {/* Main grid: Activity feed + Category breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Telegram live feed */}
        <div className="lg:col-span-2 space-y-4">
          {/* Telegram Live Activity */}
          <Card className="border-sky-500/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/10 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-sky-500" />
                  </div>
                  <div>
                    <CardTitle className="text-sm">Telegram AI Activity</CardTitle>
                    <p className="text-xs text-muted-foreground">Pemasukan real-time dari Telegram</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                  Live
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div
                ref={feedRef}
                className="max-h-[420px] overflow-y-auto divide-y divide-border/50"
              >
                <AnimatePresence initial={false}>
                  {telegramFeed.length > 0 && (
                    <>
                      <div className="px-4 py-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider bg-muted/30">
                        Baru dari Telegram
                      </div>
                      {telegramFeed.map((item) => (
                        <motion.div
                          key={item.id}
                          initial={{ opacity: 0, x: -20, height: 0 }}
                          animate={{ opacity: 1, x: 0, height: "auto" }}
                          exit={{ opacity: 0, x: 20, height: 0 }}
                          className={`flex items-center justify-between px-4 py-2.5 ${item._live ? "bg-sky-500/5" : ""}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${item._live ? "bg-green-500 animate-pulse" : "bg-green-500/50"}`} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-medium truncate">{item.description}</span>
                                {item._live && (
                                  <span className="text-[9px] font-bold text-sky-500 bg-sky-500/10 px-1 py-0.5 rounded">BARU</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-muted-foreground">{item.category_name}</span>
                                <Bot className="w-2.5 h-2.5 text-sky-400" />
                                <span className="text-[10px] text-sky-400">Telegram</span>
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-green-600 whitespace-nowrap">
                            +{formatCurrency(item.amount)}
                          </span>
                        </motion.div>
                      ))}
                      <div className="h-1.5" />
                    </>
                  )}
                </AnimatePresence>

                {/* Recent telegram from API */}
                {telegramRecent.length > 0 && (
                  <>
                    <div className="px-4 py-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider bg-muted/30 flex items-center gap-1.5">
                      <Clock className="w-2.5 h-2.5" />
                      24 Jam Terakhir (Telegram)
                    </div>
                    {telegramRecent.map((item) => (
                      <div key={item.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-accent/30 transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-sky-400/60 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{item.description}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] text-muted-foreground">{item.category_name}</span>
                              <Bot className="w-2.5 h-2.5 text-sky-400" />
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-green-600 whitespace-nowrap">
                          +{formatCurrency(item.amount)}
                        </span>
                      </div>
                    ))}
                  </>
                )}

                {/* Empty state */}
                {telegramFeed.length === 0 && telegramRecent.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                    <div className="w-12 h-12 rounded-xl bg-sky-500/10 flex items-center justify-center mb-3">
                      <Smartphone className="w-6 h-6 text-sky-500" />
                    </div>
                    <p className="text-sm font-medium mb-1">Tunggu aktivitas dari Telegram</p>
                    <p className="text-xs text-muted-foreground max-w-xs">
                      Kirim pesan ke bot Telegram seperti &quot;gw abis gajian 20 juta&quot; — akan muncul di sini real-time.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* All income list */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="text-sm">Riwayat Pemasukan</CardTitle>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Cari pemasukan..."
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    className="pl-8 h-9 text-sm"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                  <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-3">
                    <TrendingUp className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium mb-1">Belum ada pemasukan</p>
                  <p className="text-xs text-muted-foreground max-w-sm">
                    Catat pemasukan dari dashboard atau kirim pesan ke Telegram AI seperti &quot;gajian 5 juta&quot;
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {items.map((item, idx) => {
                    const meta = categoryMeta[item.category_name] || categoryMeta["Lainnya"];
                    const Icon = meta.icon;
                    const isTelegram = item.source === "telegram";
                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(idx * 0.02, 0.3) }}
                        className="flex items-center justify-between px-4 py-3 hover:bg-accent/30 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${meta.color} flex items-center justify-center flex-shrink-0`}>
                            <Icon className="w-4 h-4 text-white" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate flex items-center gap-1.5">
                              {item.description}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[11px] text-muted-foreground">{item.category_name}</span>
                              {isTelegram ? (
                                <Badge variant="outline" className="text-[9px] h-4 px-1 border-sky-500/30 text-sky-500 bg-sky-500/5 gap-0.5">
                                  <Bot className="w-2.5 h-2.5" /> Telegram
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[9px] h-4 px-1 border-indigo-500/30 text-indigo-500 bg-indigo-500/5 gap-0.5">
                                  <Globe className="w-2.5 h-2.5" /> Web
                                </Badge>
                              )}
                              <span className="text-[10px] text-muted-foreground">
                                {new Date(item.transaction_date).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-green-600 whitespace-nowrap">
                          +{formatCurrency(item.amount)}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Category breakdown + stats */}
        <div className="space-y-4">
          {/* Source breakdown */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                <CardTitle className="text-sm">Sumber Pemasukan</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <SourceBar
                label="Telegram AI"
                icon={Bot}
                count={telegramCount}
                total={telegramTotal}
                grandTotal={(telegramTotal + webTotal) || 1}
                color="bg-sky-500"
              />
              <SourceBar
                label="Website"
                icon={Globe}
                count={webCount}
                total={webTotal}
                grandTotal={(telegramTotal + webTotal) || 1}
                color="bg-indigo-500"
              />
            </CardContent>
          </Card>

          {/* Category breakdown */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <PieChart className="w-4 h-4 text-primary" />
                <CardTitle className="text-sm">Kategori</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {categories.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">Belum ada data</p>
              ) : (
                categories.map((cat) => {
                  const meta = categoryMeta[cat.name] || categoryMeta["Lainnya"];
                  const pct = data?.monthly_total ? (cat.total / data.monthly_total) * 100 : 0;
                  return (
                    <div key={cat.name}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium truncate flex items-center gap-1.5">
                          <meta.icon className="w-3 h-3" />
                          {cat.name}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {formatCurrency(cat.total)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          className={`h-full rounded-full bg-gradient-to-r ${meta.color}`}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Quick tip */}
          <Card className="bg-gradient-to-br from-sky-500/5 to-indigo-500/5 border-sky-500/20">
            <CardContent className="p-4">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-sky-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                </div>
                <div>
                  <p className="text-xs font-medium mb-0.5">Telegram AI siap!</p>
                  <p className="text-[11px] text-muted-foreground">
                    Coba kirim &quot;abis terima gaji 5,5 juta&quot; ke bot Telegram — langsung masuk sini real-time.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ─── Stat Card ─────────────────────────
function StatCard({
  icon: Icon, label, value, valueSub, color, sub,
}: {
  icon: any; label: string; value: string; valueSub?: string; color: string; sub: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-xl p-4"
    >
      <div className="flex items-center justify-between mb-2">
        <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
      </div>
      <div className="text-lg font-bold">{value}</div>
      {valueSub && <div className="text-[11px] font-medium text-muted-foreground -mt-0.5 mb-0.5">{valueSub}</div>}
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </motion.div>
  );
}

// ─── Source Bar ─────────────────────────
function SourceBar({
  label, icon: Icon, count, total, grandTotal, color,
}: {
  label: string; icon: any; count: number; total: number; grandTotal: number; color: string;
}) {
  const pct = grandTotal > 0 ? (total / grandTotal) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <div className="flex items-center gap-1.5 font-medium">
          <Icon className="w-3 h-3" />
          {label}
        </div>
        <span className="text-muted-foreground tabular-nums">{count} txn</span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
      <div className="text-[10px] text-muted-foreground mt-0.5">
        {formatCurrency(total)} ({pct.toFixed(0)}%)
      </div>
    </div>
  );
}

// ─── Easing ────────────────────────────
function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}
