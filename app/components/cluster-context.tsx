"use client";
import { createContext, useContext, type ReactNode } from "react";
import { getExplorerUrl } from "../lib/explorer";
const value = { cluster: "devnet" as const, getExplorerUrl: (path: string) => getExplorerUrl(path, "devnet") };
const Context = createContext(value);
export function ClusterProvider({ children }: { children: ReactNode }) { return <Context.Provider value={value}>{children}</Context.Provider>; }
export function useCluster() { return useContext(Context); }
