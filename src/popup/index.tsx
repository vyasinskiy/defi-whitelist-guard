import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import type { TxRequest } from "../shared/types";

function PopupApp() {
  const [request, setRequest] = useState<TxRequest | null>(null);
  const [loading, setLoading] = useState(true);

  const requestId = useMemo(() => {
    const url = new URL(window.location.href);
    return url.searchParams.get("requestId");
  }, []);

  useEffect(() => {
    if (!requestId) {
      setLoading(false);
      return;
    }
    chrome.runtime.sendMessage({ type: "get_request", id: requestId }, (response) => {
      setRequest(response?.request ?? null);
      setLoading(false);
    });
  }, [requestId]);

  const statusClass = request?.whitelistStatus === "allowed"
    ? "allowed"
    : request?.whitelistStatus === "not_allowed"
    ? "denied"
    : "unknown";

  const statusLabel = request?.whitelistStatus === "allowed"
    ? "В whitelist"
    : request?.whitelistStatus === "not_allowed"
    ? "Нет в whitelist"
    : "Неизвестно";

  const actionLabel = request?.whitelistStatus === "allowed"
    ? "Контракт разрешен"
    : request?.whitelistStatus === "not_allowed"
    ? "Контракт не в whitelist"
    : "Невозможно проверить";

  function decide(approved: boolean) {
    if (!requestId) return;
    chrome.runtime.sendMessage({ type: "decision", id: requestId, approved }, () => {
      window.close();
    });
  }

  if (loading) {
    return (
      <div className="card">
        <h1>Проверка транзакции</h1>
        <div className="notice">Загрузка...</div>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="card">
        <h1>Проверка транзакции</h1>
        <div className="notice">Нет ожидающих запросов.</div>
      </div>
    );
  }

  return (
    <div className="card">
      <h1>Проверка транзакции</h1>
      <div className={`status ${statusClass}`}>{statusLabel}</div>
      <div className="notice">{actionLabel}</div>

      <div className="section">
        <div className="label">Origin</div>
        <div className="value">{request.origin}</div>
      </div>

      <div className="section">
        <div className="label">Contract</div>
        <div className="value">{request.to ?? "N/A"}</div>
      </div>

      <div className="section">
        <div className="label">Chain ID</div>
        <div className="value">{request.chainId ?? "N/A"}</div>
      </div>

      {request.matchedEntry && (
        <div className="section">
          <div className="label">Whitelist Entry</div>
          <div className="value">{request.matchedEntry.name}</div>
        </div>
      )}

      {request.reason && (
        <div className="section">
          <div className="label">Reason</div>
          <div className="value">{request.reason}</div>
        </div>
      )}

      <div className="actions">
        <button className="reject" onClick={() => decide(false)}>
          Отказать
        </button>
        <button className="approve" onClick={() => decide(true)}>
          Продолжить
        </button>
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<PopupApp />);
