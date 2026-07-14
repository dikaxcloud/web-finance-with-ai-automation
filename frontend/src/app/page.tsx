"use client";

import { useState, useEffect } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import {
  ArrowRight, Bot, MessageCircle, DollarSign, TrendingUp, Shield,
  Smartphone, BarChart3, Bell, PiggyBank, Target, CreditCard,
  Menu, X, Star, ChevronRight, Check, Globe, Zap, Layers, Lock,
  BrainCircuit, LineChart, Wallet, ArrowUpRight, Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── NAVBAR ─────────────────────────────────
function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "glass shadow-lg" : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 lg:h-20">
          <a href="/" className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg animated-gradient flex items-center justify-center flex-shrink-0">
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            </div>
            <span className="font-bold text-base sm:text-lg md:text-xl gradient-text truncate">WebFinance</span>
          </a>

          <div className="hidden lg:flex items-center gap-6 md:gap-8">
            {["Fitur", "FAQ", "Harga", "Kontak"].map((item) => (
              <a key={item} href={`#${item.toLowerCase()}`}
                className="text-xs sm:text-sm md:text-sm text-muted-foreground hover:text-foreground transition-colors font-medium">
                {item}
              </a>
            ))}
          </div>

          <div className="hidden lg:flex items-center gap-2 md:gap-3 flex-shrink-0">
            <a href="/login">
              <Button variant="ghost" size="sm" className="text-xs md:text-sm">Masuk</Button>
            </a>
            <a href="/login">
              <Button size="sm" className="gap-1 text-xs md:text-sm">
                Mulai Gratis <ArrowRight className="w-3 h-3" />
              </Button>
            </a>
          </div>

          <button
            className="lg:hidden flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-sidebar/50 flex items-center justify-center hover:bg-sidebar/80 transition-colors"
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden bg-background border-t border-border/50 overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-4 sm:gap-5 max-w-md">
              {/* Navigation Links */}
              <div className="space-y-3">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block px-2">Menu</span>
                {["Fitur", "FAQ", "Harga", "Kontak"].map((item) => (
                  <a
                    key={item}
                    href={`#${item.toLowerCase()}`}
                    onClick={() => setOpen(false)}
                    className="block text-base sm:text-lg font-medium text-foreground hover:text-primary hover:bg-primary/5 px-3 py-2.5 rounded-lg transition-all duration-200"
                  >
                    {item}
                  </a>
                ))}
              </div>

              {/* Divider */}
              <div className="border-t border-border/50" />

              {/* Auth Buttons */}
              <div className="space-y-2.5">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block px-2">Akun</span>
                <a href="/login" className="block" onClick={() => setOpen(false)}>
                  <Button
                    variant="outline"
                    className="w-full text-base sm:text-lg h-10 sm:h-11 font-medium"
                  >
                    Masuk
                  </Button>
                </a>
                <a href="/login" className="block" onClick={() => setOpen(false)}>
                  <Button
                    className="w-full text-base sm:text-lg h-10 sm:h-11 font-medium gap-2"
                  >
                    Mulai Gratis <ArrowRight className="w-4 h-4" />
                  </Button>
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}

// ─── HERO ───────────────────────────────────
function Hero() {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 500], [0, 150]);
  const opacity = useTransform(scrollY, [0, 400], [1, 0]);
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16 sm:pt-20 md:pt-24 px-4 sm:px-6">
      {/* Animated Background - Hidden on mobile to save resources */}
      <div className="absolute inset-0 hidden sm:block">
        <div className="absolute inset-0 animated-gradient opacity-5" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent" />
        {[...Array(15)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-primary/10"
            style={{
              width: Math.random() * 300 + 50,
              height: Math.random() * 300 + 50,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              x: [0, Math.random() * 100 - 50, 0],
              y: [0, Math.random() * 100 - 50, 0],
            }}
            transition={{ duration: Math.random() * 10 + 10, repeat: Infinity, ease: "linear" }}
          />
        ))}
      </div>

      <motion.div style={{ y, opacity }} className="relative z-10 w-full max-w-5xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-full glass text-xs sm:text-sm text-muted-foreground mb-6 sm:mb-8"
        >
          <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 text-primary" />
          AI-Powered Personal Finance Manager
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-4 sm:mb-6 leading-tight px-4 sm:px-0"
        >
          Kelola Keuangan dengan{" "}
          <span className="gradient-text">AI & Telegram</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-base sm:text-lg text-muted-foreground max-w-lg sm:max-w-2xl mx-auto mb-8 sm:mb-10 px-4 sm:px-0"
        >
          Catat pemasukan & pengeluaran cukup lewat Telegram.
          Dapatkan insight finansial real-time di dashboard premium berbasis AI.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full px-4 sm:px-0 max-w-md sm:max-w-none mx-auto"
        >
          <a href="/login" className="w-full sm:w-auto">
            <Button size="lg" className="gap-2 text-sm sm:text-base px-6 sm:px-8 w-full sm:w-auto">
              Mulai Gratis <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
            </Button>
          </a>
          <a href="#fitur" className="w-full sm:w-auto">
            <Button variant="outline" size="lg" className="text-sm sm:text-base w-full sm:w-auto">
              Lihat Fitur
            </Button>
          </a>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-6 mt-8 sm:mt-12 px-4 sm:px-0"
        >
          {[
            { label: "User Aktif", value: "10rb+" },
            { label: "Transaksi", value: "1Jt+" },
            { label: "Negara", value: "12+" },
            { label: "Ulasan", value: "⭐ 4.9" },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl font-bold gradient-text">{stat.value}</div>
              <div className="text-xs sm:text-sm text-muted-foreground mt-1">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* Dashboard Preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="mt-12 sm:mt-16 md:mt-20 relative"
        >
          <div className="glass-card rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-1">
              <div
                className="w-full rounded-lg sm:rounded-xl flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, #1e3a5f 0%, #2d1b69 50%, #1e3a5f 100%)", minHeight: "250px" }}
              >
                <div className="text-center text-white/60 px-4">
                  <svg className="w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-3 sm:mb-4 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                  </svg>
                  <span className="text-base sm:text-lg font-medium block">Dashboard Preview</span>
                  <p className="text-xs sm:text-sm mt-1">Grafik real-time, AI insights, dan banyak lagi</p>
                </div>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-4 -right-4 w-20 h-20 sm:w-24 sm:h-24 animated-gradient rounded-2xl -z-10 blur-xl opacity-50" />
          <div className="absolute -top-4 -left-4 w-24 h-24 sm:w-32 sm:h-32 bg-primary/20 rounded-full blur-3xl -z-10" />
        </motion.div>
      </motion.div>
    </section>
  );
}

// ─── FEATURES ────────────────────────────────
const features = [
  {
    icon: MessageCircle, title: "Telegram AI Agent",
    desc: "Catat transaksi via Telegram dengan bahasa alami. AI otomatis memahami maksud Anda.",
    color: "from-blue-500 to-cyan-500",
  },
  {
    icon: BrainCircuit, title: "AI Financial Assistant",
    desc: "Tanya apapun tentang keuangan Anda. Dapatkan rekomendasi dan insight personal.",
    color: "from-purple-500 to-pink-500",
  },
  {
    icon: BarChart3, title: "Dashboard Premium",
    desc: "Visualisasi real-time dengan grafik interaktif. Pantau cash flow, budget, dan target.",
    color: "from-green-500 to-emerald-500",
  },
  {
    icon: Bell, title: "Smart Notification",
    desc: "Peringatan over budget, tagihan jatuh tempo, dan insight mingguan otomatis.",
    color: "from-orange-500 to-red-500",
  },
  {
    icon: Target, title: "Financial Goal",
    desc: "Rencanakan tabungan, investasi, dan target finansial dengan simulasi cerdas.",
    color: "from-pink-500 to-rose-500",
  },
  {
    icon: Shield, title: "Enterprise Security",
    desc: "Enkripsi AES-256, Google OAuth, multi-tenant isolation. Keamanan level bank.",
    color: "from-indigo-500 to-purple-500",
  },
  {
    icon: PiggyBank, title: "Smart Budget",
    desc: "Budget planner dengan AI. Deteksi pemborosan dan saran penghematan personal.",
    color: "from-teal-500 to-green-500",
  },
  {
    icon: Zap, title: "Real-time Sync",
    desc: "Catat dari Telegram, dashboard berubah instan. Sinkronisasi multi-perangkat.",
    color: "from-yellow-500 to-orange-500",
  },
];

function Features() {
  return (
    <section id="fitur" className="py-16 sm:py-20 md:py-24 relative">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-12 sm:mb-16"
        >
          <span className="text-xs sm:text-sm font-medium text-primary mb-3 sm:mb-4 block">FITUR LENGKAP</span>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-3 sm:mb-4 px-2">
            Semua yang Anda Butuhkan
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto px-4">
            Dari pencatatan otomatis hingga analisis AI — WebFinance hadir untuk transformasi finansial Anda.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5 lg:gap-6">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ y: -5 }}
              className="glass-card rounded-lg sm:rounded-lg md:rounded-xl p-4 sm:p-5 md:p-6 group cursor-default"
            >
              <div className={`w-9 h-9 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-lg sm:rounded-lg md:rounded-xl bg-gradient-to-br ${f.color} p-2 sm:p-2 md:p-2.5 mb-2.5 sm:mb-3 md:mb-4 group-hover:scale-110 transition-transform flex-shrink-0`}>
                <f.icon className="w-full h-full text-white" />
              </div>
              <h3 className="font-semibold text-sm sm:text-base md:text-lg mb-1.5 sm:mb-2 truncate">{f.title}</h3>
              <p className="text-[11px] sm:text-xs md:text-sm text-muted-foreground line-clamp-3">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── TELEGRAM INTEGRATION ────────────────────
function TelegramSection() {
  return (
    <section className="py-16 sm:py-20 md:py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-8 md:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <span className="text-xs sm:text-sm font-medium text-primary mb-3 sm:mb-4 block">TELEGRAM INTEGRATION</span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 sm:mb-6">
              Catat Keuangan via <span className="gradient-text">Telegram</span>
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base md:text-lg mb-6 sm:mb-8">
              Cukup kirim pesan ke bot Telegram kami. AI akan otomatis memahami dan mencatat transaksi Anda. Tidak perlu buka aplikasi.
            </p>

            <div className="space-y-3 sm:space-y-4">
              {[
                { text: '"Tadi makan di KFC habis 85 ribu"', result: "🍔 Expense · Makanan · Rp85.000" },
                { text: '"Gaji masuk 5 juta"', result: "💰 Income · Gaji · Rp5.000.000" },
                { text: '"Bayar listrik 350 ribu"', result: "⚡ Bill · Listrik · Rp350.000" },
                { text: '"Tabungan 500rb untuk liburan"', result: "🎯 Saving Goal · Rp500.000" },
              ].map((item) => (
                <motion.div
                  key={item.text}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  className="glass-card rounded-lg sm:rounded-xl p-3 sm:p-4"
                >
                  <div className="flex items-center gap-2 sm:gap-3 mb-2">
                    <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                      <MessageCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-primary" />
                    </div>
                    <span className="text-xs sm:text-sm break-words">{item.text}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs sm:text-sm text-green-500 ml-7 sm:ml-9">
                    <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" />
                    <span>{item.result}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="relative mt-8 lg:mt-0"
          >
            <div className="glass-card rounded-2xl sm:rounded-3xl p-5 sm:p-8 max-w-sm mx-auto">
              <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full animated-gradient flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm sm:text-base truncate">WebFinance Bot</div>
                  <div className="text-xs text-muted-foreground">Online</div>
                </div>
              </div>
              <div className="space-y-2 sm:space-y-3 text-xs sm:text-sm">
                <div className="glass rounded-lg sm:rounded-2xl rounded-bl-sm p-2 sm:p-3 max-w-[80%]">
                  Halo! Catat transaksi kamu di sini 🚀
                </div>
                <div className="glass rounded-lg sm:rounded-2xl rounded-br-sm p-2 sm:p-3 max-w-[80%] ml-auto bg-primary/20">
                  tadi makan di KFC habis 85 ribu
                </div>
                <div className="glass rounded-lg sm:rounded-2xl rounded-bl-sm p-2 sm:p-3 max-w-[80%]">
                  ✅ Tercatat!<br />
                  <span className="text-green-500 text-xs sm:text-sm">Rp85.000 · Food · KFC</span>
                </div>
                <div className="glass rounded-lg sm:rounded-2xl rounded-br-sm p-2 sm:p-3 max-w-[80%] ml-auto bg-primary/20">
                  total pengeluaranku bulan ini?
                </div>
                <div className="glass rounded-lg sm:rounded-2xl rounded-bl-sm p-2 sm:p-3 max-w-[80%]">
                  📊 Total pengeluaran bulan ini: <strong>Rp2.450.000</strong><br />
                  <span className="text-yellow-500 text-xs sm:text-sm">Naik 12% dari bulan lalu</span>
                </div>
              </div>
              <div className="mt-3 sm:mt-4 flex gap-2">
                <div className="flex-1 h-8 sm:h-10 rounded-lg sm:rounded-xl glass flex items-center px-3 text-xs sm:text-sm text-muted-foreground">
                  Ketik pesan...
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl glass flex items-center justify-center flex-shrink-0">
                  <ArrowUpRight className="w-3 h-3 sm:w-4 sm:h-4" />
                </div>
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-24 h-24 sm:w-32 sm:h-32 bg-primary/10 rounded-full blur-3xl" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ─── AI ASSISTANT ────────────────────────────
function AIAssistant() {
  return (
    <section className="py-16 sm:py-20 md:py-24 relative bg-gradient-to-b from-transparent via-primary/5 to-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-8 md:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="order-2 lg:order-1 relative mt-8 lg:mt-0"
          >
            <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 max-w-sm mx-auto">
              <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                <BrainCircuit className="w-6 h-6 sm:w-8 sm:h-8 text-primary flex-shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-sm sm:text-base truncate">AI Financial Assistant</div>
                  <div className="text-xs text-muted-foreground">Selalu siap membantu</div>
                </div>
              </div>
              <div className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm">
                {[
                  { q: "Apakah cashflow saya sehat?", a: "Skor kesehatan finansial Anda: 78/100. Cashflow positif dengan rasio 65:35." },
                  { q: "Saya boros dimana?", a: "Pengeluaran terbesar: Makan di luar (42%). Coba kurangi 2x/minggu untuk hemat Rp400rb/bulan." },
                  { q: "Kapan bisa beli motor?", a: "Dengan tabungan Rp2jt/bulan, target Rp30jt tercapai dalam 15 bulan (Maret 2026)." },
                ].map((item) => (
                  <div key={item.q} className="glass rounded-lg sm:rounded-xl p-2 sm:p-3 space-y-0.5 sm:space-y-1">
                    <div className="text-primary font-medium text-xs sm:text-sm">Q: {item.q}</div>
                    <div className="text-muted-foreground text-xs sm:text-sm line-clamp-2">{item.a}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -top-4 -left-4 w-20 h-20 sm:w-24 sm:h-24 bg-purple-500/20 rounded-full blur-3xl" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="order-1 lg:order-2"
          >
            <span className="text-xs sm:text-sm font-medium text-primary mb-3 sm:mb-4 block">AI FINANCIAL ASSISTANT</span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 sm:mb-6">
              AI yang Pahami <span className="gradient-text">Keuangan Anda</span>
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base md:text-lg mb-4 sm:mb-6">
              Tanya apapun tentang kondisi finansial Anda. AI Assistant memberikan jawaban personal berdasarkan data transaksi Anda.
            </p>
            <ul className="space-y-2 sm:space-y-3">
              {[
                "Analisis pengeluaran bulanan & kategori terbesar",
                "Rekomendasi penghematan personal",
                "Prediksi saldo akhir bulan",
                "Simulasi target keuangan (rumah, motor, liburan)",
                "Deteksi pemborosan & saran perbaikan",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
                  <Check className="w-4 h-4 sm:w-4 sm:h-4 text-green-500 flex-shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ─── TESTIMONIALS ────────────────────────────
const testimonials = [
  { name: "Ahmad R.", role: "Freelancer", text: "Dulu catat keuangan pake notes. Sekarang tinggal chat Telegram, otomatis masuk dashboard. Gila enak banget!", rating: 5 },
  { name: "Sari W.", role: "Karyawan Swasta", text: "AI-nya ngebantu banget buat evaluasi pengeluaran. Ternyata selama ini saya boros di grabfood 😅", rating: 5 },
  { name: "Budi P.", role: "UMKM Owner", text: "Bisa pisahin keuangan bisnis & pribadi. Fitur multi-accountnya mantap!", rating: 5 },
  { name: "Diana K.", role: "Digital Nomad", text: "Multi-currency support bikin hidup gampang. Transaksi USD & IDR langsung keitung otomatis.", rating: 5 },
  { name: "Rizky H.", role: "Mahasiswa", text: "Saving goal feature-nya bikin aku bisa nabung buat liburan. Target tercapai 3 bulan lebih cepat!", rating: 5 },
];

function Testimonials() {
  return (
    <section className="py-16 sm:py-20 md:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-12 sm:mb-16"
        >
          <span className="text-xs sm:text-sm font-medium text-primary mb-3 sm:mb-4 block">TESTIMONIAL</span>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-3 sm:mb-4">
            Apa Kata Pengguna?
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 md:gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="glass-card rounded-xl sm:rounded-2xl p-4 sm:p-6"
            >
              <div className="flex gap-1 mb-3 sm:mb-4">
                {Array.from({ length: t.rating }).map((_, j) => (
                  <Star key={j} className="w-3 h-3 sm:w-4 sm:h-4 fill-yellow-500 text-yellow-500" />
                ))}
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mb-3 sm:mb-4 line-clamp-4">{t.text}</p>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full animated-gradient flex items-center justify-center text-white font-bold text-xs sm:text-sm flex-shrink-0">
                  {t.name[0]}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-xs sm:text-sm truncate">{t.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{t.role}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── PRICING ─────────────────────────────────
const plans = [
  {
    name: "Free", price: "0", desc: "Untuk memulai",
    features: ["100 transaksi/bulan", "1 bot Telegram", "Dashboard dasar", "AI Assistant terbatas"],
  },
  {
    name: "Pro", price: "49", desc: "Untuk individu",
    features: ["Transaksi tak terbatas", "AI Assistant penuh", "Budget planner", "Export PDF/Excel", "Multi-currency"],
    popular: true,
  },
  {
    name: "Premium", price: "99", desc: "Untuk power user",
    features: ["Semua fitur Pro", "Priority support", "OCR struk", "Shared wallet", "AI financial coach"],
  },
];

function Pricing() {
  return (
    <section id="harga" className="py-16 sm:py-20 md:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-12 sm:mb-16"
        >
          <span className="text-xs sm:text-sm font-medium text-primary mb-3 sm:mb-4 block">HARGA</span>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-3 sm:mb-4">
            Pilih Paket Anda
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base md:text-lg">Gratis selamanya. Upgrade kapan pun Anda butuh lebih.</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 max-w-5xl mx-auto">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={`glass-card rounded-xl sm:rounded-2xl p-6 sm:p-8 relative ${plan.popular ? "border-primary/50 shadow-xl shadow-primary/10 md:scale-105" : ""}`}
            >
              {plan.popular && (
                <div className="absolute -top-2.5 sm:-top-3 left-1/2 -translate-x-1/2 px-3 sm:px-4 py-1 rounded-full bg-primary text-white text-xs font-medium whitespace-nowrap">
                  POPULER
                </div>
              )}
              <div className="mb-6 sm:mb-8">
                <h3 className="text-lg sm:text-xl font-bold mb-1">{plan.name}</h3>
                <p className="text-xs sm:text-sm text-muted-foreground mb-3 sm:mb-4">{plan.desc}</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl sm:text-4xl font-bold">Rp{plan.price}</span>
                  <span className="text-xs sm:text-sm text-muted-foreground">/bulan</span>
                </div>
              </div>
              <ul className="space-y-2 sm:space-y-3 mb-6 sm:mb-8">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
                    <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <a href="/login">
                <Button variant={plan.popular ? "default" : "outline"} className="w-full text-sm">
                  {plan.name === "Free" ? "Mulai Gratis" : "Langganan"}
                </Button>
              </a>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── FAQ ─────────────────────────────────────
const faqs = [
  { q: "Apakah benar-benar gratis?", a: "Ya! Paket Free bisa digunakan selamanya dengan 100 transaksi per bulan. Tidak ada batas waktu." },
  { q: "Bagaimana cara menghubungkan Telegram?", a: "Setelah login, buka menu Telegram AI, masukkan Bot Token dari BotFather dan Chat ID Anda. Sistem akan otomatis memverifikasi." },
  { q: "Apakah data saya aman?", a: "Kami menggunakan enkripsi AES-256, Google OAuth, dan isolasi multi-tenant. Keamanan setara standar perbankan." },
  { q: "Bisa digunakan untuk bisnis?", a: "Tentu! Fitur multi-account, shared wallet, dan export laporan cocok untuk UMKM hingga korporasi." },
  { q: "AI-nya pakai bahasa apa?", a: "AI mendukung Bahasa Indonesia dan Inggris. Anda bisa bertanya dalam bahasa apapun yang Anda nyaman." },
];

function FAQ() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <section id="faq" className="py-16 sm:py-20 md:py-24">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-12 sm:mb-16"
        >
          <span className="text-xs sm:text-sm font-medium text-primary mb-3 sm:mb-4 block">FAQ</span>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-3 sm:mb-4">Pertanyaan Umum</h2>
        </motion.div>

        <div className="space-y-2 sm:space-y-3">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="glass-card rounded-lg sm:rounded-xl overflow-hidden"
            >
              <button
                className="w-full flex items-center justify-between p-3 sm:p-4 text-left hover:bg-primary/5 transition-colors"
                onClick={() => setOpenIdx(openIdx === i ? null : i)}
              >
                <span className="font-medium text-sm sm:text-base pr-4">{faq.q}</span>
                <ChevronRight className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform flex-shrink-0 ${openIdx === i ? "rotate-90" : ""}`} />
              </button>
              <AnimatePresence>
                {openIdx === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="px-3 sm:px-4 pb-3 sm:pb-4 border-t border-border/30"
                  >
                    <p className="text-xs sm:text-sm text-muted-foreground">{faq.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── CONTACT ─────────────────────────────────
function Contact() {
  return (
    <section id="kontak" className="py-16 sm:py-20 md:py-24 relative">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent" />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="glass-card rounded-2xl sm:rounded-3xl p-6 sm:p-8 md:p-12 text-center"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3 sm:mb-4">
            Siap Kelola Keuangan?
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base md:text-lg mb-6 sm:mb-8 max-w-lg mx-auto px-2">
            Gabung dengan ribuan pengguna yang sudah merasakan kemudahan mengelola keuangan dengan AI.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 max-w-md mx-auto px-2">
            <a href="/login" className="flex-1">
              <Button size="lg" className="w-full gap-2 text-sm sm:text-base">
                Mulai Gratis <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
              </Button>
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ─── FOOTER ──────────────────────────────────
function Footer() {
  return (
    <footer className="border-t border-border/50 py-8 sm:py-10 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-6 sm:mb-8">
          <div className="col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg animated-gradient flex items-center justify-center flex-shrink-0">
                <Wallet className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
              </div>
              <span className="font-bold text-base sm:text-lg">WebFinance</span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              AI-Powered Personal Finance Manager. Catat, pantau, dan optimalkan keuangan Anda.
            </p>
          </div>
          {[
            { title: "Produk", links: ["Fitur", "Harga", "Integrasi", "API"] },
            { title: "Perusahaan", links: ["Tentang", "Blog", "Karir", "Kontak"] },
            { title: "Legal", links: ["Privacy", "Terms", "Security", "Cookie"] },
          ].map((col) => (
            <div key={col.title}>
              <h4 className="font-semibold text-sm mb-2 sm:mb-4">{col.title}</h4>
              <ul className="space-y-1.5 sm:space-y-2">
                {col.links.map((link) => (
                  <li key={link}>
                    <a href="#" className="text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors">
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-border/50 pt-6 sm:pt-8 text-center text-xs sm:text-sm text-muted-foreground">
          © 2026 WebFinance. All rights reserved.
        </div>
      </div>
    </footer>
  );
}

// ─── MAIN PAGE ──────────────────────────────
export default function Home() {
  return (
    <main
      className="min-h-screen overflow-x-hidden"
      style={{
        WebkitOverflowScrolling: 'touch',
      }}
    >
      <Navbar />
      <Hero />
      <Features />
      <TelegramSection />
      <AIAssistant />
      <Testimonials />
      <Pricing />
      <FAQ />
      <Contact />
      <Footer />
    </main>
  );
}
