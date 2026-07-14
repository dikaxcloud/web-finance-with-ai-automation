"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { X, Wallet, Copy, Check, ExternalLink, AlertCircle, ChevronDown } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAccount, useDisconnect, useConnect } from "wagmi";
import { InjectedConnector } from "wagmi/connectors/injected";

declare global {
  interface Window {
    ethereum?: any;
    phantom?: any;
    solana?: any;
  }
}

interface WalletOption {
  id: string;
  name: string;
  icon: string;
  desc: string;
  color: string;
  connectorType: "injected" | "coinbase" | "walletconnect" | "phantom";
  url?: string;
}

const WALLETS: WalletOption[] = [
  { id: "metamask", name: "MetaMask", icon: "🦊", desc: "Ethereum & EVM chains", color: "from-orange-400 to-orange-600", connectorType: "injected" },
  { id: "coinbase", name: "Coinbase Wallet", icon: "📱", desc: "Coinbase self-custody wallet", color: "from-blue-400 to-blue-600", connectorType: "coinbase" },
  { id: "trustwallet", name: "Trust Wallet", icon: "✓", desc: "Binance-backed mobile wallet", color: "from-blue-500 to-indigo-600", connectorType: "walletconnect" },
  { id: "rainbow", name: "Rainbow", icon: "🌈", desc: "Ethereum wallet & DeFi portal", color: "from-purple-400 to-pink-500", connectorType: "walletconnect" },
  { id: "phantom", name: "Phantom", icon: "👻", desc: "Solana & Polygon wallet", color: "from-purple-500 to-purple-700", connectorType: "phantom" },
];

const DEFI_APPS = [
  { name: "Uniswap", icon: "🦄", desc: "DEX & Swap", url: "https://app.uniswap.org" },
  { name: "Aave", icon: "🏦", desc: "Lending & Borrowing", url: "https://app.aave.com" },
  { name: "Lido", icon: "🌿", desc: "Liquid Staking", url: "https://stake.lido.fi" },
  { name: "Curve", icon: "📈", desc: "Stablecoin DEX", url: "https://curve.fi" },
  { name: "Compound", icon: "💊", desc: "Yield Protocol", url: "https://app.compound.finance" },
  { name: "PancakeSwap", icon: "🥞", desc: "BSC DEX", url: "https://pancakeswap.finance" },
];

export function WalletConnectModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { address, isConnected, connector: activeConnector } = useAccount();
  const { disconnect } = useDisconnect();
  const { connect: wagmiConnect } = useConnect();
  const [copied, setCopied] = useState(false);
  const [hasMetaMask, setHasMetaMask] = useState(false);
  const [hasPhantom, setHasPhantom] = useState(false);
  const [view, setView] = useState<"main" | "apps">("main");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);

  const WC_PROJECT_ID = typeof window !== "undefined"
    ? process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
    : "";
  const hasWCId = WC_PROJECT_ID && WC_PROJECT_ID !== "YOUR_WALLETCONNECT_PROJECT_ID";

  useEffect(() => {
    // SECURITY: check provider existence only — NEVER validate isMetaMask flag
    // (provider flags are easily spoofed by malicious dapps/fingerprinting)
    setHasMetaMask(typeof window !== "undefined" && !!window.ethereum);
    setHasPhantom(typeof window !== "undefined" && !!window.phantom?.isPhantom);
    if (isConnected) setTimeout(() => onClose(), 500);
  }, [isConnected, onClose]);

  const handleConnectMetaMask = useCallback(async () => {
    setErrorMsg(null);
    setConnecting("MetaMask");

    // Wagmi injected connector — validasi origin provider otomatis oleh EIP-1193
    const injected = new InjectedConnector({
      options: { name: "MetaMask", shimDisconnect: true },
    });

    try {
      // Cek ketersediaan provider — bukan validasi isMetaMask (bisa dipalsukan)
      if (typeof window === "undefined" || !window.ethereum) {
        window.open("https://metamask.io/download", "_blank");
        return;
      }

      await wagmiConnect({ connector: injected });
      // Wagmi handle account state via autoConnect
    } catch (e: any) {
      setErrorMsg(e.code === 4001 ? "Koneksi dibatalkan" : e.message || "Gagal connect");
    } finally {
      setConnecting(null);
    }
  }, [wagmiConnect]);

  const handleConnectCoinbase = useCallback(async () => {
    setErrorMsg(null);
    setConnecting("Coinbase");
    try {
      // Open Coinbase Wallet app or website
      window.open("https://www.coinbase.com/wallet", "_blank");
    } finally {
      setConnecting(null);
    }
  }, []);

  const handleConnectWC = useCallback(async () => {
    if (!hasWCId) {
      setErrorMsg("Setup WalletConnect Project ID di .env.local dulu");
      return;
    }
    setErrorMsg(null);
    setConnecting("WC");
    try {
      // WalletConnect akan buka QR code via wagmi connector
      const { WalletConnectConnector } = await import("wagmi/connectors/walletConnect");
      const wc = new WalletConnectConnector({
        chains: [{ id: 1 }, { id: 137 }, { id: 56 }] as any[],
        options: { projectId: WC_PROJECT_ID },
      });
      await wc.connect();
      window.location.reload();
    } catch (e: any) {
      setErrorMsg(e.message || "Gagal connect WalletConnect");
    } finally {
      setConnecting(null);
    }
  }, [hasWCId, WC_PROJECT_ID]);

  const handleConnectPhantom = useCallback(async () => {
    setErrorMsg(null);
    setConnecting("Phantom");
    try {
      if (typeof window !== "undefined" && window.phantom?.solana) {
        const resp = await window.phantom.solana.connect();
        // Phantom connected successfully — no need to log public key
      } else {
        window.open("https://phantom.app", "_blank");
      }
    } catch (e: any) {
      setErrorMsg(e.message || "Gagal connect Phantom");
    } finally {
      setConnecting(null);
    }
  }, []);

  if (!isOpen) return null;

  if (isConnected && address) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="w-full max-w-md bg-slate-900 border-white/10">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Wallet Connected</CardTitle>
              <button onClick={onClose} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-8 h-8 text-white" />
                </div>
                <p className="font-bold text-lg mb-1">Connected!</p>
                <p className="text-sm text-muted-foreground mb-2">{activeConnector?.name || "Wallet"}</p>
                <div className="flex items-center justify-center gap-2 p-3 rounded-lg bg-white/5 border border-white/10 text-sm font-mono">
                  <span>{address.slice(0,6)}...{address.slice(-4)}</span>
                  <button onClick={() => { navigator.clipboard.writeText(address); setCopied(true); setTimeout(()=>setCopied(false),2000); }} className="text-muted-foreground hover:text-white">
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => { disconnect(); onClose(); }}>Disconnect</Button>
                <Button className="flex-1" onClick={onClose}>Done</Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 0.95 }}>
        <Card className="w-full max-w-md bg-slate-900 border-white/10">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{view === "main" ? "Hubungkan Dompet" : "Integrated Apps"}</CardTitle>
            <div className="flex gap-2">
              {view === "apps" && (
                <button onClick={() => setView("main")} className="text-sm text-muted-foreground hover:text-white">Back</button>
              )}
              <button onClick={onClose} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            {view === "main" && (
              <>
                {/* Wallet List */}
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {/* MetaMask */}
                  <button
                    onClick={handleConnectMetaMask}
                    disabled={connecting !== null}
                    className="w-full p-3 rounded-xl border border-white/10 hover:border-white/20 hover:bg-white/5 transition flex items-center gap-3 disabled:opacity-50"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-xl">
                      🦊
                    </div>
                    <div className="text-left flex-1">
                      <div className="font-medium">MetaMask</div>
                      <div className="text-xs text-muted-foreground">
                        {hasMetaMask ? "Koneksikan dompet Anda" : "Klik untuk install"}
                      </div>
                    </div>
                    {connecting === "MetaMask" ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : !hasMetaMask ? (
                      <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded">Install</span>
                    ) : null}
                  </button>

                  {/* Coinbase Wallet */}
                  <button
                    onClick={handleConnectCoinbase}
                    disabled={connecting !== null}
                    className="w-full p-3 rounded-xl border border-white/10 hover:border-white/20 hover:bg-white/5 transition flex items-center gap-3 disabled:opacity-50"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-xl">
                      📱
                    </div>
                    <div className="text-left flex-1">
                      <div className="font-medium">Coinbase Wallet</div>
                      <div className="text-xs text-muted-foreground">Connect with Coinbase</div>
                    </div>
                    {connecting === "Coinbase" ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : null}
                  </button>

                  {/* Trust Wallet / Rainbow — need WalletConnect ID */}
                  <button
                    onClick={handleConnectWC}
                    disabled={connecting !== null}
                    className="w-full p-3 rounded-xl border border-white/10 hover:border-white/20 hover:bg-white/5 transition flex items-center gap-3 disabled:opacity-50"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xl">
                      ✓
                    </div>
                    <div className="text-left flex-1">
                      <div className="font-medium">Trust Wallet / WalletConnect</div>
                      <div className="text-xs text-muted-foreground">
                        {hasWCId ? "Scan QR dengan mobile wallet" : "Setup WalletConnect ID di .env.local"}
                      </div>
                    </div>
                    {connecting === "WC" ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : null}
                  </button>

                  {/* Phantom */}
                  <button
                    onClick={handleConnectPhantom}
                    disabled={connecting !== null}
                    className="w-full p-3 rounded-xl border border-white/10 hover:border-white/20 hover:bg-white/5 transition flex items-center gap-3 disabled:opacity-50"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center text-xl">
                      👻
                    </div>
                    <div className="text-left flex-1">
                      <div className="font-medium">Phantom</div>
                      <div className="text-xs text-muted-foreground">Solana & Polygon wallet</div>
                    </div>
                    {!hasPhantom && (
                      <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded">Install</span>
                    )}
                  </button>
                </div>

                {/* Integrated Apps Section */}
                <div>
                  <button
                    onClick={() => setView("apps")}
                    className="w-full p-3 rounded-xl border border-white/10 hover:border-white/20 hover:bg-white/5 transition flex items-center gap-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                      ⚡
                    </div>
                    <div className="text-left flex-1">
                      <div className="font-medium">Integrated DeFi Apps</div>
                      <div className="text-xs text-muted-foreground">Uniswap, Aave, Lido, PancakeSwap & more</div>
                    </div>
                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                  </button>
                </div>
              </>
            )}

            {view === "apps" && (
              <div className="grid grid-cols-2 gap-3 max-h-[400px] overflow-y-auto">
                {DEFI_APPS.map((app) => (
                  <a
                    key={app.name}
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-xl border border-white/10 hover:border-white/20 hover:bg-white/5 transition text-center"
                  >
                    <div className="text-3xl mb-2">{app.icon}</div>
                    <div className="font-medium text-sm">{app.name}</div>
                    <div className="text-xs text-muted-foreground">{app.desc}</div>
                  </a>
                ))}
              </div>
            )}

            {/* Info */}
            <div className="text-sm text-muted-foreground space-y-2 p-3 rounded-lg bg-white/5">
              <p><strong>🔑 Cara Baru untuk Masuk</strong></p>
              <p>Hubungkan dompet Anda tanpa perlu membuat akun & kata sandi baru.</p>
              <a href="https://ethereum.org/id/wallets/" target="_blank" className="text-blue-400 hover:underline flex items-center gap-1 text-xs">
                Pelajari lebih lanjut <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
