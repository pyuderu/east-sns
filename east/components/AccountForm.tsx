"use client";
import { useState } from "react";
import { useStore } from "./Store";

export default function AccountForm() {
  const { add, accounts } = useStore();
  const [id, setId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/register", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }),
      });
      const j = await r.json();
      if (!r.ok) setMsg(j.error ?? "エラーが発生しました");
      else { add({ id: j.id, token: j.token }); setId(""); }
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <input className="input" placeholder="好きなIDを決める（2〜15文字・小文字英数・かな）" value={id} maxLength={15}
        onChange={(e) => setId(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && submit()} />
      <div className="flex items-center justify-between">
        <p className="text-xs text-neutral-400">IDは変更できません。ブラウザのデータを消すと復元できません。（{accounts.length}/3）</p>
        <button className="btn" disabled={busy || id.length < 2 || accounts.length >= 3} onClick={submit}>作成</button>
      </div>
      {msg && <p className="text-xs text-red-500">{msg}</p>}
    </div>
  );
}
