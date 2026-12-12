import { isBadgeImage } from "@/lib/badge";

/**
 * ユーザー名の横に出すバッジ。
 * 画像パスなら <img>、絵文字などの文字列ならそのままテキストで表示する。
 */
export default function Badge({
  value,
  size = 16,
  className = "",
  label = "バッジ",
}: {
  value?: string | null;
  size?: number;
  className?: string;
  label?: string;
}) {
  if (!value) return null;
  if (isBadgeImage(value)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={value}
        alt={label}
        title={label}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        draggable={false}
        style={{ width: size, height: size }}
        className={`inline-block shrink-0 select-none object-contain align-[-0.22em] ${className}`}
      />
    );
  }
  return <span className={className}>{value}</span>;
}

/** 複数のバッジ（最大5個）を名前の横に並べる */
export function Badges({
  values,
  size = 16,
  className = "",
}: {
  values?: string[] | null;
  size?: number;
  className?: string;
}) {
  if (!values || values.length === 0) return null;
  return (
    <span className={`inline-flex items-center gap-1 align-middle ${className}`}>
      {values.map((v, i) => (
        <Badge key={`${v}-${i}`} value={v} size={size} />
      ))}
    </span>
  );
}
