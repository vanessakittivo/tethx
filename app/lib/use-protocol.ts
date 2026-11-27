"use client";
import useSWR from "swr";
import { getActivity, getReceipt, getReceipts, getRoles } from "./protocol";
export function useReceipts() { return useSWR("tethx-receipts", getReceipts, { refreshInterval: 20000 }); }
export function useReceipt(id?: string) { return useSWR(id ? ["tethx-receipt", id] : null, () => getReceipt(id!), { refreshInterval: 15000 }); }
export function useRoles(wallet?: string) { return useSWR(wallet ? ["tethx-roles", wallet] : null, () => getRoles(wallet!), { refreshInterval: 30000 }); }
export function useActivity(limit = 12) { return useSWR(["tethx-activity", limit], () => getActivity(limit), { refreshInterval: 30000 }); }
