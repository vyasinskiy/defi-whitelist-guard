import { getWhitelist, normalizeAddress } from "../shared/storage";
import type { TxRequest, WhitelistEntry } from "../shared/types";

const pendingRequests = new Map<
  string,
  {
    request: TxRequest;
    tabId: number;
    windowId?: number;
  }
>();

const windowToRequest = new Map<number, string>();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "tx_request") {
    void handleTxRequest(message, sender).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message?.type === "get_request") {
    const entry = pendingRequests.get(message.id);
    sendResponse({ request: entry?.request ?? null });
    return true;
  }

  if (message?.type === "decision") {
    void handleDecision(message.id, message.approved);
    sendResponse({ ok: true });
    return true;
  }

  return false;
});

chrome.windows.onRemoved.addListener((windowId) => {
  const requestId = windowToRequest.get(windowId);
  if (!requestId) return;
  windowToRequest.delete(windowId);
  void handleDecision(requestId, false, "Popup closed");
});

async function handleTxRequest(
  message: {
    id: string;
    origin: string;
    chainId: number | null;
    to: string | null;
    method: string;
    params: unknown[];
  },
  sender: chrome.runtime.MessageSender
): Promise<void> {
  const tabId = sender.tab?.id;
  if (typeof tabId !== "number") return;

  const whitelist = await getWhitelist();
  const { status, matchedEntry, reason } = checkWhitelist(
    whitelist,
    message.to,
    message.chainId
  );

  const request: TxRequest = {
    id: message.id,
    origin: message.origin,
    chainId: message.chainId,
    to: message.to,
    method: message.method,
    params: message.params,
    whitelistStatus: status,
    matchedEntry,
    reason
  };

  pendingRequests.set(message.id, { request, tabId });

  const popupUrl = new URL(chrome.runtime.getURL("popup.html"));
  popupUrl.searchParams.set("requestId", message.id);

  const popup = await chrome.windows.create({
    url: popupUrl.toString(),
    type: "popup",
    width: 420,
    height: 520
  });

  if (popup?.id) {
    pendingRequests.get(message.id)!.windowId = popup.id;
    windowToRequest.set(popup.id, message.id);
  }
}

async function handleDecision(
  requestId: string,
  approved: boolean,
  reason?: string
): Promise<void> {
  const entry = pendingRequests.get(requestId);
  if (!entry) return;

  pendingRequests.delete(requestId);

  if (entry.windowId) {
    windowToRequest.delete(entry.windowId);
    try {
      await chrome.windows.remove(entry.windowId);
    } catch {
      // window might already be closed
    }
  }

  await chrome.tabs.sendMessage(entry.tabId, {
    type: "tx_decision",
    id: requestId,
    approved,
    reason
  });
}

function checkWhitelist(
  whitelist: WhitelistEntry[],
  to: string | null,
  chainId: number | null
): {
  status: "allowed" | "not_allowed" | "unknown";
  matchedEntry?: WhitelistEntry;
  reason?: string;
} {
  if (!to) {
    return { status: "unknown", reason: "Missing destination" };
  }

  const normalized = normalizeAddress(to);
  const match = whitelist.find((entry) => {
    if (normalizeAddress(entry.address) !== normalized) return false;
    if (entry.chainId === "*") return true;
    if (chainId == null) return false;
    return entry.chainId === chainId;
  });

  if (match) {
    return { status: "allowed", matchedEntry: match };
  }

  return { status: "not_allowed" };
}
