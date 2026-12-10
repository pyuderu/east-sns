"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "./Store";

export default function Header() {
  const { accounts, active, switchTo } = useStore();
  const [dark, setDark] = useState(false);

  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("east_theme", next ? "dark" : "light"); } catch {}
    setDark(next);
  };

  return (
    <header className="flex items-center justify-between py-10">
      <Link href="/" className="text-lg font-light tracking-[0.3em]">east</Link>
      <nav className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
        {accounts.map((a) => (
          <button
            key={a.id}
            onClick={() => switchTo(a.id)}
            className={`text-xs tracking-wider transition-colors ${
              active?.id === a.id ? "text-neutral-900 underline underline-offset-4 dark:text-white" : "text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            }`}
          >
            {a.id}
          </button>
        ))}
        <Link href="/shop" className="btn">ショップ</Link>
        <Link href="/settings" className="btn">設定</Link>
        <button onClick={toggle} className="btn" aria-label="テーマ切替">{dark ? "light" : "dark"}</button>
      </nav>
    </header>
  );
}
