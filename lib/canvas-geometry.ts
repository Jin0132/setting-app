/**
 * オーケストラ・キャンバス用の幾何ヘルパー
 * （スナップ・viewBox クランプ・境界投影）
 */

import type { SeatConfig } from "@/lib/orchestra-config";
import {
  VIEWBOX,
  VIEWBOX_MIN_X,
  VIEWBOX_MAX_X,
  VIEWBOX_MIN_Y,
  VIEWBOX_MAX_Y,
} from "@/lib/canvas-constants";
import { ORCHESTRA_GLOBAL_CONFIG } from "@/components/Templates";

export const GUIDE_CENTER_X = 50;
export const GUIDE_CENTER_Y = 83;
export const BOUNDARY_Y_GUIDE = 38;

/** 弦楽器パート（焦点を向く対象） */
export const STRING_PART_NAMES = ["Vn1", "Vn2", "Va", "Vc"];

/** 譜面台用: 座標 (x, y) から指揮台を向く角度（0〜360） */
export function standAngleDeg(x: number, y: number): number {
  const rad = Math.atan2(
    ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.y - y,
    ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.x - x
  );
  const deg = (rad * 180) / Math.PI - 90;
  return ((deg % 360) + 360) % 360;
}

/** 1列目 1番と2番の円周上の弧の長さ（r=25）。Standard Pult Distance */
export const STANDARD_PULT_DISTANCE = (() => {
  const r1 = 25;
  const yEnd = 82;
  const dx = Math.sqrt(r1 * r1 - (yEnd - GUIDE_CENTER_Y) * (yEnd - GUIDE_CENTER_Y));
  const thetaLeft = Math.atan2(yEnd - GUIDE_CENTER_Y, -dx);
  const thetaRight = Math.atan2(yEnd - GUIDE_CENTER_Y, dx);
  return (r1 * (thetaRight - thetaLeft)) / 7;
})();

/** 後方互換・プルトセット用 */
export const UNIT_DISTANCE = STANDARD_PULT_DISTANCE;

/** 指揮台方向へのオフセット係数（譜面台をペア中点から内側にずらす） */
export const STAND_INWARD_OFFSET = 0.28;

/** ガイドへの吸着が有効になる距離 */
export const SNAP_THRESHOLD = 1;

export type ViewBounds = { minX: number; maxX: number; minY: number; maxY: number };

export type ViewState = {
  viewX: number;
  viewY: number;
  viewW: number;
  viewH: number;
};

/** 1点を y=38 以上に収める。はみ出す場合は y=38 の弦上に投影 */
export function clampToBoundary(
  cx: number,
  cy: number,
  r: number,
  x: number,
  y: number
): { x: number; y: number } {
  if (y >= BOUNDARY_Y_GUIDE) return { x, y };
  const halfChord = Math.sqrt(
    Math.max(0, r * r - (BOUNDARY_Y_GUIDE - cy) * (BOUNDARY_Y_GUIDE - cy))
  );
  const xMin = cx - halfChord;
  const xMax = cx + halfChord;
  return { x: Math.max(xMin, Math.min(xMax, x)), y: BOUNDARY_Y_GUIDE };
}

/** 椅子ドラッグ確定時: スナップONかつガイド近傍のときだけ吸着 */
export function snapSeatPositionToGuides(
  seat: SeatConfig,
  pos: { x: number; y: number },
  opts: {
    guideCenterX: number;
    guideCenterY: number;
    arcRadii: number[];
    windLinesY: number[];
    clipY: number;
  }
): { x: number; y: number } {
  const { guideCenterX, guideCenterY, arcRadii, windLinesY } = opts;
  const id = typeof seat.id === "string" ? seat.id : String(seat.id);

  if (id.startsWith("wind-")) {
    if (windLinesY.length === 0) return pos;
    let best = windLinesY[0];
    for (const y of windLinesY) {
      if (Math.abs(y - pos.y) < Math.abs(best - pos.y)) best = y;
    }
    if (Math.abs(best - pos.y) > SNAP_THRESHOLD) return pos;
    return { x: pos.x, y: best };
  }

  if (seat.type === "stand") return pos;

  if (arcRadii.length === 0) return pos;
  const d = Math.hypot(pos.x - guideCenterX, pos.y - guideCenterY);
  let r = arcRadii[0];
  for (const rr of arcRadii) {
    if (Math.abs(rr - d) < Math.abs(r - d)) r = rr;
  }
  let x: number;
  let y: number;
  if (d < 1e-6) {
    x = guideCenterX + r;
    y = guideCenterY;
  } else {
    x = guideCenterX + (r * (pos.x - guideCenterX)) / d;
    y = guideCenterY + (r * (pos.y - guideCenterY)) / d;
  }
  const snapped = clampToBoundary(guideCenterX, guideCenterY, r, x, y);
  if (Math.hypot(snapped.x - pos.x, snapped.y - pos.y) > SNAP_THRESHOLD) return pos;
  return snapped;
}

/** ステージ（＋マージン）が常に収まるように viewBox をクランプ */
export function clampView(
  viewX: number,
  viewY: number,
  viewW: number,
  viewH: number,
  bounds?: ViewBounds
): ViewState {
  const w = VIEWBOX.width;
  const h = VIEWBOX.height;
  const minW = 26;
  let maxW: number;
  if (bounds) {
    const boundsWidth = bounds.maxX - bounds.minX;
    const boundsHeight = bounds.maxY - bounds.minY;
    const requiredForWidth = boundsWidth;
    const requiredForHeight = (boundsHeight * w) / h;
    maxW = Math.max(requiredForWidth, requiredForHeight);
  } else {
    const maxViewH = VIEWBOX_MAX_Y - VIEWBOX_MIN_Y;
    maxW = (maxViewH * w) / h;
  }
  const clampedW = Math.max(minW, Math.min(maxW, viewW));
  const clampedH = clampedW * (h / w);
  const minX = bounds?.minX ?? VIEWBOX_MIN_X;
  const maxX = (bounds?.maxX ?? VIEWBOX_MAX_X) - clampedW;
  const minY = bounds?.minY ?? VIEWBOX_MIN_Y;
  const maxY = (bounds?.maxY ?? VIEWBOX_MAX_Y) - clampedH;
  let nextX = Math.max(minX, Math.min(maxX, viewX));
  if (bounds) {
    const boundsWidth = bounds.maxX - bounds.minX;
    const boundsHeight = bounds.maxY - bounds.minY;
    const fullyCoversBounds =
      clampedW >= boundsWidth - 1e-6 && clampedH >= boundsHeight - 1e-6;
    if (fullyCoversBounds && Math.abs(clampedW - maxW) < 1e-6) {
      const center = bounds.minX + boundsWidth / 2;
      nextX = center - clampedW / 2;
    }
  }
  return {
    viewX: nextX,
    viewY: Math.max(minY, Math.min(maxY, viewY)),
    viewW: clampedW,
    viewH: clampedH,
  };
}
