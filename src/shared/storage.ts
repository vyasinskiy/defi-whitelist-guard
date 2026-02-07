import type { WhitelistEntry } from "./types";

const STORAGE_KEY = "whitelist";

export async function getWhitelist(): Promise<WhitelistEntry[]> {
  const data = await chrome.storage.sync.get(STORAGE_KEY);
  const list = data[STORAGE_KEY];
  if (!Array.isArray(list)) {
    return [];
  }
  return list as WhitelistEntry[];
}

export async function setWhitelist(entries: WhitelistEntry[]): Promise<void> {
  await chrome.storage.sync.set({ [STORAGE_KEY]: entries });
}

export function normalizeAddress(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidAddress(value: string): boolean {
  const normalized = normalizeAddress(value);
  return /^0x[a-f0-9]{40}$/.test(normalized);
}
