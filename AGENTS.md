# AGENTS.md — setting-app 向けエージェント／開発メモ

このファイルは、人がコードを触るときと、Cursor などの AI が編集するときの共通ガイドです。短く保ち、事実と違う内容はすぐ直してください。

---

## プロジェクト一言

オーケストラのステージ配置図をブラウザで作る Next.js アプリ。サーバー API はなく、状態はクライアントの localStorage に保存する。

---

## 触る前に守ること

1. **ユーザーデータは Git に入れない**  
   配置 JSON はブラウザ内。ソースだけをコミットする。

2. **座標系を壊さない**（`lib/canvas-constants.ts`）  
   - ステージ中央 X = **50**  
   - 手前（客席側）ほど **Y が大きい**（指揮台初期はおよそ `y=88`）  
   - 奥ほど Y が小さい  
   - 指揮台は X=50 にスナップしうる  

3. **スキーマの正本は `OrchestraConfig`**（`lib/orchestra-config.ts`）  
   フィールド追加・改名はここを先に直し、保存・import・描画の整合を取る。  
   `SeatConfig.angleOffsetDeg` は deprecated。新規は `rotation` を使う。

4. **巨大ファイルを無計画に増やさない**  
   `components/OrchestraCanvas.tsx` はまだ大きい（描画・席ドラッグ中心）。  
   新機能は可能なら別モジュール／既存 `hooks/` へ切り出してから繋ぐ。

5. **UI 文言は日本語**を既存に合わせる。不要な英語コメントや装飾を増やさない。

6. **依頼範囲外のリファクタ・依存追加をしない**（ユーザーが求めていない掃除・新ライブラリは避ける）。

---

## ディレクトリ責務

| パス | 役割 |
|------|------|
| `app/` | ルート。`page.tsx` が `dashboard` / `setup` / `editor` の段階切替 |
| `components/OrchestraCanvas.tsx` | 編集画面のオーケストレーション（パネル配線・席ドラッグ・描画） |
| `lib/canvas-geometry.ts` | スナップ・`clampView`・境界投影などの純関数 |
| `lib/canvas-export.ts` | PNG / SVG / PDF 書き出し |
| `lib/orchestra-config.ts` | 型・デフォルト・localStorage CRUD・範囲外判定 |
| `lib/canvas-constants.ts` | viewBox・中心・指揮台など定数 |
| `lib/hall-plan-utils.ts` | ホール図面（画像/PDF→data URL）。クライアント専用 |
| `components/Templates.ts` | 配置テンプレート生成 |
| `hooks/useOrchestraPanZoom.ts` | パン／ズーム／ピンチ（ステージ bounds 対応） |
| `hooks/useSeatSelection.ts` | 矩形範囲選択・クリック選択ヘルパー |
| `hooks/useLongPressTooltip.ts` | 長押しツールチップ（タッチ） |

### キャンバス操作

- パン／ズームは `useOrchestraPanZoom`（旧 `useViewBoxPanZoom` は互換 re-export）
- 範囲選択は `useSeatSelection`（Shift+背景ドラッグは Canvas 側で開始）
- 長押しツールチップは `useLongPressTooltip`
- 席／指揮台ドラッグと SVG 描画はまだ `OrchestraCanvas.tsx` 内（次の分割候補）

---

## 永続化

| キー | 用途 |
|------|------|
| `orchestra-setting-configs-v2` | 複数ファイル一覧 `{ id, config }[]` |
| `orchestra-setting-config` | 単一・互換（最後に触った1件など） |

- 保存 API: `saveOrchestraConfigToStorageList` / `updateOrchestraConfigInStorageList` / `saveOrchestraConfigAsNewToStorageList` など（同ファイル）
- 共有: URL ハッシュ `#import=<base64>`（`app/page.tsx` で読込）
- `meta.hallPlan.dataUrl` は大きくなりうる。localStorage 上限に注意。大きな図面まわりを触るときは容量を意識する。

---

## 画面フロー

```
dashboard →（新規）→ setup → editor
dashboard →（保存済みを開く / #import）→ editor
editor の「戻る」→ 現状は setup（dashboard ではない）※既知の UX 癖
```

---

## よくある作業の指針

### 配置・幾何を変える

- テンプレ: `components/Templates.ts`
- 定数: `lib/canvas-constants.ts`
- 可能なら UI コンポーネントではなく純関数側を直し、あとでテストを足しやすい形を保つ

### 保存・一覧・JSON

- `lib/orchestra-config.ts` と `components/Dashboard.tsx` / `EditorView.tsx`
- import 失敗を黙殺している箇所がある。改善するならユーザー向けメッセージを足す

### キャンバス操作

- 現状の実装本体は `OrchestraCanvas.tsx`（描画・席ドラッグ）
- パン／ズーム・範囲選択・長押しは hooks に切り出し済み

### PDF / 図面

- 読込: `lib/hall-plan-utils.ts`（pdfjs は **動的 import**。トップレベル import で DOM 依存をサーバー評価させない）
- 書き出し: `lib/canvas-export.ts` + jspdf

---

## やってはいけないこと（現時点）

- Windows 由来の `node_modules` をコピーして使う（必ず当該 OS で `npm install`）
- 秘密情報をリポジトリにコミットする（`.env*` は gitignore 済み）
- `OrchestraConfig` を壊す破壊的変更を、マイグレーションや互換なしで入れる
- テストも README もなしのまま、大規模リライトだけ行う

---

## 既知の負債（計画的に直す）

1. README / 本ファイルの維持
2. `OrchestraCanvas` の描画・席ドラッグのさらなる分割
3. スキーマ検証（Zod 等）と import エラー表示
4. 大きな hallPlan の保存先見直し（IndexedDB 等）
5. 欠落 PWA アイコン・`FUTURE_TASKS.md` の操作パネル

---

## コマンド

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint
```

テストスクリプトは未整備。

---

## 変更を出したあと

- 配置や保存に触れたら、ダッシュボード → 新規 or 既存 → 保存 → 再読込の最短確認を行う
- キャンバスに触れたらパン／ズーム／1 席のドラッグが動くか確認する
