import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ToastContainer } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "WebFinance - AI-Powered Personal Finance Manager",
  description: "Kelola keuangan Anda dengan AI. Catat pemasukan & pengeluaran via Telegram, pantau real-time di dashboard premium.",
  keywords: ["finance", "personal finance", "AI", "Telegram bot", "budget tracker"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <Providers>
          {children}
          <ToastContainer />
        </Providers>
      </body>
    </html>
  );
}
