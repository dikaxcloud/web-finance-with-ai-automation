"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { X, Wallet, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreateTransaction } from "@/services/api";

interface Props {
  open: boolean;
  onClose: () => void;
  defaultType?: "income" | "expense";
}

const categories = {
  income: [
    { name: "Gaji", emoji: "💰" },
    { name: "Freelance", emoji: "💻" },
    { name: "Investasi", emoji: "📈" },
    { name: "Bonus", emoji: "🎉" },
    { name: "Hadiah", emoji: "🎁" },
    { name: "Lainnya", emoji: "📦" },
  ],
  expense: [
    { name: "Makanan", emoji: "🍜" },
    { name: "Transportasi", emoji: "🚗" },
    { name: "Belanja", emoji: "🛍️" },
    { name: "Tagihan", emoji: "📄" },
    { name: "Hiburan", emoji: "🎮" },
    { name: "Kesehatan", emoji: "💊" },
    { name: "Pendidikan", emoji: "📚" },
    { name: "Investasi", emoji: "📊" },
    { name: "Lainnya", emoji: "📦" },
  ],
};

export function TransactionModal({ open, onClose, defaultType = "expense" }: Props) {
  const [type, setType] = useState<"income" | "expense">(defaultType);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [step, setStep] = useState<"type" | "form">("type");
  const createTxn = useCreateTransaction();

  useEffect(() => {
    if (open) {
      setType(defaultType);
      setStep("form"); // skip type selection — langsung ke form
      setAmount("");
      setDescription("");
      setCategory("");
    }
  }, [open, defaultType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !description) return;
    await createTxn.mutateAsync({
      type,
      amount: parseFloat(amount),
      description,
      category_name: category,
    });
    onClose();
  };

  const formatRupiah = (val: string) => {
    const num = val.replace(/\D/g, "");
    if (!num) return "";
    return new Intl.NumberFormat("id-ID").format(parseInt(num));
  };

  return (
    <>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            onClick={onClose}
          />
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center pointer-events-none">
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="pointer-events-auto w-full sm:max-w-md sm:mx-4"
            >
              <div className="bg-background rounded-t-3xl sm:rounded-2xl sm:border sm:border-border/50 sm:shadow-2xl">
                {/* Drag handle */}
                <div className="flex justify-center pt-3 pb-1 sm:hidden">
                  <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
                </div>

                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border/50">
                  <h2 className="text-lg font-bold">
                    {step === "type" ? "Pilih Tipe" : type === "expense" ? "Pengeluaran" : "Pemasukan"}
                  </h2>
                  <button onClick={onClose} className="p-1.5 hover:bg-accent rounded-xl transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {step === "type" ? (
                  <div className="p-6 space-y-4">
                    <p className="text-sm text-muted-foreground text-center">Mau catat apa hari ini?</p>
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => { setType("expense"); setStep("form"); }}
                        className="glass-card rounded-2xl p-6 text-center hover:scale-[1.02] active:scale-[0.98] transition-all group"
                      >
                        <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-red-500/20">
                          <TrendingDown className="w-7 h-7 text-red-500" />
                        </div>
                        <div className="font-semibold text-base">Pengeluaran</div>
                        <div className="text-xs text-muted-foreground mt-1">Keluar uang</div>
                      </button>
                      <button
                        onClick={() => { setType("income"); setStep("form"); }}
                        className="glass-card rounded-2xl p-6 text-center hover:scale-[1.02] active:scale-[0.98] transition-all group"
                      >
                        <div className="w-14 h-14 rounded-2xl bg-green-500/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-green-500/20">
                          <TrendingUp className="w-7 h-7 text-green-500" />
                        </div>
                        <div className="font-semibold text-base">Pemasukan</div>
                        <div className="text-xs text-muted-foreground mt-1">Masuk uang</div>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-2 block">JUMLAH</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">Rp</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={formatRupiah(amount)}
                          onChange={(e) => setAmount(e.target.value.replace(/\./g, ""))}
                          className="w-full h-16 pl-14 pr-4 text-3xl font-bold bg-secondary/50 rounded-2xl border-2 border-border/50 focus:border-primary focus:outline-none transition-colors"
                          autoFocus
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-2 block">DESKRIPSI</label>
                      <input
                        type="text"
                        placeholder={type === "expense" ? "Mis: Makan siang, Bensin..." : "Mis: Gaji, Freelance..."}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full h-12 px-4 text-base bg-secondary/50 rounded-2xl border-2 border-border/50 focus:border-primary focus:outline-none transition-colors"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-3 block">KATEGORI</label>
                      <div className="grid grid-cols-3 gap-2">
                        {categories[type].map((cat) => (
                          <button
                            key={cat.name}
                            type="button"
                            onClick={() => setCategory(category === cat.name ? "" : cat.name)}
                            className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl text-xs font-medium transition-all duration-200 border-2 ${
                              category === cat.name
                                ? "border-primary bg-primary/10 shadow-sm scale-[1.02]"
                                : "border-transparent bg-secondary/50 hover:bg-secondary hover:border-border"
                            }`}
                          >
                            <span className="text-xl">{cat.emoji}</span>
                            <span className={category === cat.name ? "text-primary font-semibold" : "text-muted-foreground"}>
                              {cat.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className={`w-full h-14 text-base font-semibold rounded-2xl ${
                        type === "expense" ? "bg-red-500 hover:bg-red-600" : "bg-green-500 hover:bg-green-600"
                      }`}
                      disabled={createTxn.isPending}
                    >
                      {createTxn.isPending ? (
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Menyimpan...
                        </div>
                      ) : (
                        `Catat ${type === "expense" ? "Pengeluaran" : "Pemasukan"}`
                      )}
                    </Button>

                    <button
                      type="button"
                      onClick={() => setStep("type")}
                      className="w-full text-center text-sm text-muted-foreground hover:text-foreground py-2 transition-colors"
                    >
                      ← Ganti tipe transaksi
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </>
  );
}
