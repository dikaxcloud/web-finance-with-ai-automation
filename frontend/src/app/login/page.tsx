"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Wallet, Bot, Shield, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore, setTokens } from "@/store/authStore";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001/api/v1";

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.push("/dashboard");
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    const code = searchParams.get("code");
    const accessToken = searchParams.get("access_token");
    const refreshToken = searchParams.get("refresh_token");

    // ⚠️ Hapus token/code dari URL biar ga bocor ke browser history, referer header, atau cached
    if (accessToken || refreshToken || code) {
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
    }

    // Handle redirect from backend with tokens — store in-memory (via setTokens)
    if (accessToken && refreshToken) {
      setIsGoogleLoading(true);
      setTokens(accessToken, refreshToken);
      // Clean URL immediately
      checkAuth().then(() => router.push("/dashboard"));
      return;
    }

    // Handle OAuth code exchange via backend
    if (code) {
      setIsGoogleLoading(true);
      // Call backend without exposing code in URL parameters
      fetch(`${API_URL}/auth/google/callback?code=${code}`, {
        credentials: "include",
      })
        .then((res) => {
          if (!res.ok) throw new Error("Auth failed");
          return res.json();
        })
        .then((data) => {
          if (data.access_token) {
            setTokens(data.access_token, data.refresh_token);
            checkAuth().then(() => router.push("/dashboard"));
          }
        })
        .catch(() => setIsGoogleLoading(false));
    }
  }, [searchParams, checkAuth, router]);

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/google/login`, {
        credentials: "include"
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
    } catch (e) {
      console.error("Login error:", e);
    }
    setIsGoogleLoading(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-hidden safe-area-inset-bottom">
      {/* Left - Branding (unchanged) */}
      <div className="hidden lg:flex lg:flex-1 bg-gradient-to-br from-primary via-purple-600 to-pink-500 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-20 left-20 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-white/5 rounded-full blur-3xl" />
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-2 h-2 bg-white/20 rounded-full"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
              animate={{ y: [0, -30, 0], opacity: [0.2, 0.5, 0.2] }}
              transition={{ duration: Math.random() * 3 + 2, repeat: Infinity }}
            />
          ))}
        </div>

        <div className="relative z-10 flex flex-col justify-center px-12 lg:px-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 mb-12"
          >
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center">
              <Wallet className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-white">WebFinance</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl font-bold text-white mb-6"
          >
            Kelola Keuangan<br />
            dengan <span className="text-yellow-300">AI & Telegram</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-white/70 text-lg mb-12 max-w-md"
          >
            Catat pemasukan & pengeluaran cukup lewat Telegram. Dashboard real-time dengan AI insights.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="space-y-4"
          >
            {[
              { icon: Bot, text: "AI Agent via Telegram" },
              { icon: Shield, text: "Enterprise Grade Security" },
              { icon: Wallet, text: "Multi-account & Budget Planner" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-white/80">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <item.icon className="w-4 h-4" />
                </div>
                <span>{item.text}</span>
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Right - Login Form */}
      <div className="flex-1 flex items-center justify-center px-4 sm:px-6 md:px-8 py-4 sm:py-6 md:py-8 bg-background min-h-screen lg:min-h-auto safe-area-inset-top safe-area-inset-bottom">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg"
        >
          <a href="/" className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground hover:text-foreground mb-6 sm:mb-8 lg:hidden">
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Kembali
          </a>

          <div className="text-center mb-6 sm:mb-8">
            <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-2xl animated-gradient flex items-center justify-center mx-auto mb-3 sm:mb-4 lg:hidden">
              <Wallet className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-white" />
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold mb-1.5 sm:mb-2">Selamat Datang</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">Mulai kelola keuangan Anda dengan AI</p>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <Button
              variant="outline"
              size="lg"
              className="w-full gap-2 sm:gap-3 h-9 sm:h-10 md:h-12 text-xs sm:text-sm touch-manipulation"
              onClick={handleGoogleLogin}
              disabled={isGoogleLoading}
            >
              {isGoogleLoading ? (
                <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-muted-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
              )}
              {isGoogleLoading ? "Memproses..." : "Lanjutkan dengan Google"}
            </Button>

            <div className="relative my-4 sm:my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[10px] sm:text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Tidak perlu daftar manual</span>
              </div>
            </div>

            <p className="text-[10px] sm:text-xs text-center text-muted-foreground leading-relaxed">
              Dengan melanjutkan, Anda menyetujui{" "}
              <a href="#" className="underline hover:text-foreground">Syarat & Ketentuan</a>{" "}
              dan{" "}
              <a href="#" className="underline hover:text-foreground">Kebijakan Privasi</a>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
