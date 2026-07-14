"use client";

import { ThemeProvider } from "next-themes";
import { WagmiConfig, createConfig, configureChains } from "wagmi";
import { mainnet, polygon, bsc } from "wagmi/chains";
import { publicProvider } from "wagmi/providers/public";
import { InjectedConnector } from "wagmi/connectors/injected";
import { WalletConnectConnector } from "wagmi/connectors/walletConnect";
import { CoinbaseWalletConnector } from "wagmi/connectors/coinbaseWallet";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

// Configure chains & providers
const { chains, provider, webSocketProvider } = configureChains(
  [mainnet, polygon, bsc],
  [publicProvider()]
) as unknown as { chains: (typeof mainnet)[]; provider: any; webSocketProvider: any };

const WC_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "";

const config = createConfig({
  autoConnect: true,
  connectors: [
    new InjectedConnector({ chains, options: { name: "MetaMask", shimDisconnect: true } }),
    new CoinbaseWalletConnector({ chains, options: { appName: "WebFinance" } }),
    ...(WC_PROJECT_ID
      ? [new WalletConnectConnector({ chains, options: { projectId: WC_PROJECT_ID } })]
      : []),
  ],
  provider,
  webSocketProvider,
} as any);

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,       // 30 detik sebelum dianggap stale
            gcTime: 300_000,          // 5 menit garbage collect
            refetchOnWindowFocus: false,  // jangan refetch pas tab aktif lagi
            retry: 1,                 // cuma retry sekali kalo gagal
          },
        },
      })
  );

  return (
    <WagmiConfig config={config}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
          {children}
        </ThemeProvider>
      </QueryClientProvider>
    </WagmiConfig>
  );
}
