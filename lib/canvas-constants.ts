/**
 * オーケストラ・セッティング表キャンバス定数
 *
 * 【黄金律】viewBox="0 -25 100 120" を基準に
 * - y=95  … 一番手前（客席・指揮台足元付近）
 * - y=-25 … 一番奥（弦楽器4列目 r=79 が収まる余白）
 */

/** 表示範囲 (viewBox)。パン・ズームで r=79 全域をカバーするため広めに定義 */
export const VIEWBOX = { width: 100, height: 120 };

/** 可動範囲: X軸は左右を大幅に拡張（弦 r=79 の端までスムーズに編集可能） */
export const VIEWBOX_MIN_X = -120;
export const VIEWBOX_MAX_X = 220;

/** 表示範囲のY最小・最大（クランプ用）。下端は y=100（指揮台のすぐ後ろ）を絶対限界とする */
export const VIEWBOX_MIN_Y = -25;
export const VIEWBOX_MAX_Y = 100;

/** ステージ中央のX座標 */
export const STAGE_CENTER_X = 50;

/** 管楽器ガイド線のY座標（指揮者視点で奥→手前の順） */
export const WIND_LINES_Y = [-10, 10, 30] as const;

/** 弦楽器と管楽器の境界線 Y（弦楽器ガイドはここ y=38 でカット） */
export const BOUNDARY_Y = 38;

/** 指揮台を追加したときの初期位置（x=50 に吸着、y=88） */
export const CONDUCTOR_DEFAULT = { x: 50, y: 88 };

/** 指揮台を離したときに吸着するX座標（垂直中央） */
export const CONDUCTOR_SNAP_X = 50;

/** 弦楽器1列目の半円配置: 指揮台からの距離（viewBox 単位） */
export const STRING_ARC_RADIUS = 25;
