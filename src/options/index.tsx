import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import type { WhitelistEntry } from "../shared/types";
import { getWhitelist, isValidAddress, normalizeAddress, setWhitelist } from "../shared/storage";

function OptionsApp() {
  const [entries, setEntries] = useState<WhitelistEntry[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [chainId, setChainId] = useState("*");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    const list = await getWhitelist();
    setEntries(list);
  }

  async function persist(next: WhitelistEntry[]) {
    setEntries(next);
    await setWhitelist(next);
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setAddress("");
    setChainId("*");
    setError(null);
  }

  function startEdit(entry: WhitelistEntry) {
    setEditingId(entry.id);
    setName(entry.name);
    setAddress(entry.address);
    setChainId(entry.chainId === "*" ? "*" : String(entry.chainId));
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Введите имя контракта.");
      return;
    }

    if (!isValidAddress(address)) {
      setError("Адрес должен быть в формате 0x + 40 hex символов.");
      return;
    }

    const normalizedAddress = normalizeAddress(address);
    const parsedChainId = chainId.trim() === "*" ? "*" : Number(chainId);
    if (parsedChainId !== "*" && (!Number.isInteger(parsedChainId) || parsedChainId < 0)) {
      setError("Chain ID должен быть числом или *.");
      return;
    }

    const nextEntry: WhitelistEntry = {
      id: editingId ?? crypto.randomUUID(),
      name: name.trim(),
      address: normalizedAddress,
      chainId: parsedChainId
    };

    if (editingId) {
      const next = entries.map((entry) => (entry.id === editingId ? nextEntry : entry));
      await persist(next);
    } else {
      await persist([nextEntry, ...entries]);
    }

    resetForm();
  }

  async function handleDelete(id: string) {
    const next = entries.filter((entry) => entry.id !== id);
    await persist(next);
    if (editingId === id) {
      resetForm();
    }
  }

  return (
    <div>
      <div className="header">
        <div>
          <h1>Whitelist Guard</h1>
          <p>
            Управляйте списком контрактов, которым разрешены транзакции. Можно указать
            конкретный chain ID или * для всех EVM сетей.
          </p>
        </div>
      </div>

      <div className="card">
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label>Название</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Uniswap Router" />
          </div>
          <div>
            <label>Адрес</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="0x..."
            />
          </div>
          <div>
            <label>Chain ID</label>
            <input value={chainId} onChange={(e) => setChainId(e.target.value)} placeholder="*" />
          </div>
          <div>
            <button type="submit">{editingId ? "Сохранить" : "Добавить"}</button>
            {editingId && (
              <button type="button" className="secondary" onClick={resetForm}>
                Отмена
              </button>
            )}
          </div>
        </form>
        {error && <div className="error">{error}</div>}
        <div className="notice">
          Адреса сохраняются в нижнем регистре. Chain ID оставьте * для всех сетей.
        </div>
      </div>

      <div className="card">
        <h2>Текущий список</h2>
        <div className="list">
          {entries.length === 0 && <span>Список пуст.</span>}
          {entries.map((entry) => (
            <div className="list-item" key={entry.id}>
              <span>{entry.name}</span>
              <span>{entry.address}</span>
              <span>{entry.chainId === "*" ? "*" : entry.chainId}</span>
              <div className="list-actions">
                <button onClick={() => startEdit(entry)}>Редактировать</button>
                <button onClick={() => handleDelete(entry.id)}>Удалить</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<OptionsApp />);
