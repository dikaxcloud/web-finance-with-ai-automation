"use client";

export const CHAINS = {
  ethereum: { id: 1, name: "Ethereum", symbol: "ETH" },
  polygon: { id: 137, name: "Polygon", symbol: "POL" },
  bsc: { id: 56, name: "BSC", symbol: "BNB" },
};

export const CHAIN_NAMES: Record<number, string> = {
  1: "Ethereum",
  137: "Polygon",
  56: "BSC",
};

export function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
