// components/BadgeIcon.tsx として新規作成
import { isBadgeImage } from "@/lib/badgeImage"; // ← パスは実際の場所に合わせる

/** 絵文字でも画像パスでも、これ1つで表示できる */
export function BadgeIcon({ value }: { value: string }) {
  if (isBadgeImage(value)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={value}
        alt=""
        width={20}
        height={20}
        loading="lazy"
        className="inline-block h-[1.15em] w-[1.15em] align-[-0.2em]"
      />
    );
  }
  return <>{value}</>;
}
