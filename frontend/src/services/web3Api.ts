import api from "@/lib/api";

export const web3Api = {
  connectWallet: async (walletAddress: string, chain: string) => {
    const response = await api.post("/web3/wallets/connect", {
      wallet_address: walletAddress,
      chain,
    });
    return response.data;
  },

  listWallets: async () => {
    const response = await api.get("/web3/wallets");
    return response.data;
  },

  disconnectWallet: async (walletId: string) => {
    const response = await api.delete(`/web3/wallets/${walletId}`);
    return response.data;
  },

  getPortfolioSummary: async () => {
    const response = await api.get("/web3/portfolio/summary");
    return response.data;
  },

  getPortfolioHoldings: async (walletId?: string, chain?: string) => {
    const params = new URLSearchParams();
    if (walletId) params.append("wallet_id", walletId);
    if (chain) params.append("chain", chain);
    const response = await api.get(`/web3/portfolio/holdings?${params}`);
    return response.data;
  },

  getPortfolioAllocation: async () => {
    const response = await api.get("/web3/portfolio/allocation");
    return response.data;
  },

  getPrices: async () => {
    const response = await api.get("/web3/prices");
    return response.data;
  },

  syncPrices: async () => {
    const response = await api.post("/web3/sync/prices");
    return response.data;
  },
};
