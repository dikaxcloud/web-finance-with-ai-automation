"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/toast";
import { getAccessToken } from "@/store/authStore";

interface UseSSEOptions {
  onIncomeTransaction?: (data: any) => void;
  onExpenseTransaction?: (data: any) => void;
}

/**
 * SSE hook — token dikirim via Authorization header, NOT query param.
 * Security: prevents token leakage in URL, logs, or Referer headers.
 * Fallback reconnect 3s on error.
 */
export function useSSE(options: UseSSEOptions = {}) {
  const { onIncomeTransaction, onExpenseTransaction } = options;
  const qc = useQueryClient();
  const retryRef = useRef<ReturnType<typeof setTimeout>>();
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;

    const connect = async () => {
      const token = getAccessToken();
      if (!token) return;

      abortRef.current?.abort();
      const abort = new AbortController();
      abortRef.current = abort;

      const baseUrl =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001/api/v1";
      const url = `${baseUrl}/realtime/events`;

      try {
        const response = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "text/event-stream",
          },
          signal: abort.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`SSE status ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done || cancelled) break;

          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() || "";

          let eventType = "";
          let data = "";

          for (const block of blocks) {
            const lines = block.split("\n");
            for (const line of lines) {
              if (line.startsWith("event: ")) {
                eventType = line.slice(7).trim();
              } else if (line.startsWith("data: ")) {
                data = line.slice(6);
              }
            }

            if (eventType === "transaction:created" && data) {
              try {
                const parsed = JSON.parse(data);
                qc.invalidateQueries({ queryKey: ["transactions"] });
                qc.invalidateQueries({ queryKey: ["summary"] });
                qc.invalidateQueries({ queryKey: ["insights"] });
                qc.invalidateQueries({ queryKey: ["income"] });

                const from =
                  parsed.source === "telegram" ? "Telegram" : "Web";
                toast(
                  `💰 ${from}: ${parsed.description} (Rp${parsed.amount.toLocaleString("id-ID")})`,
                  "info"
                );

                if (parsed.type === "income" && onIncomeTransaction) {
                  onIncomeTransaction(parsed);
                } else if (
                  parsed.type === "expense" &&
                  onExpenseTransaction
                ) {
                  onExpenseTransaction(parsed);
                }
              } catch {
                // skip parse error
              }
            }

            eventType = "";
            data = "";
          }
        }
      } catch (err: any) {
        if (err?.name === "AbortError" || cancelled) return;
        // reconnect
        retryRef.current = setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      cancelled = true;
      abortRef.current?.abort();
      if (retryRef.current) clearTimeout(retryRef.current);
    };
  }, [qc, onIncomeTransaction, onExpenseTransaction]);
}
