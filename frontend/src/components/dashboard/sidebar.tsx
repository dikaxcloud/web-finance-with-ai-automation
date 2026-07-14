"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Wallet, ArrowUpRight, ArrowDownLeft, PiggyBank,
  Target, CreditCard, BarChart3, Bot, Settings, HelpCircle,
  ChevronLeft, LogOut, TrendingUp, Receipt,
  Bell, Calendar, Shield, Menu, X, ChevronDown,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard" },
  { icon: ArrowUpRight, label: "Pemasukan", href: "/dashboard/income" },
  { icon: ArrowDownLeft, label: "Pengeluaran", href: "/dashboard/expense" },
  { icon: Receipt, label: "Transaksi", href: "/dashboard/transactions" },
  { icon: Wallet, label: "Budget", href: "/dashboard/budget" },
  { icon: Target, label: "Tabungan", href: "/dashboard/savings" },
  { icon: TrendingUp, label: "Investasi", href: "/dashboard/investments" },
  { icon: CreditCard, label: "Tagihan", href: "/dashboard/bills" },
  { icon: Bot, label: "Telegram AI", href: "/dashboard/telegram" },
  { icon: BarChart3, label: "Laporan", href: "/dashboard/reports" },
  { icon: Calendar, label: "Kalender", href: "/dashboard/calendar" },
  { icon: Shield, label: "Keamanan", href: "/dashboard/security" },
  { icon: Settings, label: "Pengaturan", href: "/dashboard/settings" },
  { icon: HelpCircle, label: "Bantuan", href: "/dashboard/help" },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { logout } = useAuthStore();

  // Lock body scroll when mobile sidebar open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const sidebarW = collapsed ? "w-16" : "w-60";
  const labelShow = !collapsed;

  return (
    <>
      {/* ─── DESKTOP SIDEBAR ─── */}
      <aside
        className={cn(
          "hidden lg:flex fixed left-0 top-0 h-screen z-30 bg-sidebar text-sidebar-foreground flex-col transition-all duration-300",
          sidebarW,
        )}
      >
        {/* Logo */}
        <div className={cn(
          "flex items-center h-14 border-b border-white/5 shrink-0",
          collapsed ? "justify-center px-0" : "px-4",
        )}>
          <Link href="/dashboard" className={cn("flex items-center gap-3", collapsed && "justify-center")}>
            <div className="w-8 h-8 rounded-lg animated-gradient flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <AnimatePresence>
              {labelShow && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  className="font-bold text-sm truncate overflow-hidden whitespace-nowrap"
                >
                  WebFinance
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 scrollbar-thin">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 rounded-xl text-sm transition-all duration-200 relative group",
                    collapsed ? "justify-center h-10 w-10 mx-auto" : "px-3 py-2.5",
                    isActive
                      ? "bg-primary/15 text-primary font-medium"
                      : "text-sidebar-foreground/70 hover:bg-white/5 hover:text-sidebar-foreground",
                  )}
                >
                  <item.icon className={cn("shrink-0", collapsed ? "w-5 h-5" : "w-4 h-4")} />
                  <AnimatePresence>
                    {labelShow && (
                      <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="truncate"
                      >
                        {item.label}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  {/* Active indicator */}
                  {isActive && (
                    <motion.div
                      layoutId="activeTab"
                      className={cn(
                        "absolute bg-primary rounded-full",
                        collapsed ? "left-0 w-1 h-5 top-1/2 -translate-y-1/2" : "left-0 w-1 h-5",
                      )}
                    />
                  )}

                  {/* Tooltip on collapsed */}
                  {collapsed && (
                    <div className="absolute left-full ml-2 px-2.5 py-1.5 bg-popover text-popover-foreground rounded-lg text-xs shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50 pointer-events-none">
                      {item.label}
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="border-t border-white/5 py-3 px-2 space-y-0.5">
          {collapsed ? (
            <button
              onClick={() => { logout(); }}
              className="flex items-center justify-center h-10 w-10 mx-auto rounded-xl text-sidebar-foreground/70 hover:bg-red-500/10 hover:text-red-400 transition-all"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => { logout(); }}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-sidebar-foreground/70 hover:bg-red-500/10 hover:text-red-400 w-full transition-all"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Keluar</span>
            </button>
          )}

          {/* Collapse toggle */}
          <button
            onClick={onToggle}
            className="flex items-center justify-center h-8 w-full rounded-xl text-sidebar-foreground/50 hover:bg-white/5 hover:text-sidebar-foreground transition-all mt-1"
          >
            <ChevronLeft className={cn("w-4 h-4 transition-transform duration-300", collapsed && "rotate-180")} />
          </button>
        </div>
      </aside>

      {/* ─── MOBILE SIDEBAR OVERLAY ─── */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 bg-black/60 z-40"
            onClick={onMobileClose}
          />
        )}
      </AnimatePresence>

      {/* ─── MOBILE SIDEBAR DRAWER ─── */}
      <motion.aside
        initial={false}
        animate={{ x: mobileOpen ? 0 : -300 }}
        transition={{ type: "spring", stiffness: 350, damping: 30 }}
        className="lg:hidden fixed left-0 top-0 h-full w-72 z-50 bg-sidebar text-sidebar-foreground flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between h-14 px-4 border-b border-white/5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg animated-gradient flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm">WebFinance</span>
          </div>
          <button
            onClick={onMobileClose}
            className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5 scrollbar-thin">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} onClick={onMobileClose}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-3 rounded-xl text-sm transition-all",
                    isActive
                      ? "bg-primary/15 text-primary font-medium"
                      : "text-sidebar-foreground/70 hover:bg-white/5 hover:text-sidebar-foreground",
                  )}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {isActive && (
                    <motion.div layoutId="activeTabMobile" className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="border-t border-white/5 py-3 px-3">
          <button
            onClick={() => { logout(); onMobileClose(); }}
            className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-sidebar-foreground/70 hover:bg-red-500/10 hover:text-red-400 w-full transition-all"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </motion.aside>
    </>
  );
}
