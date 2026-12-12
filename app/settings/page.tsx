"use client";
import { useEffect, useState } from "react";
import { useStore, authHeaders } from "@/components/Store";
import AccountForm from "@/components/AccountForm";
import { Badges } from "@/components/Badge";

type Prof = { badges: string[]; total: number };

export default function Settings() {
  const { ready, accounts, active, switchTo, remove, mutes, unmute } = useStore();
  const [profs, setProfs] = useState<Record<string, Prof>>({});

  // 各アカウントの装備中バッジ・所持いいねを取得（最大3アカウント）
  useEffect(() => {
    let alive = true;
    accounts.forEach(async (a) => {
      try {
        const r = await fetch("/api/me", { headers: authHeaders(a), cache: "no-store" });
        const j = await r.json().catch(() => null);
        if (alive && r.ok && j) setProfs((p) => ({ ...p, [a.id]: { badges: Array.isArray(j.badges) ? j.badges : [], total: Number(j.total ?? 0) } }));
      } catch {}
    });
    return () => { alive = false; };
  }, [accounts]);

  if (!ready) return null;

  return (
    <main className="space-y-16">
      <section className="space-y-6">
        <h2 className="text-xs tracking-[0.3em] text-neutral-400">アカウント</h2>
        {accounts.map((a) => {
          const pf = profs[a.id];
          return (
            <div key={a.id} className="flex items-center justify-between text-sm">
              <span className={active?.id === a.id ? "text-neutral-900 dark:text-white" : "text-neutral-500"}>
                {a.id}
                {pf && <Badges values={pf.badges} size={16} className="ml-1.5" />}
                {pf && <span className="ml-3 text-xs tabular-nums text-neutral-400">♥ {pf.total}</span>}
              </span>
              <span className="flex gap-6">
                {active?.id !== a.id && <button className="btn" onClick={() => switchTo(a.id)}>切替</button>}
                <button className="btn" onClick={() => confirm(`${a.id} をこのブラウザから削除します。復元できません。`) && remove(a.id)}>削除</button>
              </span>
            </div>
          );
        })}
        {accounts.length < 3 && <AccountForm />}
      </section>

      <section className="space-y-6">
        <h2 className="text-xs tracking-[0.3em] text-neutral-400">ミュート中</h2>
        {mutes.length === 0 && <p className="text-xs text-neutral-400">なし</p>}
        {mutes.map((m) => (
          <div key={m} className="flex items-center justify-between text-sm">
            <span>{m}</span>
            <button className="btn" onClick={() => unmute(m)}>解除</button>
          </div>
        ))}
      </section>
    </main>
  );
}
