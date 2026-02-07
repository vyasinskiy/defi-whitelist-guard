const CONTENT_SOURCE = "dwg-content";
const INJECT_SOURCE = "dwg-inject";

const provider = (window as Window & { ethereum?: any }).ethereum;

if (provider && !provider.__dwgWrapped) {
  const originalRequest = provider.request?.bind(provider);
  const originalSend = provider.send?.bind(provider);
  const originalSendAsync = provider.sendAsync?.bind(provider);

  const pending = new Map<
    string,
    {
      resolve: (value: unknown) => void;
      reject: (reason?: unknown) => void;
      method: string;
      params: unknown[];
    }
  >();

  provider.request = (args: { method: string; params?: unknown[] }) => {
    return handleRequest(args.method, args.params ?? []);
  };

  provider.send = (methodOrPayload: any, paramsOrCallback?: any) => {
    if (typeof methodOrPayload === "string") {
      return handleRequest(methodOrPayload, Array.isArray(paramsOrCallback) ? paramsOrCallback : []);
    }

    if (methodOrPayload && typeof methodOrPayload === "object") {
      const payload = methodOrPayload;
      if (typeof paramsOrCallback === "function") {
        return handleRequest(payload.method, payload.params ?? []).then(
          (result) => paramsOrCallback(null, { id: payload.id, jsonrpc: "2.0", result }),
          (error) => paramsOrCallback(error, null)
        );
      }

      return handleRequest(payload.method, payload.params ?? []);
    }

    return originalSend(methodOrPayload, paramsOrCallback);
  };

  provider.sendAsync = (payload: any, callback: (err: any, response?: any) => void) => {
    return handleRequest(payload.method, payload.params ?? []).then(
      (result) => callback(null, { id: payload.id, jsonrpc: "2.0", result }),
      (error) => callback(error, null)
    );
  };

  provider.__dwgWrapped = true;

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== CONTENT_SOURCE || data.type !== "tx_decision") return;

    const pendingEntry = pending.get(data.id);
    if (!pendingEntry) return;

    pending.delete(data.id);

    if (data.approved) {
      pendingEntry.resolve(
        originalRequest({ method: pendingEntry.method, params: pendingEntry.params })
      );
    } else {
      pendingEntry.reject(new Error(data.reason || "User rejected transaction"));
    }
  });

  function handleRequest(method: string, params: unknown[]) {
    if (!originalRequest) {
      return Promise.reject(new Error("Provider request is not available"));
    }
    if (!shouldIntercept(method)) {
      return originalRequest({ method, params });
    }

    const id = crypto.randomUUID();
    const tx = params?.[0] as { to?: string } | undefined;
    const to = method === "eth_sendTransaction" ? tx?.to ?? null : null;

    const chainId = getChainId();

    window.postMessage(
      {
        source: INJECT_SOURCE,
        type: "tx_request",
        id,
        method,
        params,
        to,
        chainId
      },
      "*"
    );

    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject, method, params });
    });
  }

  function shouldIntercept(method: string) {
    return method === "eth_sendTransaction" || method === "eth_sendRawTransaction";
  }

  function getChainId(): number | null {
    const hex = provider.chainId;
    if (typeof hex !== "string") return null;
    const parsed = Number.parseInt(hex, 16);
    return Number.isFinite(parsed) ? parsed : null;
  }
}
