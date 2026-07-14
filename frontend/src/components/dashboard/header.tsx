"use client";

import { useState, useRef, useEffect } from "react";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Search, Bell, Moon, Sun, X, Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/authStore";

interface HeaderProps {
  onMenuClick: () => void;
  sidebarCollapsed: boolean;
}

export function DashboardHeader({ onMenuClick, sidebarCollapsed }: HeaderProps) {
  const { theme, setTheme } = useTheme();
  const { user } = useAuthStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Close notification dropdown on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [notifOpen]);

  // Focus search input when mobile search opens
  useEffect(() => {
    if (searchOpen) setTimeout(() => searchRef.current?.focus(), 100);
  }, [searchOpen]);

  return (
    <>
      <header className={cn(
        "sticky top-0 z-20 bg-background/80 backdrop-blur-xl border-b border-border/50",
        "transition-all duration-300",
      )}>
        <div className="flex items-center justify-between h-14 px-3 sm:px-4 lg:px-6 gap-2">
          {/* Left */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Mobile hamburger */}
            <button
              className="lg:hidden w-9 h-9 rounded-xl hover:bg-accent flex items-center justify-center shrink-0 -ml-1"
              onClick={onMenuClick}
              aria-label="Menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Desktop search */}
            <div className="hidden sm:block relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="Cari transaksi, kategori..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 rounded-xl border border-border/50 bg-muted/30 pl-9 pr-3 text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring focus:bg-background transition-all"
              />
            </div>
          </div>

          {/* Right */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {/* Mobile search toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 sm:hidden"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="w-4 h-4" />
            </Button>

            {/* Theme */}
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              <Sun className={cn("w-4 h-4", theme === "dark" ? "block" : "hidden")} />
              <Moon className={cn("w-4 h-4", theme !== "dark" ? "block" : "hidden")} />
            </Button>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <Button variant="ghost" size="icon" className="w-8 h-8 relative" onClick={() => setNotifOpen(!notifOpen)}>
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-background" />
              </Button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl border border-border/50 bg-card shadow-2xl overflow-hidden z-50"
                  >
                    <div className="p-4 border-b border-border/50 flex items-center justify-between">
                      <h3 className="font-semibold text-sm">Notifikasi</h3>
                      <span className="text-[10px] text-muted-foreground">3 baru</span>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-border/30">
                      {[
                        { text: "Budget Makanan tersisa 20%", time: "1 jam", unread: true },
                        { text: "Tagihan Listrik jatuh tempo 3 hari lagi", time: "3 jam", unread: true },
                        { text: "💰 Pemasukan: Gaji Rp5.000.000 dari Telegram", time: "5 jam", unread: true },
                        { text: "Insight Mingguan: Pengeluaran turun 15%", time: "1 hari", unread: false },
                      ].map((n) => (
                        <div
                          key={n.text}
                          className={cn(
                            "flex items-start gap-3 p-3 transition-colors cursor-pointer",
                            n.unread ? "bg-primary/5" : "hover:bg-accent/30",
                          )}
                        >
                          <div className={cn(
                            "w-2 h-2 rounded-full mt-1.5 shrink-0",
                            n.unread ? "bg-primary" : "bg-transparent",
                          )} />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm">{n.text}</p>
                            <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">{n.time} yang lalu</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="p-3 border-t border-border/50 text-center">
                      <button className="text-xs text-primary hover:underline">Lihat semua</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Avatar */}
            <div className="flex items-center gap-2 ml-1 sm:ml-2 pl-2 border-l border-border/50">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center text-white text-[10px] sm:text-xs font-bold shrink-0">
                {user?.name?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div className="hidden md:block min-w-0 max-w-[120px]">
                <div className="text-xs font-medium truncate">{user?.name || "User"}</div>
                <div className="text-[10px] text-muted-foreground truncate">{user?.email || ""}</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ─── MOBILE SEARCH OVERLAY ─── */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="sm:hidden fixed inset-0 z-50 bg-background"
          >
            <div className="flex items-center gap-2 p-3 border-b border-border/50">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <input
                  ref={searchRef}
                  type="text"
                  placeholder="Cari transaksi, kategori..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border/50 bg-muted/30 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  autoFocus
                />
              </div>
              <button
                onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                className="text-sm text-muted-foreground hover:text-foreground shrink-0 px-2"
              >
                Batal
              </button>
            </div>
            <div className="p-4 text-center text-sm text-muted-foreground pt-12">
              Ketik untuk mencari...
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
