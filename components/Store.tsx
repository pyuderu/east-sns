"use client";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type Acct = { id: string; token: string };
type S = {
  ready: boolean; accounts: Acct[]; active: Acct | null; mutes: string[];
  add: (a: Acct) => boolean; switchTo: (id: string) => void; remove: (id: string) => void;
  mute: (id: string) => void; unmute: (id: string) => void;
};

const Ctx = createContext<S>(null as unknown as S);
export const useStore = () => useContext(Ctx);
// HTTPヘッダーはASCIIのみ許可のため、日本語IDはURLエンコードして送る（サーバー側でdecode）
export const authHeaders = (a: Acct) => ({ "x-user-id": encodeURIComponent(a.id), "x-user-token": a.token, "content-type": "application/json" });

function load<T>(k: string, d: T): T {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; }
}
function save(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [accounts, setAccounts] = useState<Acct[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mutes, setMutes] = useState<string[]>([]);

  useEffect(() => {
    const a = load<Acct[]>("east_accounts", []);
    setAccounts(a);
    setActiveId(load<string | null>("east_active", a[0]?.id ?? null));
    setMutes(load<string[]>("east_mutes", []));
    setReady(true);
  }, []);

  const active = accounts.find((x) => x.id === activeId) ?? accounts[0] ?? null;

  const setAct = (id: string | null) => { setActiveId(id); save("east_active", id); };
  const add = (a: Acct) => {
    if (accounts.length >= 3) return false;
    const n = [...accounts, a];
    setAccounts(n); save("east_accounts", n); setAct(a.id);
    return true;
  };
  const remove = (id: string) => {
    const n = accounts.filter((x) => x.id !== id);
    setAccounts(n); save("east_accounts", n);
    if (activeId === id) setAct(n[0]?.id ?? null);
  };
  const mute = (id: string) => {
    if (mutes.includes(id)) return;
    const n = [...mutes, id]; setMutes(n); save("east_mutes", n);
  };
  const unmute = (id: string) => {
    const n = mutes.filter((x) => x !== id); setMutes(n); save("east_mutes", n);
  };

  return (
    <Ctx.Provider value={{ ready, accounts, active, mutes, add, switchTo: setAct, remove, mute, unmute }}>
      {children}
    </Ctx.Provider>
  );
}
