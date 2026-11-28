import { createEmptyClient } from "@solana/kit";
import { rpc } from "@solana/kit-plugin-rpc";

export type ClusterMoniker = "devnet";

const CLUSTER_URLS: Record<ClusterMoniker, string> = {
  devnet: process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com",
};

const WS_URLS: Record<ClusterMoniker, string> = {
  devnet: "wss://api.devnet.solana.com",
};

export function getClusterUrl(cluster: ClusterMoniker) {
  return CLUSTER_URLS[cluster];
}

export function getClusterWsConfig() {
  return undefined;
}

export function createSolanaClient(cluster: ClusterMoniker) {
  const url = CLUSTER_URLS[cluster];
  const wsUrl = WS_URLS[cluster];
  return createEmptyClient()
    .use(rpc(url, { url: wsUrl }));
}

export type SolanaClient = ReturnType<typeof createSolanaClient>;
