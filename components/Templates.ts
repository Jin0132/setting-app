"use client";

import type { SeatConfig, StringRadiiConfig } from "@/lib/orchestra-config";
import { getStringRadiiList } from "@/lib/orchestra-config";

const GUIDE_CENTER_X = 50;
const GUIDE_CENTER_Y = 83;
const BOUNDARY_Y_GUIDE = 38;

const FOCUS_X = 50;
const FOCUS_Y = 82;

/** 全テンプレート共通のグローバル設定（ビジュアル・譜面台・役割など） */
export const ORCHESTRA_GLOBAL_CONFIG = {
  concertmasterSeatNumber: 1,
  focus: { x: FOCUS_X, y: FOCUS_Y },
  conductorOrigin: { x: GUIDE_CENTER_X, y: GUIDE_CENTER_Y },
  standOffset: 7.2,
  timpaniStandOffsetWhenSingle: 12,
  timpaniArcRadius: 7.2,
  SNAP_THRESHOLD: 1.0,
} as const;

/** ティンパニのデフォルト半径（最大→最小の5段階） */
export const TIMPANI_DEFAULT_RADII = [4.2, 3.54, 2.99, 2.52, 2.15];

/** 水平を 0° としたとき、座標 (x, y) から焦点 (50, 82) を向くための角度（0〜360） */
export function focusAngleDeg(x: number, y: number): number {
  const rad = Math.atan2(ORCHESTRA_GLOBAL_CONFIG.focus.y - y, ORCHESTRA_GLOBAL_CONFIG.focus.x - x);
  const deg = (rad * 180) / Math.PI - 90;
  return ((deg % 360) + 360) % 360;
}

/** 譜面台用: 座標 (x, y) から指揮台 (50, 83) を向くための角度（0〜360） */
export function standAngleDeg(x: number, y: number): number {
  const rad = Math.atan2(
    ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.y - y,
    ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.x - x
  );
  const deg = (rad * 180) / Math.PI - 90;
  return ((deg % 360) + 360) % 360;
}

/** 6型テンプレート用: シート2 / シート3 を唯一のソースとするマスターデータ。yRule/xRule でデータ駆動。 */
export type YRule = "82固定" | "ID:2と同期" | "auto";
export type XRuleType = "左端" | "右端" | "Pult" | "Mid" | "Lerp";

export interface SeatSetting {
  id: number;
  r: number;
  yRule: YRule;
  xRule: string;
  xRuleType: XRuleType;
  part?: string;
  pultFromId?: number;
  pultSteps?: number;
  midIds?: [number, number];
  lerpIds?: [number, number];
  lerpT?: number;
  pair?: number;
}

export const straightSeatSettings: SeatSetting[] = [
  { id: 1, r: 25, part: "Concertmaster", yRule: "82固定", xRule: "Left Edge", xRuleType: "左端", pair: 2 },
  { id: 2, r: 25, part: "Vn1",          yRule: "auto",  xRule: "1番を起点・標準プルト距離分", xRuleType: "Pult", pultFromId: 1, pultSteps: 1, pair: 1 },
  { id: 3, r: 25, part: "Vn2",          yRule: "auto",  xRule: "1番を起点・標準プルト距離×2", xRuleType: "Pult", pultFromId: 1, pultSteps: 2, pair: 4 },
  { id: 4, r: 25, part: "Vn2",          yRule: "auto",  xRule: "1番を起点・標準プルト距離×3", xRuleType: "Pult", pultFromId: 1, pultSteps: 3, pair: 3 },
  { id: 5, r: 25, part: "Va",           yRule: "auto",  xRule: "1番を起点・標準プルト距離×4", xRuleType: "Pult", pultFromId: 1, pultSteps: 4, pair: 6 },
  { id: 6, r: 25, part: "Va",           yRule: "auto",  xRule: "1番を起点・標準プルト距離×5", xRuleType: "Pult", pultFromId: 1, pultSteps: 5, pair: 5 },
  { id: 7, r: 25, part: "Vc",           yRule: "auto",  xRule: "8番を起点・標準プルト距離分(内)", xRuleType: "Pult", pultFromId: 8, pultSteps: -1, pair: 8 },
  { id: 8, r: 25, part: "Vc",           yRule: "82固定",xRule: "Right Edge", xRuleType: "右端", pair: 7 },
  { id: 9, r: 43, part: "Vn1",          yRule: "82固定",xRule: "Left Edge", xRuleType: "左端", pair: 10 },
  { id: 10, r: 43, part: "Vn1",         yRule: "ID:2と同期", xRule: "9番から標準プルト距離分", xRuleType: "Pult", pultFromId: 9, pultSteps: 1, pair: 9 },
  { id: 11, r: 43, part: "Vn2",         yRule: "auto",  xRule: "Mid(1,9) x軸の中間値", xRuleType: "Mid", midIds: [1, 9], pair: 12 },
  { id: 12, r: 43, part: "Vn2",         yRule: "auto",  xRule: "11番を起点・標準プルト距離分", xRuleType: "Pult", pultFromId: 11, pultSteps: 1, pair: 11 },
  { id: 13, r: 43, part: "Va",          yRule: "auto",  xRule: "14番を起点・標準プルト距離分(内)", xRuleType: "Pult", pultFromId: 14, pultSteps: -1, pair: 14 },
  { id: 14, r: 43, part: "Va",          yRule: "auto",  xRule: "Mid(8,15) x軸の中間値", xRuleType: "Mid", midIds: [8, 15], pair: 13 },
  { id: 15, r: 43, part: "Vc",          yRule: "82固定",xRule: "Right Edge", xRuleType: "右端" },
  { id: 16, r: 61, part: "Vn1",         yRule: "82固定",xRule: "Left Edge", xRuleType: "左端", pair: 17 },
  { id: 17, r: 61, part: "Vn1",         yRule: "ID:2と同期", xRule: "16番から標準プルト距離分", xRuleType: "Pult", pultFromId: 16, pultSteps: 1, pair: 16 },
  { id: 18, r: 61, part: "Vn2",         yRule: "auto",  xRule: "Mid(9,16) x軸の中間値", xRuleType: "Mid", midIds: [9, 16] },
];

export const antiphonalSeatSettings: SeatSetting[] = [
  { id: 1,  r: 25, part: "Concertmaster",  yRule: "82固定",       xRule: "Mid(1,2)",                     xRuleType: "Mid",  midIds: [1, 2], pair: 2 },
  { id: 2,  r: 25, part: "Vn1",  yRule: "auto",         xRule: "Pult from 1 steps 1",          xRuleType: "Pult",  pultFromId: 1,  pultSteps: 1, pair: 1 },
  { id: 3,  r: 25, part: "Vc",   yRule: "auto",         xRule: "Pult from 1 steps 2",          xRuleType: "Pult",  pultFromId: 1,  pultSteps: 2, pair: 4 },
  { id: 4,  r: 25, part: "Vc",   yRule: "auto",         xRule: "Pult from 1 steps 3",          xRuleType: "Pult",  pultFromId: 1,  pultSteps: 3, pair: 3 },
  { id: 5,  r: 25, part: "Va",   yRule: "auto",         xRule: "Pult from 1 steps 4",          xRuleType: "Pult",  pultFromId: 1,  pultSteps: 4, pair: 6 },
  { id: 6,  r: 25, part: "Va",   yRule: "auto",         xRule: "Pult from 1 steps 5",          xRuleType: "Pult",  pultFromId: 1,  pultSteps: 5, pair: 5 },
  { id: 7,  r: 25, part: "Vn2",  yRule: "auto",         xRule: "Pult from 1 steps 6",          xRuleType: "Pult",  pultFromId: 1,  pultSteps: 6, pair: 8 },
  { id: 8,  r: 25, part: "Vn2",  yRule: "82固定",       xRule: "Pult from 1 steps 7 (Right Edge)", xRuleType: "Pult", pultFromId: 1, pultSteps: 7, pair: 7 },
  { id: 9,  r: 43, part: "Vn1",  yRule: "82固定",       xRule: "Left Edge",                     xRuleType: "左端", pair: 10 },
  { id: 10, r: 43, part: "Vn1",  yRule: "ID:2と同期",   xRule: "Pult from 9 steps 1",           xRuleType: "Pult", pultFromId: 9,  pultSteps: 1, pair: 9 },
  { id: 11, r: 43, part: "Vc",   yRule: "auto",         xRule: "Mid(1,1)",                      xRuleType: "Mid",  midIds: [1, 1] },
  { id: 12, r: 43, part: "Va",   yRule: "auto",         xRule: "Pult from 13 steps -1",         xRuleType: "Pult", pultFromId: 13, pultSteps: -1, pair: 13 },
  { id: 13, r: 43, part: "Va",   yRule: "auto",         xRule: "Mid(8,15)",                     xRuleType: "Mid",  midIds: [8, 15], pair: 12 },
  { id: 14, r: 43, part: "Vn2",  yRule: "auto",         xRule: "2nd row guide at y(7)",         xRuleType: "Mid",  midIds: [13, 15], pair: 15 },
  { id: 15, r: 43, part: "Vn2",  yRule: "82固定",       xRule: "Right Edge",                    xRuleType: "右端", pair: 14 },
  { id: 16, r: 61, part: "Vn1",  yRule: "82固定",       xRule: "Left Edge",                     xRuleType: "左端", pair: 17 },
  { id: 17, r: 61, part: "Vn1",  yRule: "ID:2と同期",   xRule: "Pult from 16 steps 1",          xRuleType: "Pult", pultFromId: 16, pultSteps: 1, pair: 16 },
  { id: 18, r: 61, part: "Vn2",  yRule: "82固定",       xRule: "Right Edge",                    xRuleType: "右端" },
];

/** デバッグ用: 席に適用されているルール名。SeatSetting 配列を参照してデータ駆動で表示。 */
export function getDebugRule(seat: SeatConfig, settings: SeatSetting[]): string {
  if (seat.type === "stand") return "Stand";
  const n = seat.seatNumber;
  if (n == null) return "Standard";
  const s = settings.find((x) => x.id === n);
  return s ? `${s.yRule} / ${s.xRule}` : "Standard";
}

/** 6型テンプレートの座標を構築（ストレート / 対向共通）。弦楽器の半径は stringRadii の r1,r2,r3... に連動。 */
function buildTemplateSeats(settings: SeatSetting[], stringRadii: StringRadiiConfig): SeatConfig[] {
  const cx = GUIDE_CENTER_X;
  const cy = GUIDE_CENTER_Y;
  const out: SeatConfig[] = [];
  let id = 0;
  const Y82 = 82;

  const arcRadii = getStringRadiiList(stringRadii);
  const TEMPLATE_R = [25, 43, 61] as const;
  const getR = (templateR: number): number => {
    if (arcRadii.length === 0) return stringRadii.firstR ?? 25;
    const idx = TEMPLATE_R.indexOf(templateR as (typeof TEMPLATE_R)[number]);
    if (idx < 0) return arcRadii[0] ?? 25;
    const r = arcRadii[Math.min(idx, arcRadii.length - 1)];
    return r ?? arcRadii[0] ?? 25;
  };

  const safeHalfSq = (r: number, dy: number) => Math.max(0, r * r - dy * dy);
  const xOnCircleAtY = (r: number, yVal: number, side: "left" | "right"): number => {
    const half = Math.sqrt(safeHalfSq(r, yVal - cy));
    return side === "left" ? cx - half : cx + half;
  };
  const yFromCircleX = (r: number, xVal: number): number => {
    const sq = Math.max(0, r * r - (xVal - cx) * (xVal - cx));
    return cy - Math.sqrt(sq);
  };
  const xFromCircleYLeft = (r: number, yVal: number): number | null => {
    const radicand = r * r - (yVal - cy) * (yVal - cy);
    if (radicand < 0) return null;
    return cx - Math.sqrt(radicand);
  };

  const STANDARD_PULT_DISTANCE = (() => {
    const r1 = getR(25);
    const yEnd = Y82;
    const dx = Math.sqrt(r1 * r1 - (yEnd - cy) * (yEnd - cy));
    const thetaLeft = Math.atan2(yEnd - cy, -dx);
    const thetaRight = Math.atan2(yEnd - cy, dx);
    return (r1 * (thetaRight - thetaLeft)) / 7;
  })();

  const settingsById = new Map(settings.map((s) => [s.id, s]));
  const positions = new Map<number, { x: number; y: number }>();

  const rowEndpoints: Record<number, { left: number; right: number; seatOrder: number[] }> = {
    25: { left: 1, right: 8, seatOrder: [1, 2, 3, 4, 5, 6, 7, 8] },
    43: { left: 9, right: 15, seatOrder: [9, 10, 11, 12, 13, 14, 15] },
    61: { left: 16, right: 18, seatOrder: [16, 17, 18] },
  };

  const isAntiphonal = settings === antiphonalSeatSettings;
  const computeOrder = isAntiphonal
    ? [1, 8, 9, 15, 16, 18, 2, 3, 4, 5, 6, 7, 10, 11, 13, 12, 14, 17]
    : [1, 8, 9, 15, 16, 18, 2, 3, 4, 5, 6, 7, 10, 11, 12, 14, 13, 17];

  const y2Ref = (): number => {
    const v = positions.get(2)?.y;
    return v != null && Number.isFinite(v) ? v : Y82;
  };

  for (const seatId of computeOrder) {
    const s = settingsById.get(seatId);
    if (!s) continue;
    const r = getR(s.r);
    let x: number;
    let y: number;

    if (s.yRule === "ID:2と同期" && s.xRuleType === "左端") {
      const ySync = y2Ref();
      let xLeft = xFromCircleYLeft(r, ySync);
      let yUsed = ySync;
      if (xLeft == null) {
        yUsed = Y82;
        xLeft = xFromCircleYLeft(r, yUsed);
      }
      x = xLeft ?? cx - r * 0.5;
      y = yUsed;
      positions.set(seatId, { x, y });
      continue;
    }

    if (s.yRule === "82固定") y = Y82;
    else y = cy - 1;

    switch (s.xRuleType) {
      case "左端":
        x = xOnCircleAtY(r, y, "left");
        if (s.yRule === "auto") y = yFromCircleX(r, x);
        break;
      case "右端":
        x = xOnCircleAtY(r, y, "right");
        if (s.yRule === "auto") y = yFromCircleX(r, x);
        break;
      case "Pult": {
        const fromId = s.pultFromId;
        const steps = s.pultSteps;
        if (fromId != null && steps != null && Number.isFinite(steps)) {
          const start = positions.get(fromId);
          if (start && Number.isFinite(start.x) && Number.isFinite(start.y)) {
            const thetaStart = Math.atan2(start.y - cy, start.x - cx);
            const deltaAngle = (STANDARD_PULT_DISTANCE / r) * steps;
            const theta = thetaStart + deltaAngle;
            x = cx + r * Math.cos(theta);
            y = cy + r * Math.sin(theta);
            if (s.yRule === "auto") y = yFromCircleX(r, x);
          } else {
            x = xOnCircleAtY(r, y, "left");
            if (s.yRule === "auto") y = yFromCircleX(r, x);
          }
        } else {
          const row = rowEndpoints[s.r];
          if (!row) {
            x = xOnCircleAtY(r, y, "left");
            if (s.yRule === "auto") y = yFromCircleX(r, x);
          } else {
            const leftPos = positions.get(row.left);
            const rightPos = positions.get(row.right);
            if (leftPos && rightPos && Number.isFinite(leftPos.x) && Number.isFinite(rightPos.y)) {
              const thetaL = Math.atan2(leftPos.y - cy, leftPos.x - cx);
              const thetaR = Math.atan2(rightPos.y - cy, rightPos.x - cx);
              const idx = row.seatOrder.indexOf(seatId);
              const n = row.seatOrder.length;
              const t = n > 1 && idx >= 0 ? idx / (n - 1) : 0;
              const theta = thetaL + t * (thetaR - thetaL);
              x = cx + r * Math.cos(theta);
              y = cy + r * Math.sin(theta);
              if (s.yRule === "auto") y = yFromCircleX(r, x);
            } else {
              x = xOnCircleAtY(r, y, "left");
              if (s.yRule === "auto") y = yFromCircleX(r, x);
            }
          }
        }
        break;
      }
      case "Mid": {
        const [a, b] = s.midIds ?? [1, 9];
        const pa = positions.get(a);
        const pb = positions.get(b);
        if (pa && pb && Number.isFinite(pa.x) && Number.isFinite(pb.x)) {
          x = (pa.x + pb.x) / 2;
          y = yFromCircleX(r, x);
        } else {
          x = xOnCircleAtY(r, Y82, "left");
          y = yFromCircleX(r, x);
        }
        break;
      }
      case "Lerp": {
        const [a, b] = s.lerpIds ?? [9, 18];
        const t = s.lerpT ?? 0.25;
        const pa = positions.get(a);
        const pb = positions.get(b);
        if (pa && pb && Number.isFinite(pa.x) && Number.isFinite(pb.x)) {
          x = pa.x + t * (pb.x - pa.x);
          x = Math.min(49.99, Math.max(0, x));
          y = yFromCircleX(r, x);
        } else {
          x = xOnCircleAtY(r, Y82, "left");
          y = yFromCircleX(r, x);
        }
        break;
      }
      default:
        x = xOnCircleAtY(r, y, "left");
        if (s.yRule === "auto") y = yFromCircleX(r, x);
    }

    if (s.yRule === "82固定") y = Y82;
    if (!Number.isFinite(x)) x = cx - r * 0.5;
    if (!Number.isFinite(y)) y = cy - r * 0.5;
    positions.set(seatId, { x, y });
  }

  const y2Exact = positions.get(2)?.y;
  if (y2Exact != null && Number.isFinite(y2Exact)) {
    for (const s of settings.filter((x) => x.yRule === "ID:2と同期")) {
      const p = positions.get(s.id);
      if (p) positions.set(s.id, { ...p, y: y2Exact });
    }
  }

  if (isAntiphonal) {
    const p7 = positions.get(7);
    const p14 = positions.get(14);
    const s14 = settingsById.get(14);
    if (p7 && p14 && s14 && Number.isFinite(p7.y)) {
      const r14 = getR(s14.r);
      const dy = p7.y - cy;
      const radicand = r14 * r14 - dy * dy;
      if (radicand >= 0) {
        const half = Math.sqrt(radicand);
        const xRight = cx + half;
        positions.set(14, { x: xRight, y: p7.y });
      }
    }
  }

  const benchSeats = new Set(
    settings
      .filter((s) => s.part === "Vc" || s.part === "Concertmaster")
      .map((s) => s.id)
  );

  for (const seatId of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]) {
    const pos = positions.get(seatId);
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) continue;
    const setting = settingsById.get(seatId);
    const partName = setting?.part ?? "Vn1";
    const defaultPlayerName = undefined;
    out.push({
      id: `seat-${++id}`,
      seatNumber: seatId,
      x: pos.x,
      y: pos.y,
      rotation: focusAngleDeg(pos.x, pos.y),
      partName,
      playerName: defaultPlayerName,
      chairType: benchSeats.has(seatId) ? "bench" : "standard",
    });
  }

  for (const seat of out) {
    if (seat.type !== "stand") seat.rotation = focusAngleDeg(seat.x, seat.y);
  }
  for (const seat of out) {
    if (seat.type === "stand") continue;
    const setting = settingsById.get(seat.seatNumber!);
    if (setting?.yRule === "82固定") seat.y = Y82;
  }
  if (y2Exact != null && Number.isFinite(y2Exact)) {
    for (const seat of out) {
      if (seat.type === "stand") continue;
      const setting = settingsById.get(seat.seatNumber!);
      if (setting?.yRule === "ID:2と同期") seat.y = y2Exact;
    }
  }

  return out;
}

const STANDARD_PULT_DISTANCE = (() => {
  const r1 = 25;
  const yEnd = 82;
  const dx = Math.sqrt(r1 * r1 - (yEnd - GUIDE_CENTER_Y) * (yEnd - GUIDE_CENTER_Y));
  const thetaLeft = Math.atan2(yEnd - GUIDE_CENTER_Y, -dx);
  const thetaRight = Math.atan2(yEnd - GUIDE_CENTER_Y, dx);
  return (r1 * (thetaRight - thetaLeft)) / 7;
})();

/** 6型アルシス・テンプレート（ストレート） */
export function build6type2TemplateSeats(stringRadii: StringRadiiConfig): SeatConfig[] {
  return buildTemplateSeats(straightSeatSettings, stringRadii);
}

/** 6型2管テンプレート（対向配置） */
export function build6type2TemplateSeatsAntiphonal(stringRadii: StringRadiiConfig): SeatConfig[] {
  return buildTemplateSeats(antiphonalSeatSettings, stringRadii);
}

/** 6型テンプレート用の譜面台（ペア/単独）をテンプレ座標で生成。紐づけ解除用に stand-pair-1-2 / stand-single-15 形式の id */
export function build6type2TemplateStands(
  stringRadii: StringRadiiConfig,
  layoutType: "straight" | "facing"
): SeatConfig[] {
  const chairs =
    layoutType === "facing"
      ? buildTemplateSeats(antiphonalSeatSettings, stringRadii)
      : buildTemplateSeats(straightSeatSettings, stringRadii);
  const positionsByNumber = new Map<number, { x: number; y: number }>();
  for (const c of chairs) {
    if (c.seatNumber != null) positionsByNumber.set(c.seatNumber, { x: c.x, y: c.y });
  }
  const cx = GUIDE_CENTER_X;
  const cy = GUIDE_CENTER_Y;
  const settings = layoutType === "facing" ? antiphonalSeatSettings : straightSeatSettings;
  const settingsById = new Map(settings.map((s) => [s.id, s]));
  const mutualPairs: [number, number][] = [];
  for (const s of settings) {
    const p = s.pair;
    if (p == null) continue;
    const other = settingsById.get(p);
    if (!other || other.pair !== s.id) continue;
    const a = Math.min(s.id, p);
    const b = Math.max(s.id, p);
    if (!mutualPairs.some(([x, y]) => x === a && y === b)) mutualPairs.push([a, b]);
  }
  const result: SeatConfig[] = [];
  for (const [a, b] of mutualPairs) {
    const sa = positionsByNumber.get(a);
    const sb = positionsByNumber.get(b);
    if (!sa || !sb) continue;
    const mx = (sa.x + sb.x) / 2;
    const my = (sa.y + sb.y) / 2;
    const vx = cx - mx;
    const vy = cy - my;
    const len = Math.hypot(vx, vy) || 1;
    const sx = mx + (vx / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
    const sy = my + (vy / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
    result.push({
      id: `stand-pair-${a}-${b}`,
      x: sx,
      y: sy,
      rotation: standAngleDeg(sx, sy),
      partName: "Stand",
      type: "stand",
      standFacesCenter: true,
    });
  }
  const pairedIds = new Set<number>();
  for (const [a, b] of mutualPairs) {
    pairedIds.add(a);
    pairedIds.add(b);
  }
  for (const s of settings) {
    if (pairedIds.has(s.id)) continue;
    const pos = positionsByNumber.get(s.id);
    if (!pos) continue;
    const vx = cx - pos.x;
    const vy = cy - pos.y;
    const len = Math.hypot(vx, vy) || 1;
    const sx = pos.x + (vx / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
    const sy = pos.y + (vy / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
    result.push({
      id: `stand-single-${s.id}`,
      x: sx,
      y: sy,
      rotation: standAngleDeg(sx, sy),
      partName: "Stand",
      type: "stand",
      standFacesCenter: true,
    });
  }
  return result;
}

/** 木管レイヤー用の譜面台をガイド位置で生成。2管2列では中心を向かない。id は stand-wind-1-1 形式 */
export function buildWindsLayerStands(guides: number[]): SeatConfig[] {
  const chairs = buildWindsLayerSeats(guides);
  const out: SeatConfig[] = [];
  for (const c of chairs) {
    const sid = typeof c.id === "string" ? c.id : String(c.id);
    if (!sid.startsWith("wind-")) continue;
    out.push({
      id: `stand-${sid}`,
      x: c.x,
      y: c.y + ORCHESTRA_GLOBAL_CONFIG.standOffset,
      rotation: 0,
      partName: "Stand",
      type: "stand",
      standFacesCenter: false,
    });
  }
  return out;
}

/** ティンパニセット：椅子・ドラム・譜面台を独立した席として返す。count は 1〜5。 */
export function buildTimpaniLayerSeats(count: number): SeatConfig[] {
  const cx = ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.x;
  const chairY = 0; // 指揮台の真正面（x=50 上）の奥側に固定
  const safeCount = Math.min(5, Math.max(1, Math.round(count)));

  const chair: SeatConfig = {
    id: "timpani-1",
    x: cx,
    y: chairY,
    rotation: 0,
    partName: "Timp",
    chairType: "bench",
  };

  const baseR = ORCHESTRA_GLOBAL_CONFIG.timpaniArcRadius;
  const radii = TIMPANI_DEFAULT_RADII.slice(0, safeCount);
  let drums: SeatConfig[] = [];

  if (safeCount === 1) {
    // 奥から 椅子 → ティンパニ → 譜面台 の順で x=50 上に並べる（ティンパニは中サイズ）
    const r = baseR;
    const drumY = chairY + r;
    drums = [
      {
        id: "timpani-drum-1",
        x: cx,
        y: drumY,
        type: "timpani-drum",
        // radii[2] を「中サイズ」として扱う
        timpaniRadius: radii[2] ?? radii[0] ?? 3.0,
      },
    ];
  } else if (safeCount === 2) {
    // 70° と 110° に、中サイズとそれより1つ大きいサイズを配置
    const r = baseR;
    const theta1 = (70 * Math.PI) / 180;
    const theta2 = (110 * Math.PI) / 180;
    // radii[2] = 中サイズ, radii[3] = 4番目に大きいサイズ
    const medium = radii[2] ?? radii[1] ?? radii[0];
    const fourth = radii[3] ?? radii[4] ?? medium;
    drums = [
      {
        id: "timpani-drum-1",
        x: cx + r * Math.cos(theta1),
        y: chairY + r * Math.sin(theta1),
        type: "timpani-drum",
        timpaniRadius: medium,
      },
      {
        id: "timpani-drum-2",
        x: cx + r * Math.cos(theta2),
        y: chairY + r * Math.sin(theta2),
        type: "timpani-drum",
        timpaniRadius: fourth,
      },
    ];
  } else if (safeCount === 3) {
    // 2つの時の配置 + 小さいサイズを 20° に追加
    const r = baseR;
    const thetaSmall = (20 * Math.PI) / 180;
    const theta1 = (70 * Math.PI) / 180;
    const theta2 = (110 * Math.PI) / 180;
    const small = radii[3] ?? radii[4] ?? radii[radii.length - 1];
    const large = radii[1] ?? radii[0];
    const medium = radii[2] ?? radii[1] ?? large;
    drums = [
      {
        id: "timpani-drum-1",
        x: cx + r * Math.cos(thetaSmall),
        y: chairY + r * Math.sin(thetaSmall),
        type: "timpani-drum",
        timpaniRadius: small,
      },
      {
        id: "timpani-drum-2",
        x: cx + r * Math.cos(theta1),
        y: chairY + r * Math.sin(theta1),
        type: "timpani-drum",
        timpaniRadius: medium,
      },
      {
        id: "timpani-drum-3",
        x: cx + r * Math.cos(theta2),
        y: chairY + r * Math.sin(theta2),
        type: "timpani-drum",
        timpaniRadius: large,
      },
    ];
  } else if (safeCount === 4) {
    // 4つ: 半径はそのまま、角度を手動で詰めて配置（小さい方の隙間が空きすぎないよう調整）
    const r = baseR;
    const anglesDeg = [35, 70, 110, 145]; // 0〜180° 内で均等すぎず、重なりにくい配置
    drums = anglesDeg.map((deg, i) => {
      const theta = (deg * Math.PI) / 180;
      return {
        id: `timpani-drum-${i + 1}`,
        x: cx + r * Math.cos(theta),
        y: chairY + r * Math.sin(theta),
        type: "timpani-drum" as const,
        timpaniRadius: radii[i],
      };
    });
  } else {
    // 5つ: 半径はそのまま、5点をやや中央寄りに詰めて配置
    const r = baseR;
    const anglesDeg = [30, 60, 90, 120, 150];
    drums = anglesDeg.map((deg, i) => {
      const theta = (deg * Math.PI) / 180;
      return {
        id: `timpani-drum-${i + 1}`,
        x: cx + r * Math.cos(theta),
        y: chairY + r * Math.sin(theta),
        type: "timpani-drum" as const,
        timpaniRadius: radii[i],
      };
    });
  }

  const stand: SeatConfig = {
    id: "timpani-stand-1",
    x: cx,
    y: chairY + ORCHESTRA_GLOBAL_CONFIG.timpaniStandOffsetWhenSingle,
    rotation: 0,
    partName: "Stand",
    type: "stand",
  };

  return [chair, ...drums, stand];
}

/** 木管 2管2列レイヤー（現在の弦レイアウトに後付けで concat する）。 */
export function buildWindsLayerSeats(guides: number[]): SeatConfig[] {
  const cx = ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.x;
  const out: SeatConfig[] = [];
  const y1 = guides[0];
  const y2 = guides[1] ?? guides[0];
  const xs = [29, 43, 57, 71];

  const row1Parts = ["Fl 1", "Fl 2", "Ob 1", "Ob 2"];
  xs.forEach((x, idx) => {
    out.push({
      id: `wind-1-${idx + 1}`,
      x,
      y: y1,
      rotation: 0,
      partName: row1Parts[idx],
      chairType: "standard",
    });
  });

  const row2Parts = ["Cl 1", "Cl 2", "Fg 1", "Fg 2"];
  xs.forEach((x, idx) => {
    out.push({
      id: `wind-2-${idx + 1}`,
      x,
      y: y2,
      rotation: 0,
      partName: row2Parts[idx],
      chairType: "standard",
    });
  });

  return out;
}
export {};

