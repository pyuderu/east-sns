import { NextResponse } from "next/server";
import { ITEMS, REJECTED } from "@/lib/shop";

export const dynamic = "force-dynamic";

// 診断用: https://<your-app>/api/shop/check
// 商品設定（data/shopItems.ts）の検証結果を返す。DBには触れない
export async function GET() {
  return NextResponse.json({
    ok: REJECTED.length === 0,
    valid: ITEMS.map((i) => ({ id: i.id, name: i.name, type: i.type, price: i.price, hidden: i.hidden })),
    rejected: REJECTED,
  });
}
