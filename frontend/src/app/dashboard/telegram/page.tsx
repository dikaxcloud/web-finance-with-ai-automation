"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Check, X, Link2, Unlink, MessageCircle, ExternalLink, Loader2, Smartphone, Search, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import api from "@/lib/api";

export default function TelegramPage() {
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [detectedChats, setDetectedChats] = useState<any[]>([]);
  const [step, setStep] = useState<"connect" | "done">("connect");
  const [detecting, setDetecting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [detectError, setDetectError] = useState("");
  const [bots, setBots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadBots(); }, []);

  useEffect(() => {
    if (bots.length === 0) return;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.post("/telegram/poll");
        if (data.processed > 0) { toast(`${data.processed} transaksi baru dari Telegram!`, "success"); loadBots(); }
      } catch (e) { console.error("telegram poll error:", e); }
    }, 15000);
    return () => clearInterval(interval);
  }, [bots.length]);

  const loadBots = async () => {
    try { const { data } = await api.get("/telegram/bots"); setBots(data); if (data.length > 0) setStep("done"); }
    catch (e) { console.error("load bots:", e); } finally { setLoading(false); }
  };

  // Auto-detect Chat ID dari bot token
  const handleDetect = async () => {
    if (!botToken) { toast("Masukkan Bot Token dulu", "error"); return; }
    setDetecting(true);
    setDetectError("");
    setDetectedChats([]);
    try {
      const { data } = await api.post("/telegram/detect-chat", { bot_token: botToken });
      if (data.found && data.chats) {
        setDetectedChats(data.chats);
        setChatId(data.chats[0].chat_id); // pilih yg pertama
        toast(data.message, "success");
      } else {
        setDetectError(data.message || "Belum ada chat. Kirim pesan ke bot dulu.");
        toast(data.message || "Gagal mendeteksi chat", "error");
      }
    } catch (e: any) {
      const msg = e.response?.data?.detail || "Gagal verifikasi token";
      setDetectError(msg);
      toast(msg, "error");
    } finally { setDetecting(false); }
  };

  const handleConnect = async () => {
    if (!botToken || !chatId) { toast("Deteksi chat dulu", "error"); return; }
    setConnecting(true);
    try {
      const { data } = await api.post("/telegram/connect", { bot_token: botToken, chat_id: chatId });
      toast(data.message || "Bot berhasil terhubung!", "success");
      await loadBots(); setStep("done"); setBotToken(""); setChatId(""); setDetectedChats([]);
    } catch (e: any) { toast(e.response?.data?.detail || "Gagal menghubungkan bot", "error"); }
    finally { setConnecting(false); }
  };

  const handleDisconnect = async (id: string) => {
    try { await api.delete(`/telegram/bots/${id}`); toast("Bot diputuskan", "success"); await loadBots(); if (bots.length <= 1) setStep("connect"); }
    catch { toast("Gagal memutuskan bot", "error"); }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-500/10 flex items-center justify-center shrink-0">
          <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500" />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl md:text-2xl font-bold">Telegram AI Agent</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Catat transaksi langsung dari Telegram — chatbot AI otomatis memahami pesan Anda</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : bots.length > 0 && step === "done" ? (
        <ConnectedView bots={bots} onDisconnect={handleDisconnect} onAddAnother={() => setStep("connect")} />
      ) : (
        <ConnectView
          botToken={botToken} setBotToken={setBotToken}
          chatId={chatId} setChatId={setChatId}
          detectedChats={detectedChats} setDetectedChats={setDetectedChats}
          detectError={detectError}
          detecting={detecting}
          connecting={connecting}
          onDetect={handleDetect}
          onConnect={handleConnect}
        />
      )}
    </div>
  );
}

function ConnectView({
  botToken, setBotToken,
  chatId, setChatId,
  detectedChats, setDetectedChats,
  detectError,
  detecting, connecting,
  onDetect, onConnect,
}: {
  botToken: string; setBotToken: (v: string) => void;
  chatId: string; setChatId: (v: string) => void;
  detectedChats: any[]; setDetectedChats: (v: any[]) => void;
  detectError: string;
  detecting: boolean; connecting: boolean;
  onDetect: () => void; onConnect: () => void;
}) {
  const tokenDone = detectedChats.length > 0;
  const [manualMode, setManualMode] = useState(false);

  return (
    <div className="grid lg:grid-cols-2 gap-4 sm:gap-6">
      <Card>
        <CardHeader className="pb-2 sm:pb-3">
          <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
            <Link2 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500" />
            Hubungkan Bot
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Step 1: Bot Token */}
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${tokenDone ? "bg-green-500 text-white" : "bg-primary text-primary-foreground"}`}>
                {tokenDone ? <Check className="w-3 h-3" /> : "1"}
              </div>
              <label className="text-xs font-medium text-muted-foreground">Bot Token <span className="text-blue-500">(dari @BotFather)</span></label>
              {tokenDone && <span className="text-[10px] text-green-500">✓ Valid</span>}
            </div>
            <div className="flex gap-2">
              <input type="text" placeholder="1234567890:ABCdefGHIjklmNOPqrSTUvWXyz"
                value={botToken} onChange={(e) => { setBotToken(e.target.value); setDetectedChats([]); }}
                className="flex-1 h-10 sm:h-11 px-3 sm:px-4 text-xs sm:text-sm bg-muted/50 rounded-xl border border-border/50 focus:border-blue-500 focus:outline-none font-mono disabled:opacity-50"
                disabled={tokenDone} />
              {!tokenDone ? (
                <Button size="sm" onClick={onDetect} disabled={detecting || !botToken} className="h-10 sm:h-11 gap-1.5 shrink-0">
                  {detecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  Deteksi
                </Button>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => { setBotToken(""); setDetectedChats([]); setChatId(""); }} className="h-10 sm:h-11 shrink-0">
                  <X className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>

            {/* Error state with manual option */}
            {detectError && !tokenDone && (
              <div className="mt-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/20">
                <div className="flex items-start gap-2 text-xs">
                  <X className="w-3 h-3 text-red-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-red-600 font-medium text-[10px] mb-0.5">Gagal mendeteksi</p>
                    <p className="text-muted-foreground">{detectError}</p>
                    <p className="text-muted-foreground mt-1">
                      Kirim pesan apa saja ke bot Telegram kamu, lalu klik Deteksi lagi.
                    </p>
                    <Button variant="outline" size="sm" className="mt-2 h-7 text-xs gap-1"
                      onClick={() => setManualMode(!manualMode)}>
                      <Smartphone className="w-3 h-3" />
                      {manualMode ? "Tutup" : "Masukkan Manual Chat ID"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Manual Chat ID input */}
          {manualMode && !tokenDone && (
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground">
                  <Smartphone className="w-3 h-3" />
                </div>
                <label className="text-xs font-medium text-muted-foreground">Chat ID (Manual)</label>
              </div>
              <p className="text-[10px] text-muted-foreground mb-2">
                Dapatkan Chat ID: kirim pesan ke bot, buka <code className="text-blue-500 break-all">
                https://api.telegram.org/bot&lt;TOKEN&gt;/getUpdates</code> di browser, cari angka <code className="text-blue-500">chat.id</code>
              </p>
              <div className="flex gap-2">
                <input type="text" placeholder="123456789"
                  value={chatId} onChange={(e) => setChatId(e.target.value)}
                  className="flex-1 h-10 sm:h-11 px-3 sm:px-4 text-xs sm:text-sm bg-muted/50 rounded-xl border border-border/50 focus:border-blue-500 focus:outline-none font-mono" />
                <Button size="sm" onClick={onConnect} disabled={connecting || !chatId || !botToken} className="h-10 sm:h-11 shrink-0 gap-1.5">
                  {connecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                  Hubungkan
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Pilih Chat */}
          {detectedChats.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center text-white text-[10px] font-bold">
                  <Check className="w-3 h-3" />
                </div>
                <label className="text-xs font-medium text-muted-foreground">Pilih Chat</label>
              </div>
              <div className="space-y-1.5">
                {detectedChats.map((c: any) => (
                  <button key={c.chat_id} onClick={() => setChatId(c.chat_id)}
                    className={`w-full flex items-center gap-3 p-2.5 sm:p-3 rounded-xl border transition-all text-left ${
                      chatId === c.chat_id
                        ? "border-blue-500 bg-blue-500/10"
                        : "border-border/50 hover:border-border bg-muted/30"
                    }`}>
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs shrink-0">
                      {c.type === "group" || c.type === "supergroup" ? "👥" : c.type === "channel" ? "📢" : "💬"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-medium truncate">{c.title || c.chat_id}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {c.type === "private" ? "Personal Chat" : c.type === "group" ? "Group" : c.type === "supergroup" ? "Supergroup" : "Channel"}
                        {c.username ? ` · @${c.username}` : ""}
                      </div>
                    </div>
                    {chatId === c.chat_id && <Check className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
                  </button>
                ))}
              </div>

              <Button onClick={onConnect} disabled={connecting || !chatId} className="w-full h-10 sm:h-12 gap-2 text-xs sm:text-sm mt-3">
                {connecting ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Menghubungkan...</>
                  : <><Link2 className="w-3.5 h-3.5" /> Hubungkan Bot</>}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview */}
      <div className="space-y-3 sm:space-y-4">
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center gap-2.5 sm:gap-3 mb-3 sm:mb-4">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-500 flex items-center justify-center">
                <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div>
                <div className="font-semibold text-xs sm:text-sm">WebFinance Bot</div>
                <div className="text-[10px] sm:text-xs text-green-500">● Online</div>
              </div>
            </div>
            <div className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm">
              <div className="glass rounded-2xl rounded-bl-sm p-2.5 sm:p-3 max-w-[85%] text-muted-foreground">
                Halo! Kirim pesan untuk mencatat transaksi
              </div>
              <div className="glass rounded-2xl rounded-br-sm p-2.5 sm:p-3 max-w-[85%] ml-auto bg-blue-500/10">
                tadi makan di KFC habis 85 ribu
              </div>
              <div className="glass rounded-2xl rounded-bl-sm p-2.5 sm:p-3 max-w-[85%]">
                ✅ <span className="text-green-500">Rp85.000</span> · Food · KFC
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium mb-1.5 sm:mb-2">
              <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-500" />
              Bot bisa memahami:
            </div>
            <div className="text-[10px] sm:text-xs text-muted-foreground space-y-0.5 sm:space-y-1">
              <div>• "Pengeluaran 25 ribu makan siang"</div>
              <div>• "Pemasukan 5 juta gaji"</div>
              <div>• "Bayar listrik 350 ribu"</div>
              <div>• "tadi di KFC habis 85"</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ConnectedView({ bots, onDisconnect, onAddAnother }: { bots: any[]; onDisconnect: (id: string) => void; onAddAnother: () => void }) {
  return (
    <div className="space-y-3 sm:space-y-4">
      {bots.map((bot) => (
        <motion.div key={bot.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-xl sm:rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-green-500/10 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-green-500" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm sm:text-base">@{bot.bot_username || "Telegram Bot"}</span>
                  <Badge className="text-[10px] h-5 bg-green-500/10 text-green-500 border-0 gap-1">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full" /> Aktif
                  </Badge>
                </div>
                <div className="text-xs sm:text-sm text-muted-foreground mt-0.5 break-all">Chat ID: {bot.chat_id}</div>
              </div>
            </div>
            <Button variant="destructive" size="sm" className="gap-1 shrink-0 self-start sm:self-auto" onClick={() => onDisconnect(bot.id)}>
              <Unlink className="w-3 h-3" /> Putuskan
            </Button>
          </div>
        </motion.div>
      ))}

      <div className="flex justify-center">
        <Button variant="outline" size="sm" onClick={onAddAnother} className="gap-1.5 text-xs sm:text-sm">
          <Link2 className="w-3.5 h-3.5" /> Hubungkan Bot Lain
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-2 sm:pb-3"><CardTitle className="text-xs sm:text-sm">Contoh Pesan yang Dipahami Bot:</CardTitle></CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-1.5 sm:gap-2">
            {["Pengeluaran 25000 makan siang", "Pemasukan 5000000 gaji", "Bayar listrik 350000", "Rp75.000 bensin", "Tabungan 500000", "tadi di KFC habis 85 ribu"].map((cmd) => (
              <div key={cmd} className="flex items-center gap-1.5 sm:gap-2 bg-muted/50 rounded-xl px-2.5 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs">
                <MessageCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-blue-500 shrink-0" />
                <span className="truncate">&ldquo;{cmd}&rdquo;</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
