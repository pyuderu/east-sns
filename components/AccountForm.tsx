"use client";
import { useState } from "react";
import { useStore } from "./Store";
import { checkId } from "@/lib/validate";

type RegisterRes = { id?: string; token?: string; error?: string; code?: string };

export default function AccountForm() {
  const { add, accounts } = useStore();
  const [id, setId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setMsg("");

    // 送信前にブラウザ側でも検証し、理由を即表示
    const ve = checkId(id);
    if (ve) { setMsg(ve); return; }

    setBusy(true);
    try {
      const r = await fetch("/api/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });

      // HTMLの500ページ等が返ってもクラッシュしないよう、安全にパース
      const raw = await r.text();
      let j: RegisterRes | null = null;
      try { j = JSON.parse(raw); } catch {}

      if (!r.ok || !j?.token || !j?.id) {
        setMsg(
          j?.error ??
            `サーバーエラー（HTTP ${r.status}）: 応答を解釈できません。Vercelの Logs と /api/health を確認してください`
        );
        return;
      }

      if (!add({ id: j.id, token: j.token })) setMsg("アカウント数の上限（3つ）に達しています");
      else setId("");
    } catch {
      setMsg("通信エラー: サーバーに接続できませんでした。ネットワークを確認してください");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <input className="input" placeholder="好きなIDを決める（2〜15文字・小文字英数・かな）" value={id} maxLength={15}
        onChange={(e) => { setId(e.target.value); setMsg(""); }}
        onKeyDown={(e) => e.key === "Enter" && !busy && submit()} />
      <div className="flex items-center justify-between">
        <p className="text-xs text-neutral-400">IDは変更できません。ブラウザのデータを消すと復元できません。（{accounts.length}/3）</p>
        <button className="btn" disabled={busy || !id || accounts.length >= 3} onClick={submit}>
          {busy ? "作成中…" : "作成"}
        </button>
      </div>
      {msg && <p role="alert" className="text-xs leading-relaxed text-red-500">{msg}</p>}
    </div>
  );
}
