"use client";
import { useStore } from "@/components/Store";
import AccountForm from "@/components/AccountForm";

export default function Settings() {
  const { ready, accounts, active, switchTo, remove, mutes, unmute } = useStore();
  if (!ready) return null;

  return (
    <main className="space-y-16">
      <section className="space-y-6">
        <h2 className="text-xs tracking-[0.3em] text-neutral-400">アカウント</h2>
        {accounts.map((a) => (
          <div key={a.id} className="flex items-center justify-between text-sm">
            <span className={active?.id === a.id ? "text-neutral-900 dark:text-white" : "text-neutral-500"}>{a.id}</span>
            <span className="flex gap-6">
              {active?.id !== a.id && <button className="btn" onClick={() => switchTo(a.id)}>切替</button>}
              <button className="btn" onClick={() => confirm(`${a.id} をこのブラウザから削除します。復元できません。`) && remove(a.id)}>削除</button>
            </span>
          </div>
        ))}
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
