"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import {
  Wallet, TrendingUp, TrendingDown, Zap,
  ChevronRight, RefreshCw, AlertCircle,
  PieChart, ExternalLink, Coins, Plus,
  Trash2,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WalletConnectModal } from "@/components/web3/WalletConnectModal";
import { useAccount, useDisconnect, useNetwork, useSwitchNetwork } from "wagmi";
import { createPublicClient, http } from "viem";
import { mainnet, polygon, bsc } from "wagmi/chains";
import { web3Api } from "@/services/web3Api";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

const CHAIN_RPC: Record<string, { client: ReturnType<typeof createPublicClient>; name: string; native: string }> = {
  ethereum: { client: createPublicClient({ chain: mainnet, transport: http() }), name: "Ethereum", native: "ETH" },
  polygon: { client: createPublicClient({ chain: polygon, transport: http() }), name: "Polygon", native: "MATIC" },
  bsc: { client: createPublicClient({ chain: bsc, transport: http() }), name: "BSC", native: "BNB" },
};

const NATIVE_PRICES: Record<string, number> = { ETH: 3200, MATIC: 0.55, BNB: 580 };

function Skeleton({ className }: { className?: string }) {
  return <div className={`rounded-xl bg-muted/50 animate-pulse ${className}`} />;
}

// ─── Stat ───
function StatCard({ icon: Icon, label, value, sub, color, loading }: {
  icon: any; label: string; value: string; sub?: string; color: string; loading?: boolean;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${color} flex items-center justify-center`}>
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
        </div>
        {!loading && sub && <span className="text-xs text-muted-foreground">{sub}</span>}
      </div>
      {loading ? <Skeleton className="h-7 sm:h-8 w-28 mb-1" /> : <div className="text-lg sm:text-xl font-bold mb-0.5">{value}</div>}
      <div className="text-xs sm:text-sm text-muted-foreground">{label}</div>
    </motion.div>
  );
}

// ─── Holding row ───
function HoldingRow({ symbol, name, balance, usd, price, chain, change }: {
  symbol: string; name: string; balance: string; usd: string; price: string; chain: string; change?: number;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-accent/30 transition-colors gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs shrink-0">
          {symbol[0]}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">{name}</div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>{chain}</span>
            {change !== undefined && (
              <span className={change >= 0 ? "text-green-500" : "text-red-500"}>
                {change >= 0 ? "+" : ""}{change.toFixed(2)}%
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-sm font-bold">{usd}</div>
        <div className="text-xs text-muted-foreground">{balance} {symbol}</div>
      </div>
    </motion.div>
  );
}

// ─── Chain badge ───
const CHAIN_COLORS: Record<string, string> = {
  ethereum: "bg-blue-500/10 text-blue-500 border-blue-500/30",
  polygon: "bg-purple-500/10 text-purple-500 border-purple-500/30",
  bsc: "bg-yellow-500/10 text-yellow-600 border-yellow-500/30",
};

// ─── MAIN PAGE ───
export default function InvestmentsPage() {
  const { address, isConnected } = useAccount();
  const { chain } = useNetwork();
  const { disconnect } = useDisconnect();
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  // Saved wallets from backend
  const [savedWallets, setSavedWallets] = useState<any[]>([]);
  const [loadingWallets, setLoadingWallets] = useState(true);

  // Portfolio from backend
  const [portfolio, setPortfolio] = useState<any>(null);
  const [loadingPortfolio, setLoadingPortfolio] = useState(false);

  // Holdings from backend
  const [holdings, setHoldings] = useState<any[]>([]);
  const [loadingHoldings, setLoadingHoldings] = useState(false);

  // Chain allocation
  const [allocation, setAllocation] = useState<any>(null);
  const [loadingAlloc, setLoadingAlloc] = useState(false);

  // Live prices from CoinGecko
  const [livePrices, setLivePrices] = useState<Record<string, { price_usd: number; change_24h: number }>>({});

  // Active tab
  const [activeTab, setActiveTab] = useState("portfolio");
  const addressRef = useRef(address);

  // Fetch saved wallets
  const fetchWallets = useCallback(async () => {
    try { const d = await web3Api.listWallets(); setSavedWallets(d); }
    catch (e) { console.error("fetchWallets:", e); } finally { setLoadingWallets(false); }
  }, []);

  const fetchPortfolio = useCallback(async () => {
    setLoadingPortfolio(true);
    try { const d = await web3Api.getPortfolioSummary(); setPortfolio(d); }
    catch (e) { console.error("fetchPortfolio:", e); } finally { setLoadingPortfolio(false); }
  }, []);

  const fetchHoldings = useCallback(async () => {
    setLoadingHoldings(true);
    try { const d = await web3Api.getPortfolioHoldings(); setHoldings(d); }
    catch (e) { console.error("fetchHoldings:", e); } finally { setLoadingHoldings(false); }
  }, []);

  const fetchAllocation = useCallback(async () => {
    setLoadingAlloc(true);
    try { const d = await web3Api.getPortfolioAllocation(); setAllocation(d); }
    catch (e) { console.error("fetchAllocation:", e); } finally { setLoadingAlloc(false); }
  }, []);

  const fetchLivePrices = useCallback(async () => {
    try { const d = await web3Api.getPrices(); const m: Record<string, {price_usd:number; change_24h:number}> = {}; d.forEach((p: any) => { m[p.symbol] = { price_usd: p.price_usd, change_24h: p.change_24h }; }); setLivePrices(m); }
    catch (e) { console.error("fetchPrices:", e); }
  }, []);

  useEffect(() => { fetchWallets(); fetchLivePrices(); }, [fetchWallets, fetchLivePrices]);

  useEffect(() => {
    if (savedWallets.length > 0) { fetchPortfolio(); fetchHoldings(); fetchAllocation(); }
  }, [savedWallets, fetchPortfolio, fetchHoldings, fetchAllocation]);

  // Auto-refresh prices every 120s
  useEffect(() => {
    const iv = setInterval(() => fetchLivePrices(), 120_000);
    return () => clearInterval(iv);
  }, [fetchLivePrices]);

  // When wallet connects, save to backend once
  useEffect(() => {
    if (!address || address === "0x" || address === addressRef.current) return;
    addressRef.current = address;

    const saveAndFetch = async () => {
      const chainId = chain?.id || 1;
      const chainName = chainId === 137 ? "polygon" : chainId === 56 ? "bsc" : "ethereum";

      try { await web3Api.connectWallet(address, chainName); await fetchWallets(); } catch (e) { console.error("connectWallet:", e); }

      // Fetch native balance from chain — live price from backend
      try {
        const rpc = CHAIN_RPC[chainName] || CHAIN_RPC.ethereum;
        const bal = await rpc.client.getBalance({ address: address as `0x${string}` });
        const nativeBal = parseFloat((Number(bal) / 1e18).toFixed(6));
        const nativeSym = rpc.native;
        const price = livePrices[nativeSym]?.price_usd || NATIVE_PRICES[nativeSym] || 0;
        if (nativeBal > 0) {
          setHoldings((prev) => prev.length === 0 ? [{
            token_symbol: nativeSym, token_name: rpc.name, chain: chainName,
            balance: nativeBal, balance_usd: nativeBal * price, price_usd: price, change_24h: livePrices[nativeSym]?.change_24h || 0,
          }] : prev);
        }
      } catch (e) { console.error('fetch native balance:', e) }
    };
    saveAndFetch();
  }, [address, fetchWallets, chain, livePrices]);

  const disconnectWallet = async (id: string) => {
    try { await web3Api.disconnectWallet(id); toast("Wallet disconnected", "success"); await fetchWallets(); }
    catch { toast("Failed to disconnect", "error"); }
  };

  const refreshAll = () => { fetchPortfolio(); fetchHoldings(); fetchAllocation(); };

  const totalUsd = portfolio?.total_balance_usd || holdings.reduce((s: number, h: any) => s + (h.balance_usd || 0), 0);
  const formatUSD = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      <WalletConnectModal isOpen={walletModalOpen} onClose={() => setWalletModalOpen(false)} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl md:text-2xl font-bold">Web3 Investments</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            {isConnected ? `${address?.slice(0,6)}...${address?.slice(-4)}` : "Connect wallet to track portfolio"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={refreshAll} className="h-8 w-8 p-0">
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
          {isConnected && (
            <Button variant="outline" size="sm" onClick={() => disconnect()} className="text-xs h-8">Disconnect</Button>
          )}
          <Button size="sm" onClick={() => setWalletModalOpen(true)} className="gap-1.5 text-xs h-8 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600">
            <Wallet className="w-3.5 h-3.5" />
            {isConnected ? "Save Wallet" : "Connect"}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon={Wallet} label="Total Portfolio" value={formatUSD(totalUsd)} sub="Live" color="bg-gradient-to-br from-blue-500 to-blue-600"
          loading={loadingPortfolio && savedWallets.length > 0} />
        <StatCard icon={Coins} label="Tokens" value={String(holdings.length)} sub="Assets" color="bg-gradient-to-br from-green-500 to-green-600"
          loading={loadingHoldings && savedWallets.length > 0} />
        <StatCard icon={PieChart} label="Chains" value={String(allocation?.by_chain?.length || 0)} sub={allocation ? formatUSD(allocation.total_usd) : "—"}
          color="bg-gradient-to-br from-purple-500 to-purple-600" />
        <StatCard icon={Zap} label="Wallets" value={String(savedWallets.length)} sub={isConnected ? "MetaMask" : "—"}
          color="bg-gradient-to-br from-orange-500 to-orange-600" />
      </div>

      {/* Saved wallets */}
      {savedWallets.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {savedWallets.map((w: any) => (
            <Badge key={w.id} variant="outline" className={`gap-1.5 text-xs py-1 px-2.5 ${CHAIN_COLORS[w.chain] || "bg-muted/50"}`}>
              <Wallet className="w-3 h-3" />
              {w.address || `${w.wallet_address?.slice(0,6)}...${w.wallet_address?.slice(-4)}`}
              <button onClick={() => disconnectWallet(w.id)} className="ml-0.5 hover:text-red-500">
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border overflow-x-auto">
        {(["portfolio", "holdings", "allocation"] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize whitespace-nowrap transition-colors ${
              activeTab === tab ? "text-foreground border-b-2 border-primary -mb-px" : "text-muted-foreground hover:text-foreground"
            }`}>
            {tab === "holdings" ? "Token Holdings" : tab === "allocation" ? "Allocation" : "Portfolio"}
          </button>
        ))}
      </div>

      {/* ─── PORTFOLIO TAB ─── */}
      {activeTab === "portfolio" && (
        <div className="grid lg:grid-cols-3 gap-4 sm:gap-5">
          <div className="lg:col-span-2 space-y-4">
            {!isConnected && savedWallets.length === 0 ? (
              <Card>
                <CardContent className="py-14 sm:py-20 text-center">
                  <Wallet className="w-10 h-10 sm:w-12 sm:h-12 text-muted-foreground mx-auto mb-3 sm:mb-4" />
                  <p className="text-sm sm:text-base font-medium mb-1">No wallet connected</p>
                  <p className="text-xs sm:text-sm text-muted-foreground mb-4 sm:mb-6">Connect MetaMask or save a wallet to track your portfolio</p>
                  <div className="flex gap-2 justify-center">
                    <Button size="sm" onClick={() => setWalletModalOpen(true)} className="gap-1.5 bg-gradient-to-r from-blue-500 to-purple-500">
                      <Wallet className="w-3.5 h-3.5" /> Connect Wallet
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Connected wallet card */}
                {isConnected && address && (
                  <Card>
                    <CardContent className="p-4 sm:p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
                            <Wallet className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                          </div>
                          <div>
                            <div className="text-sm font-medium">{address.slice(0,6)}...{address.slice(-4)}</div>
                            <div className="text-xs text-muted-foreground">Connected via MetaMask</div>
                          </div>
                        </div>
                        <span className="text-xs bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full">Live</span>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Holdings summary */}
                {holdings.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2 sm:pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm">Portfolio Holdings</CardTitle>
                        <span className="text-xs text-muted-foreground">{holdings.length} tokens</span>
                      </div>
                    </CardHeader>
                    <CardContent className="px-2 sm:px-6 divide-y divide-border/50">
                      {holdings.map((h: any, i: number) => (
                        <HoldingRow key={h.id || i}
                          symbol={h.token_symbol}
                          name={h.token_name || h.token_symbol}
                          balance={h.balance?.toFixed?.(4) || String(h.balance)}
                          usd={formatUSD(h.balance_usd || 0)}
                          price={formatUSD(h.price_usd || 0)}
                          chain={h.chain}
                        />
                      ))}
                    </CardContent>
                  </Card>
                )}

                {/* Wallets saved */}
                <Card>
                  <CardHeader className="pb-2 sm:pb-3">
                    <CardTitle className="text-sm">Saved Wallets</CardTitle>
                    <CardDescription className="text-xs">{savedWallets.length} wallet{savedWallets.length !== 1 ? "s" : ""}</CardDescription>
                  </CardHeader>
                  <CardContent className="px-2 sm:px-6 space-y-1">
                    {loadingWallets ? (
                      <Skeleton className="h-10" />
                    ) : savedWallets.length === 0 ? (
                      <div className="py-4 text-center text-sm text-muted-foreground">No wallets saved yet. Connect MetaMask and save.</div>
                    ) : (
                      savedWallets.map((w: any) => (
                        <div key={w.id} className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-accent/30 transition-colors gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <Wallet className="w-4 h-4 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{w.wallet_address?.slice(0,6)}...{w.wallet_address?.slice(-4)}</div>
                              <div className="text-xs text-muted-foreground capitalize">{w.chain}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-medium">{formatUSD(w.balance_usd || 0)}</span>
                            <button onClick={() => disconnectWallet(w.id)} className="p-1 hover:bg-red-500/10 rounded-lg">
                              <Trash2 className="w-3 h-3 text-red-400" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {portfolio && (
              <Card>
                <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><PieChart className="w-4 h-4" /> Top Holdings</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {portfolio.top_holdings?.length > 0 ? portfolio.top_holdings.slice(0, 5).map((h: any, i: number) => {
                    const pct = totalUsd > 0 ? ((h.balance_usd / totalUsd) * 100).toFixed(1) : "0";
                    return (
                      <div key={i} className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium truncate">{h.token_symbol}</span>
                        <span className="text-muted-foreground tabular-nums">${h.balance_usd?.toFixed(2)} ({pct}%)</span>
                      </div>
                    );
                  }) : (
                    <div className="text-xs text-muted-foreground text-center py-4">No holdings data</div>
                  )}
                </CardContent>
              </Card>
            )}

            {allocation && allocation.by_chain?.length > 0 && (
              <Card>
                <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><PieChart className="w-4 h-4" /> Chain</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {allocation.by_chain.map((c: any) => (
                    <div key={c.chain}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium capitalize">{c.chain}</span>
                        <span className="text-muted-foreground">{c.percentage.toFixed(1)}% · {formatUSD(c.balance_usd)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${c.percentage}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500" />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="pb-2 sm:pb-3"><CardTitle className="flex items-center gap-2 text-sm"><AlertCircle className="w-4 h-4" /> Info</CardTitle></CardHeader>
              <CardContent className="text-xs sm:text-sm text-muted-foreground space-y-1.5">
                <p>• Real on-chain balance via viem</p>
                <p>• Wallets saved to database</p>
                <p>• Multi-chain: Ethereum, Polygon, BSC</p>
                <p>• Switch network in MetaMask</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ─── HOLDINGS TAB ─── */}
      {activeTab === "holdings" && (
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Token Holdings</CardTitle>
              <Button variant="ghost" size="sm" onClick={refreshAll} className="gap-1 text-xs"><RefreshCw className="w-3 h-3" /> Refresh</Button>
            </div>
            <CardDescription className="text-xs">{holdings.length} tokens tracked{portfolio ? ` · ${formatUSD(totalUsd)} total` : ""}</CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {loadingHoldings ? (
              <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
            ) : holdings.length > 0 ? (
              <div className="divide-y divide-border/50">
                {holdings.map((h: any, i: number) => (
                  <HoldingRow key={h.id || i} symbol={h.token_symbol} name={h.token_name || h.token_symbol}
                    balance={h.balance?.toFixed?.(4) || String(h.balance)} usd={formatUSD(h.balance_usd || 0)}
                    price={formatUSD(h.price_usd || 0)} chain={h.chain} change={0} />
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Coins className="w-8 h-8 mx-auto mb-3 opacity-50" />
                <p className="font-medium">No token holdings</p>
                <p className="text-xs mt-1">Connect a wallet with tokens or add manually</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ─── ALLOCATION TAB ─── */}
      {activeTab === "allocation" && (
        <div className="grid lg:grid-cols-2 gap-4 sm:gap-5">
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <CardTitle className="flex items-center gap-2 text-sm"><PieChart className="w-4 h-4" /> By Chain</CardTitle>
              <CardDescription className="text-xs">{allocation ? formatUSD(allocation.total_usd) : "—"} total</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingAlloc ? (
                <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-6" />)}</div>
              ) : allocation?.by_chain?.length > 0 ? (
                allocation.by_chain.map((c: any) => (
                  <div key={c.chain}>
                    <div className="flex items-center justify-between text-xs sm:text-sm mb-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={`text-[10px] h-5 capitalize ${CHAIN_COLORS[c.chain] || "bg-muted/50"}`}>{c.chain}</Badge>
                        <span className="font-medium">{formatUSD(c.balance_usd)}</span>
                      </div>
                      <span className="text-muted-foreground tabular-nums">{c.percentage.toFixed(1)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${c.percentage}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500" />
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">No allocation data</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-sm"><Coins className="w-4 h-4" /> Market Prices</CardTitle>
                <button onClick={fetchLivePrices} className="p-1 hover:bg-accent rounded-lg"><RefreshCw className="w-3 h-3 text-muted-foreground" /></button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {[
                { name: "Ethereum", sym: "ETH" },
                { name: "Polygon", sym: "MATIC" },
                { name: "BNB", sym: "BNB" },
                { name: "Solana", sym: "SOL" },
              ].map((c) => {
                const lp = livePrices[c.sym];
                const price = lp?.price_usd || NATIVE_PRICES[c.sym] || 0;
                const change = lp?.change_24h;
                return (
                  <div key={c.sym} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <div className="flex items-center gap-2 text-sm">
                      <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">{c.sym[0]}</div>
                      <span className="font-medium">{c.name}</span>
                      <span className="text-muted-foreground">{c.sym}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold tabular-nums">${price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      {change !== undefined && (
                        <div className={`text-[10px] ${change >= 0 ? "text-green-500" : "text-red-500"}`}>
                          {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(2)}%
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
