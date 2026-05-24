/**
 * オーケストラ・セッティング表の config スキーマ
 * ポータル統合時はこの JSON を API で保存・読み込みする想定
 */

/** 弦楽器の半円ガイド（半径の間隔で複数列を定義） */
export interface StringRadiiConfig {
  /** 1列目の半径 */
  firstR: number;
  /** 列間の半径増分 */
  interval: number;
  /** 列数（1〜5） */
  count: number;
}

/** 管楽器の水平ガイド線 */
export interface WindLinesConfig {
  /** 1列目（最前線）の y 座標 */
  y1: number;
  /** 2列目の y 座標 */
  y2: number;
  /** 3列目（最奥）の y 座標 */
  y3: number;
  /** 使用する列数（1〜3） */
  count?: number;
  /** 等間隔で計算するか */
  equalSpacing?: boolean;
  /** 等間隔時の間隔（y1 - step, y1 - 2*step） */
  equalStep?: number;
}

/** 弦楽器の配置タイプ */
export type StringLayoutType = "straight" | "facing";

/** 椅子1席の位置と角度 */
export interface SeatConfig {
  id: string;
  x: number;
  y: number;
  /** 'stand' のとき譜面台として描画。'timpani-drum' はティンパニの〇。未指定は 'seat' */
  type?: "seat" | "stand" | "timpani-drum";
  /** ティンパニの〇の半径（type が 'timpani-drum' のときのみ使用） */
  timpaniRadius?: number;
  /** 回転角度（度、0〜360）。未指定は 0。指揮台に依存しない独立した値 */
  rotation?: number;
  /** @deprecated 旧データ互換用。rotation を優先すること */
  angleOffsetDeg?: number;
  /** パート名（例: Vn1, Va）。キャンバス上のラベル表示に使用 */
  partName?: string;
  /** 個人名（名字など）。入力時はパート名より優先表示 */
  playerName?: string;
  /** デバッグ用・識別用の席番号（1,2,3...）。テンプレート生成時に付与。椅子のみ。 */
  seatNumber?: number;
  /** 椅子の種類。'bench' はピアノ椅子（二重枠）。'bass' はバス椅子（ティンパニ同様小さい〇）。未指定は 'standard' */
  chairType?: "standard" | "bench" | "bass";
  /** 譜面台のみ: 中心（指揮台）を向くか。false のときは rotation をそのまま使用。未指定時は弦は true・2管2列は false として扱う */
  standFacesCenter?: boolean;
  /** 椅子のみ: 中心（指揮台）を向くか。false のときは rotation をそのまま使用。未指定は true */
  seatFacesCenter?: boolean;
  /** ステージ有効範囲外にある場合 true（表示時算出。保存しない） */
  isOutOfBounds?: boolean;
}

/** 指揮台の位置（将来のスナップ・制限もここで管理可能） */
export interface ConductorConfig {
  x: number;
  y: number;
}

/** ステージの可変バウンディングボックス（指揮台中心軸 50 を基準） */
export interface StageConfig {
  /** 幅（X方向。中心から左右に width/2） */
  width: number;
  /** 奥行き（Y方向。yOffset から奥に depth 分） */
  depth: number;
  /** 手前端の Y 座標（客席側）。奥端は yOffset - depth */
  yOffset: number;
  /** ひな壇（山台）の配列。手前から奥の順で指定 */
  risers?: RiserConfig[];
}

/** ひな壇（山台）1段の定義。y=手前端のY、幅・高さで矩形を描画 */
export interface RiserConfig {
  /** 手前端の Y 座標（客席側） */
  y: number;
  /** 幅（X方向。中心50で左右に width/2） */
  width: number;
  /** 奥行き（高さ）。矩形は y - height 〜 y の範囲 */
  height: number;
  /** 表示ラベル（例: "1st Riser"） */
  label?: string;
}

export const DEFAULT_STAGE_CONFIG: StageConfig = {
  width: 132,
  depth: 77,
  yOffset: 88,
  risers: [],
};

/** オーケストラ・セッティング表の全体 config（JSON として保存・読み込み） */
export interface OrchestraConfig {
  /** 弦楽器の半径設定 */
  stringRadii: StringRadiiConfig;
  /** 管楽器の y 座標 */
  windLines: WindLinesConfig;
  /** 弦楽器の配置タイプ（ストレート / 対向） */
  stringLayoutType: StringLayoutType;
  /** スマートクリッピング境界（管楽器1列目の y。この値より奥の半円は非表示） */
  clipBoundaryY: number;
  /** 椅子の位置と角度 */
  seats: SeatConfig[];
  /** 指揮台の位置。null のときは未追加（椅子タブから追加可能） */
  conductor: ConductorConfig | null;
  /** ステージ有効範囲（可変バウンディングボックス）。未指定時は DEFAULT_STAGE_CONFIG */
  stageConfig?: StageConfig;
  /** UI: 椅子のパート名ラベルを表示するか。未指定は true */
  showPartLabels?: boolean;
  /** メタ（保存日時・タイトルなど将来用） */
  meta?: {
    /** 複数保存用の一意ID（localStorage管理用） */
    id?: string;
    title?: string;
    updatedAt?: string;
    /** 指揮者名（例: 指揮: 山田太郎） */
    conductorName?: string;
    /** 自動譜面台用のラベル。キーは stand の id（auto-stand-...）。 */
    standNames?: Record<string, string>;
    /** 木管レイヤー（2管2列）の表示フラグ */
    showWindsLayer?: boolean;
    /** ティンパニレイヤーの表示フラグ */
    showTimpaniLayer?: boolean;
    /** ティンパニセットの数（1〜5）。showTimpaniLayer 時のみ有効 */
    timpaniCount?: number;
    /** ガイドライン吸着を有効にするか（未指定時は true 扱い） */
    snapToGuidesEnabled?: boolean;
    /** ステージ枠（有効範囲）を使うか。未指定時は true 扱い */
    stageBoundsEnabled?: boolean;
    /** ホール図面（背景画像）。data URL で保持し、PNG/JPG/SVG を取り込み可能 */
    hallPlan?: {
      dataUrl: string;
      name?: string;
      mimeType?: string;
      sourceType?: "image" | "pdf";
      /** ステージ左上基準の X オフセット（viewBox座標） */
      offsetX?: number;
      /** ステージ上端基準の Y オフセット（viewBox座標） */
      offsetY?: number;
      /** 拡大率（1 = ステージ枠と同じ大きさ） */
      scale?: number;
      /** 透明度（0〜1） */
      opacity?: number;
    };
    /** 図面編集モード（ON中は図面のみ操作可能） */
    hallPlanEditEnabled?: boolean;
    /** テンプレ配置後は椅子と譜面台の紐づけを解除（譜面台は config.seats に独立して保持し、自動追従しない） */
    standsUnlinked?: boolean;
    /** 自動生成譜面台で非表示にする ID 一覧（auto-stand-...） */
    hiddenAutoStandIds?: string[];
    /** 譜面台ごとに「中心を向く」を上書き。キーは stand の id。auto-stand-* 用 */
    standFacesCenterById?: Record<string, boolean>;
    /** 譜面台の角度を上書き（度 0〜360）。キーは stand の id。auto-stand-* 用 */
    standRotationById?: Record<string, number>;
  };
}

const DEFAULT_STRING: StringRadiiConfig = {
  firstR: 25,
  interval: 18,
  count: 4,
};

const DEFAULT_WIND: WindLinesConfig = {
  y1: 32,
  y2: 16,
  y3: 0,
  equalSpacing: true,
  equalStep: 16,
};

/** 初期 config を生成（conductor は null で未追加、椅子タブから追加可能） */
export function createDefaultConfig(
  conductor: ConductorConfig | null,
  initialSeats: { id: string; x: number; y: number }[],
  overrides?: Partial<Pick<OrchestraConfig, "stringLayoutType" | "windLines">>
): OrchestraConfig {
  return {
    stringRadii: { ...DEFAULT_STRING },
    windLines: { ...DEFAULT_WIND, ...overrides?.windLines },
    stringLayoutType: overrides?.stringLayoutType ?? "straight",
    clipBoundaryY: 30,
    seats: initialSeats.map((s) => ({ ...s, rotation: 0 })),
    conductor: conductor ? { ...conductor } : null,
    stageConfig: { ...DEFAULT_STAGE_CONFIG, risers: [...(DEFAULT_STAGE_CONFIG.risers ?? [])] },
    meta: { updatedAt: new Date().toISOString(), snapToGuidesEnabled: true },
  };
}

/** config の管楽器 Y 座標を配列で取得（描画用）。count で 0〜3 本に制限 */
export function getWindLinesY(wind: WindLinesConfig): number[] {
  let arr: number[];
  if (wind.equalSpacing && wind.equalStep != null) {
    arr = [wind.y1, wind.y1 - wind.equalStep, wind.y1 - 2 * wind.equalStep];
  } else {
    arr = [wind.y1, wind.y2, wind.y3];
  }
  const n = Math.max(0, Math.min(3, wind.count ?? 3));
  return n === 0 ? [] : arr.slice(0, n);
}

/** config の弦楽器半径リストを取得（描画用）。count で 0〜5 列に制限。0 のときは空配列 */
export function getStringRadiiList(sr: StringRadiiConfig): number[] {
  const n = Math.max(0, Math.min(5, sr.count));
  if (n === 0) return [];
  return Array.from({ length: n }, (_, i) => sr.firstR + i * sr.interval);
}

/** 椅子がステージ有効範囲外かどうか（指揮台中心軸 centerX を基準に stage の矩形で判定） */
export function isSeatOutOfBounds(
  seat: SeatConfig,
  stage: StageConfig,
  centerX: number = 50
): boolean {
  if (seat.type === "stand") return false;
  const xMin = centerX - stage.width / 2;
  const xMax = centerX + stage.width / 2;
  const yMin = stage.yOffset - stage.depth;
  const yMax = stage.yOffset;
  return (
    seat.x < xMin ||
    seat.x > xMax ||
    seat.y < yMin ||
    seat.y > yMax
  );
}

/** localStorage のキー（詳細設定・前回値の復元用） */
export const ORCHESTRA_SETTING_STORAGE_KEY = "orchestra-setting-config";

/** 複数セッティング保存用のキー（v2） */
export const ORCHESTRA_SETTING_STORAGE_KEY_MULTI = "orchestra-setting-configs-v2";

export interface StoredOrchestraConfig {
  id: string;
  config: OrchestraConfig;
}

/** localStorage に config を保存（詳細設定の次回復元用） */
export function saveOrchestraConfigToStorage(config: OrchestraConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ORCHESTRA_SETTING_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // quota or private mode
  }
}

/** localStorage から config を読み込み。失敗時は null */
export function loadOrchestraConfigFromStorage(): OrchestraConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ORCHESTRA_SETTING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OrchestraConfig;
    if (!parsed?.stringRadii || !parsed?.windLines || parsed.clipBoundaryY == null) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** 複数の config をまとめて読み込み（なければ空配列）。旧単一キーからの移行も兼ねる */
export function loadAllOrchestraConfigsFromStorage(): StoredOrchestraConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ORCHESTRA_SETTING_STORAGE_KEY_MULTI);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredOrchestraConfig[];
      if (Array.isArray(parsed)) return parsed;
    }
    // v2 がなければ、旧キーから 1 件だけ移行
    const single = loadOrchestraConfigFromStorage();
    if (!single) return [];
    const id =
      single.meta?.id ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? (crypto as any).randomUUID()
        : String(Date.now()));
    const withId: OrchestraConfig = { ...single, meta: { ...single.meta, id } };
    const list: StoredOrchestraConfig[] = [{ id, config: withId }];
    window.localStorage.setItem(ORCHESTRA_SETTING_STORAGE_KEY_MULTI, JSON.stringify(list));
    return list;
  } catch {
    return [];
  }
}

/** 1件の config を保存・更新し、最新の一覧を返す（単一キーも併せて更新） */
export function saveOrchestraConfigToStorageList(config: OrchestraConfig): StoredOrchestraConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const list = loadAllOrchestraConfigsFromStorage();
    const id =
      config.meta?.id ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? (crypto as any).randomUUID()
        : String(Date.now()));
    const withId: OrchestraConfig = {
      ...config,
      meta: { ...config.meta, id },
    };
    const idx = list.findIndex((c) => c.id === id);
    if (idx >= 0) {
      list[idx] = { id, config: withId };
    } else {
      list.push({ id, config: withId });
    }
    window.localStorage.setItem(ORCHESTRA_SETTING_STORAGE_KEY_MULTI, JSON.stringify(list));
    // 互換のため「最後に開いた1件」としても残す
    saveOrchestraConfigToStorage(withId);
    return list;
  } catch {
    return [];
  }
}

/** 指定した ID の config を削除し、最新の一覧を返す */
export function deleteOrchestraConfigFromStorageList(id: string): StoredOrchestraConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const list = loadAllOrchestraConfigsFromStorage();
    const next = list.filter((item) => item.id !== id);
    window.localStorage.setItem(ORCHESTRA_SETTING_STORAGE_KEY_MULTI, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

/** 指定した ID の config に patch をマージして保存し、最新の一覧を返す（ファイル名変更・上書きなど） */
export function updateOrchestraConfigInStorageList(
  id: string,
  patch: Partial<OrchestraConfig>
): StoredOrchestraConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const list = loadAllOrchestraConfigsFromStorage();
    const idx = list.findIndex((c) => c.id === id);
    if (idx < 0) return list;
    const item = list[idx];
    const updatedConfig: OrchestraConfig = {
      ...item.config,
      ...patch,
      meta: { ...item.config.meta, ...patch.meta },
    };
    list[idx] = { id, config: updatedConfig };
    window.localStorage.setItem(ORCHESTRA_SETTING_STORAGE_KEY_MULTI, JSON.stringify(list));
    saveOrchestraConfigToStorage(updatedConfig);
    return list;
  } catch {
    return [];
  }
}

/** 新規として保存（新 ID 発行）し、一覧と保存した1件を返す（名前を付けて保存用） */
export function saveOrchestraConfigAsNewToStorageList(
  config: OrchestraConfig,
  title: string
): { list: StoredOrchestraConfig[]; stored: StoredOrchestraConfig } | null {
  if (typeof window === "undefined") return null;
  try {
    const list = loadAllOrchestraConfigsFromStorage();
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? (crypto as { randomUUID(): string }).randomUUID()
        : String(Date.now());
    const withId: OrchestraConfig = {
      ...config,
      meta: {
        ...config.meta,
        id,
        title: title.trim() || undefined,
        updatedAt: new Date().toISOString(),
      },
    };
    const stored: StoredOrchestraConfig = { id, config: withId };
    list.unshift(stored);
    window.localStorage.setItem(ORCHESTRA_SETTING_STORAGE_KEY_MULTI, JSON.stringify(list));
    saveOrchestraConfigToStorage(withId);
    return { list, stored };
  } catch {
    return null;
  }
}

