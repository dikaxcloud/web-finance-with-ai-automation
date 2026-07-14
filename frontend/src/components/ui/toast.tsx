"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Check, Copy, Terminal, X } from "lucide-react";

interface Toast {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

let addToast: (toast: Omit<Toast, "id">) => void = () => {};

export function toast(message: string, type: Toast["type"] = "info") {
  addToast({ message, type });
}

function ToastContainer() {
  const [mounted, setMounted] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    setMounted(true);
    addToast = (t) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { ...t, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((x) => x.id !== id));
      }, 4000);
    };
    return () => {
      addToast = () => {};
    };
  }, []);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "glass-card rounded-xl px-4 py-3 text-sm font-medium shadow-lg animate-slide-up flex items-center gap-2 min-w-[250px]",
            t.type === "success" && "border-green-500/30",
            t.type === "error" && "border-red-500/30",
            t.type === "info" && "border-blue-500/30"
          )}
        >
          {t.type === "success" && <Check className="w-4 h-4 text-green-500" />}
          {t.type === "error" && <X className="w-4 h-4 text-red-500" />}
          {t.type === "info" && <Terminal className="w-4 h-4 text-blue-500" />}
          {t.message}
        </div>
      ))}
    </div>,
    document.body
  );
}

export { ToastContainer };
