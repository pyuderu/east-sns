# east ショップ 商品追加マニュアル

商品は **`data/shopItems.ts` の配列にオブジェクトを1つ足すだけ** で、ショップ画面に自動で並びます。
（現在は、画像バッジ5種・「次の投稿を24時間に変更」・「上部に6時間固定」の計7商品が販売中です。`hidden: true` の商品は過去の購入者のために残してあります）
このファイル以外のコードは、見た目（CSS）を新しく作るとき以外は触りません。

---

## 1. 編集するファイル

| 目的 | ファイル |
|---|---|
| 商品を追加・価格変更・隠す | `data/shopItems.ts` |
| 新しい見た目（CSSクラス）を作る | `app/globals.css`（末尾の「ショップ用エフェクト」の節に追記） |
| 設定が正しいか確認する | デプロイ後に `https://<あなたのサイト>/api/shop/check` を開く |

> 書き間違いがあってもサイトは壊れません。間違った商品だけが無効になり、理由が `/api/shop/check` の `rejected` に出ます。

---

## 2. 商品オブジェクトの共通ルール

```ts
{
  id: "my_item",            // 必須。英小文字・数字・_ のみ、40文字以内、他と重複しない
  name: "商品名",            // 必須。30文字以内
  description: "効果の説明",  // 必須。120文字以内
  price: 30,                // 必須。1以上の整数（消費する累計いいね数）
  type: "badge",            // 必須。下の4種類のどれか
  effectValue: "💰",         // 必須。type ごとに形が違う（下記）
  isConsumable: false,      // 必須。true / false（typeごとに固定。下記）
  hidden: false,            // 任意。true でショップから隠す
},
```

**重要なルール**

- **`id` は公開後に変更しない。** 購入データが `id` で保存されているため、変えると購入済みの効果が消えます。
- **商品を削除しない。** 売るのをやめたいときは `hidden: true` にします（購入済みの人の効果は残ります）。
- 価格・説明文・効果の値は、あとから自由に変えて構いません。
- 配列の各オブジェクトの最後には `,`（カンマ）を付けます。

---

## 3. type ごとの仕様

| type | 何ができるか | effectValue の形 | isConsumable |
|---|---|---|---|
| `badge` | 名前の横にバッジが付く（永続・所有後に装備切替可） | `"/badges/badge_1.png"`（`public/badges/` の画像）または `"💰"`（絵文字・16文字以内） | **`false` のみ** |
| `name_style` | IDの文字に装飾がかかる（永続・装備切替可） | `"name-rainbow"`（CSSクラス名） | **`false` のみ** |
| `timeline_effect` | 購入した瞬間に**全員のタイムライン**へ演出（時間限定） | `{ cls: "fx-shake", seconds: 60 }` | **`true` のみ** |
| `post_modifier` | **次の自分の投稿**に効果（使い切り） | 下の3パターン | **`true` のみ** |

### post_modifier の effectValue（3パターン）

```ts
{ kind: "class", value: "post-giant" }     // 投稿文にCSSクラスを付ける
{ kind: "suffix", value: "にゃん🐱" }        // 投稿の末尾に文字を足す（1〜20文字）
{ kind: "extend_life", value: 43200 }      // 投稿の寿命を延ばす（秒。60〜86400）
{ kind: "pin", value: 21600 }              // 投稿をタイムライン最上部に固定する（秒。60〜86400）
```

- 寿命は通常12時間。延長しても**合計の上限は36時間**です。
- `pin` は投稿の寿命より長くは続きません。固定中の投稿は、新しく固定した順に最上部へ並びます。
- バッジ画像を増やすときは `public/badges/` に正方形のPNG（背景透過）を置き、`effectValue` にそのパス（`/badges/名前.png`）を書きます。
- 在庫のある `post_modifier` は、次の投稿でまとめて1個ずつ全部適用されます。

### timeline_effect の仕様

- `seconds` は 5〜3600。
- 同時に発動できるのは1つだけ。新しく買われると**上書き**されます。
- 他の人の画面には最大10〜30秒ほど遅れて反映されます。

---

## 4. 今すぐ使えるCSSクラス（`app/globals.css` に定義済み）

| 用途 | クラス名 | 見た目 |
|---|---|---|
| name_style | `name-gold` | 金色に光る |
| name_style | `name-neon` | ネオン風のシアン |
| name_style | `name-rainbow` | 虹色にゆらめく |
| post_modifier の `class` | `post-giant` | 巨大文字 |
| post_modifier の `class` | `post-tiny` | 極小・薄め |
| post_modifier の `class` | `post-neon` | ピンクのネオン |
| timeline_effect の `cls` | `fx-shake` | 画面が揺れる |
| timeline_effect の `cls` | `fx-flip` | 上下逆さまになる |
| timeline_effect の `cls` | `fx-disco` | 色がぐるぐる変わる |

- **既存のクラスだけで作れる商品は、`data/shopItems.ts` だけ編集すればOKです。**
- 新しい見た目が必要なときは、`app/globals.css` の末尾にCSSを追加し、同じクラス名を商品で指定します。
- 色を変えるCSSには `!important` を付けてください（既存のスタイルを上書きするため）。
- Tailwindのクラス名（例: `text-red-500 font-bold`）も、スペース区切りで指定できます。

---

## 5. 別のAI（ChatGPT など）に頼むときのプロンプト

### 5-1. 既存のCSSクラスだけで商品を作ってもらう（基本）

下の `【】` を書き換えて、そのまま貼り付けてください。

````text
あなたはTypeScriptの設定ファイルを書くアシスタントです。
テキスト専用SNS「east」のショップ商品データを作ってください。

【お願い】
新商品を【3】つ作ってください。コンセプト: 【例: 笑える／ぶっ飛んでいる／ちょっと自慢できる】
想定する価格帯: 【例: 10〜150】（累計いいね数。1いいね = 1ポイント）

【出力ルール（厳守）】
- 出力は TypeScript のオブジェクトを「カンマ区切りで並べたもの」だけにしてください。
  配列の [ ] や import、前置き・解説・コードブロック以外の文章は一切書かないでください。
- 1つのコードブロック(```ts)にまとめてください。
- 説明が必要なら、コードブロックの外に1〜2行だけ書いてください。

【オブジェクトの形】
{
  id: "英小文字・数字・_ のみ。40文字以内。重複不可",
  name: "商品名（30文字以内）",
  description: "効果の説明（120文字以内）",
  price: 整数（1以上）,
  type: "badge" | "name_style" | "timeline_effect" | "post_modifier",
  effectValue: typeごとに下記,
  isConsumable: typeごとに下記,
},

【typeごとの仕様】
- type "badge"          : effectValue は絵文字などの短い文字列（例 "💰"）、isConsumable は false
- type "name_style"     : effectValue はCSSクラス名の文字列、isConsumable は false
- type "timeline_effect": effectValue は { cls: "CSSクラス名", seconds: 5〜3600の整数 }、isConsumable は true
- type "post_modifier"  : isConsumable は true。effectValue は次のどれか
    { kind: "class", value: "CSSクラス名" }
    { kind: "suffix", value: "投稿の末尾に付く文字（1〜20文字）" }
    { kind: "extend_life", value: 延長する秒数（60〜86400の整数） }

【使ってよいCSSクラス（これ以外は使わないこと）】
- name_style 用: name-gold / name-neon / name-rainbow
- post_modifier の class 用: post-giant / post-tiny / post-neon
- timeline_effect の cls 用: fx-shake / fx-flip / fx-disco

【既存商品（かぶらないようにしてください）】
【現在の商品idを列挙。なければ「なし」】

【出力例】
```ts
  {
    id: "sample_item",
    name: "サンプル商品",
    description: "次の投稿の語尾に「ござる」が付く。",
    price: 10,
    type: "post_modifier",
    effectValue: { kind: "suffix", value: "ござる" },
    isConsumable: true,
  },
```
````

### 5-2. 新しい見た目（CSS）も一緒に作ってもらう

上のプロンプトの【使ってよいCSSクラス】の部分を、次の文に差し替えてください。

````text
【CSSも作ってよい】
既存のクラス（name-gold, name-neon, name-rainbow, post-giant, post-tiny, post-neon,
fx-shake, fx-flip, fx-disco）に加えて、新しいCSSクラスを作っても構いません。
その場合は、出力を次の2つのコードブロックに分けてください。
  1) ```ts   : data/shopItems.ts に貼る商品オブジェクト
  2) ```css  : app/globals.css の末尾に貼るCSS
CSSのルール:
- クラス名は、name_style なら "name-" 、投稿文なら "post-" 、タイムライン演出なら "fx-" で始める
- 色や文字サイズを変えるプロパティには !important を付ける
- アニメーションは @keyframes を使い、末尾に次を含める:
  @media (prefers-reduced-motion: reduce) { .クラス名 { animation: none; } }
- 画像・外部URL・JavaScriptは使わない
````

---

## 6. 出力されたコードを GitHub に貼る手順

### 商品（`data/shopItems.ts`）

1. GitHub で east のリポジトリを開く。
2. `data` → `shopItems.ts` をクリックする。
3. 右上の **鉛筆アイコン（Edit this file）** をクリックする。
4. 次の行を探す。
   ```
   // ▼ 新しい商品はこの上にコピペで追加 ▼
   ```
5. その行の**すぐ上**に、AIが出力したオブジェクトを貼り付ける。
   - 直前のオブジェクトの末尾に `,` があることを確認する。
   - 貼り付けた各オブジェクトの末尾にも `,` があることを確認する。
6. 右上の **Commit changes...** → **Commit changes** を押す（そのまま `main` に直接コミットでOK）。

### CSS（5-2 を使った場合のみ）

1. `app` → `globals.css` を開き、鉛筆アイコンをクリックする。
2. **ファイルの一番下**にAIが出力したCSSを貼り付ける。
3. 商品と同様にコミットする。CSSを先にコミットしても、商品と同時でも構いません。

### 公開と確認

1. コミットすると Vercel が自動でデプロイします（1〜2分）。Vercel の **Deployments** が `Ready` になるのを待つ。
2. `https://<あなたのサイト>/api/shop/check` を開く。
   - `"ok": true` なら全商品が有効です。
   - `"rejected"` に項目があれば、その `reason` に従って直す。
3. サイトの **ショップ** ページを開いて、商品が表示されることを確認する。

> 反映されないとき: ブラウザを再読み込み（Ctrl/Cmd + Shift + R）。それでもダメなら Vercel の Deployments でビルドが失敗していないか確認してください。

---

## 7. よくあるミス

| 症状 | 原因 |
|---|---|
| 商品が表示されない | `/api/shop/check` の `rejected` を見る。`id` の重複・大文字・`price` が小数など |
| ビルドが失敗する | カンマ忘れ、`{ }` や引用符の閉じ忘れ。貼り付け位置が配列の外になっていないか確認 |
| 見た目が変わらない | CSSクラス名の打ち間違い、または `globals.css` に未追加 |
| 購入済みなのに効果が消えた | `id` を変更した／商品を削除した。`id` は戻し、隠すなら `hidden: true` を使う |
