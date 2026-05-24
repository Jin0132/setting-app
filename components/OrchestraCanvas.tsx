"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { RotateCcw, AlertTriangle } from "lucide-react";
import {
  VIEWBOX,
  VIEWBOX_MIN_X,
  VIEWBOX_MAX_X,
  VIEWBOX_MIN_Y,
  VIEWBOX_MAX_Y,
  CONDUCTOR_SNAP_X,
  STAGE_CENTER_X,
  BOUNDARY_Y,
} from "@/lib/canvas-constants";
import type { OrchestraConfig, SeatConfig } from "@/lib/orchestra-config";
import type { StringRadiiConfig } from "@/lib/orchestra-config";
import { getWindLinesY, getStringRadiiList, DEFAULT_STAGE_CONFIG, isSeatOutOfBounds } from "@/lib/orchestra-config";
import SidePanel from "@/components/SidePanel";
import PanelTabHeader, { type PanelTab } from "@/components/PanelTabHeader";
import RightPanelSeatsTab from "@/components/RightPanelSeatsTab";
import RightPanelInspectorTab from "@/components/RightPanelInspectorTab";
import RightPanelSettingsTab from "@/components/RightPanelSettingsTab";
import RightPanelPlanTab from "@/components/RightPanelPlanTab";
import {
  ORCHESTRA_GLOBAL_CONFIG,
  focusAngleDeg,
  standAngleDeg as standAngleDegFromTemplates,
  getDebugRule,
  SeatSetting,
  straightSeatSettings,
  antiphonalSeatSettings,
  build6type2TemplateSeats,
  build6type2TemplateSeatsAntiphonal,
  build6type2TemplateStands,
  buildWindsLayerSeats,
  buildWindsLayerStands,
  TIMPANI_DEFAULT_RADII,
  buildTimpaniLayerSeats,
} from "@/components/Templates";

const GUIDE_CENTER_X = 50;
const GUIDE_CENTER_Y = 83;
const BOUNDARY_Y_GUIDE = 38;

/** 弦楽器パート（焦点を向く対象） */
const STRING_PART_NAMES = ["Vn1", "Vn2", "Va", "Vc"];

/** 譜面台用: 座標 (x, y) から指揮台 (50, 83) を向くための角度（0〜360） */
function standAngleDeg(x: number, y: number): number {
  const rad = Math.atan2(ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.y - y, ORCHESTRA_GLOBAL_CONFIG.conductorOrigin.x - x);
  const deg = (rad * 180) / Math.PI - 90;
  return ((deg % 360) + 360) % 360;
}

/** 1列目 1番と2番の円周上の弧の長さ（r=25）。Standard Pult Distance = 全プルト間隔の基準。 */
const STANDARD_PULT_DISTANCE = (() => {
  const r1 = 25;
  const yEnd = 82;
  const dx = Math.sqrt(r1 * r1 - (yEnd - GUIDE_CENTER_Y) * (yEnd - GUIDE_CENTER_Y));
  const thetaLeft = Math.atan2(yEnd - GUIDE_CENTER_Y, -dx);
  const thetaRight = Math.atan2(yEnd - GUIDE_CENTER_Y, dx);
  return r1 * (thetaRight - thetaLeft) / 7;
})();
/** 後方互換・プルトセット用 */
const UNIT_DISTANCE = STANDARD_PULT_DISTANCE;

/** 1点を y=38 以上に収める。円の上半分（舞台奥）の弧上ならそのまま、はみ出す場合は y=38 の弦上に投影 */
function clampToBoundary(cx: number, cy: number, r: number, x: number, y: number): { x: number; y: number } {
  if (y >= BOUNDARY_Y_GUIDE) return { x, y };
  const halfChord = Math.sqrt(Math.max(0, r * r - (BOUNDARY_Y_GUIDE - cy) * (BOUNDARY_Y_GUIDE - cy)));
  const xMin = cx - halfChord;
  const xMax = cx + halfChord;
  return { x: Math.max(xMin, Math.min(xMax, x)), y: BOUNDARY_Y_GUIDE };
}

/** ガイドへの吸着が有効になる距離（この範囲内のときだけスナップ。微弱＝約1） */
const SNAP_THRESHOLD = 1;

/** 椅子ドラッグ確定時: スナップONかつガイドから SNAP_THRESHOLD 以内のときだけ弦ガイド(半円) or 管ガイド(水平線) に吸着する */
function snapSeatPositionToGuides(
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

/** 指揮台方向へのオフセット係数（譜面台をペア中点から内側にずらす） */
const STAND_INWARD_OFFSET = 0.28;
/** 単独脚用（譜面台を椅子に近づける） */
const STAND_INWARD_OFFSET_SINGLE = 0.12;

/** 水平線 y と半円（中心 cx,cy 半径 r）の交点の弦の半幅。y は cy-r < y < cy+r であること。 */
function chordHalfWidthAtY(cx: number, cy: number, r: number, y: number): number {
  const d = (y - cy) ** 2;
  const halfSq = r * r - d;
  return halfSq > 0 ? Math.sqrt(halfSq) : 0;
}


/** 可動範囲: ステージ（＋マージン）の矩形が常に収まるように viewBox をクランプ */
function clampView(
  viewX: number,
  viewY: number,
  viewW: number,
  viewH: number,
  bounds?: { minX: number; maxX: number; minY: number; maxY: number }
): { viewX: number; viewY: number; viewW: number; viewH: number } {
  const w = VIEWBOX.width;
  const h = VIEWBOX.height;
  const minW = 26;
  // ステージの横幅・奥行きの両方が必ず収まるようにするための「最大ズームアウト幅」
  let maxW: number;
  if (bounds) {
    const boundsWidth = bounds.maxX - bounds.minX;
    const boundsHeight = bounds.maxY - bounds.minY;
    // 横幅を収めるのに必要な viewW と、縦高さを収めるのに必要な viewW の大きい方を採用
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
  // 幅・奥行きの両方が画面内に完全に収まっているときのみ横スクロールをロック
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

export interface OrchestraCanvasProps {
  config: OrchestraConfig;
  onConfigChange: (config: OrchestraConfig) => void;
  onExportJson?: (config: OrchestraConfig) => void;
  exportPngTrigger?: number;
  exportSvgTrigger?: number;
  exportPdfTrigger?: number;
}

export default function OrchestraCanvas({
  config,
  onConfigChange,
  onExportJson,
  exportPngTrigger,
  exportSvgTrigger,
  exportPdfTrigger,
}: OrchestraCanvasProps) {
  const { conductor: configConductorRaw, stringRadii, windLines, clipBoundaryY, seats } = config;
  const configConductor = configConductorRaw ?? null;
  /** ステージ有効範囲（可変バウンディングボックス）。ハードコードせず変数で管理 */
  const stageConfig = config.stageConfig ?? DEFAULT_STAGE_CONFIG;
  const stageBoundsEnabled = config.meta?.stageBoundsEnabled !== false;
  const stageCenterX = 50;
  const stageXMin = stageCenterX - stageConfig.width / 2;
  const stageXMax = stageCenterX + stageConfig.width / 2;
  const stageYMin = stageConfig.yOffset - stageConfig.depth;
  const stageYMax = stageConfig.yOffset;
  const hallPlan = config.meta?.hallPlan;
  const hallPlanEditMode = config.meta?.hallPlanEditEnabled === true;
  const hallPlanScale = Math.max(0.1, hallPlan?.scale ?? 1);
  const hallPlanOpacity = Math.max(0, Math.min(1, hallPlan?.opacity ?? 0.55));
  const hallPlanOffsetX = hallPlan?.offsetX ?? 0;
  const hallPlanOffsetY = hallPlan?.offsetY ?? 0;
  const hallPlanW = stageConfig.width * hallPlanScale;
  const hallPlanH = stageConfig.depth * hallPlanScale;
  const hallPlanX = stageXMin + hallPlanOffsetX;
  const hallPlanY = stageYMin + hallPlanOffsetY;
  const getExportBounds = useCallback(() => {
    const stageMarginX = stageConfig.width * 0.08;
    const stageMarginY = stageConfig.depth * 0.08;
    let minX = stageXMin;
    let minY = stageYMin;
    let maxX = stageXMin + stageConfig.width;
    let maxY = stageYMin + stageConfig.depth;
    if (hallPlan?.dataUrl) {
      minX = Math.min(minX, hallPlanX);
      minY = Math.min(minY, hallPlanY);
      maxX = Math.max(maxX, hallPlanX + hallPlanW);
      maxY = Math.max(maxY, hallPlanY + hallPlanH);
    }
    return {
      exportMinX: minX - stageMarginX,
      exportMinY: minY - stageMarginY,
      exportW: maxX - minX + stageMarginX * 2,
      exportH: maxY - minY + stageMarginY * 2,
    };
  }, [stageConfig.width, stageConfig.depth, stageXMin, stageYMin, hallPlan, hallPlanX, hallPlanY, hallPlanW, hallPlanH]);
  const [conductor, setConductor] = useState<{ x: number; y: number } | null>(configConductor);
  const [isConductorDragging, setIsConductorDragging] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const stageMarginX = 10;
  // Y方向のマージンは非対称にして、指揮者の後ろ側（yが大きい方向）は広げすぎない
  const stageMarginYFront = 20; // 客席側（yが小さい方向）に広げる余白
  const stageMarginYBack = 4;   // 指揮者の後ろ側（yが大きい方向）の余白は控えめに
  const viewBounds = stageBoundsEnabled
    ? {
        minX: stageXMin - stageMarginX,
        maxX: stageXMax + stageMarginX,
        minY: stageYMin - stageMarginYFront,
        maxY: stageYMax + stageMarginYBack,
      }
    : undefined;
  const [viewState, setViewState] = useState(() =>
    clampView(0, VIEWBOX_MIN_Y, VIEWBOX.width, VIEWBOX.height, viewBounds)
  );
  const viewStateRef = useRef(viewState);
  const panStartRef = useRef<{ startSvgX: number; startSvgY: number; viewX: number; viewY: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [selectedIsAutoStand, setSelectedIsAutoStand] = useState(false);
  const [isSeatDragging, setIsSeatDragging] = useState(false);
  const seatDragRef = useRef<{
    seatId: string;
    selectedIds: string[];
    startSvgX: number;
    startSvgY: number;
    lastSvgX: number;
    lastSvgY: number;
    originPositions: Map<string, { x: number; y: number }>;
  } | null>(null);
  const playerNameInputRef = useRef<HTMLInputElement>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [selectionRect, setSelectionRect] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
  const [clipboardSeats, setClipboardSeats] = useState<SeatConfig[] | null>(null);
  const pinchRef = useRef<{
    initialDistance: number;
    initialView: { viewX: number; viewY: number; viewW: number; viewH: number };
  } | null>(null);
  const [dragOverlay, setDragOverlay] = useState<Map<string, { x: number; y: number }> | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTab>("seats");
  const conductorDragRef = useRef<{
    startSvgX: number;
    startSvgY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const hallPlanDragRef = useRef<{
    startSvgX: number;
    startSvgY: number;
    originOffsetX: number;
    originOffsetY: number;
  } | null>(null);

  /** 楽器追加ボタンのグループ（見出し・色分け用） */
  const PART_GROUPS: { title: string; labels: readonly string[]; buttonClass: string }[] = [
    { title: "Strings", labels: ["Concertmaster", "Vn1", "Vn2", "Va", "Vc", "Cb"], buttonClass: "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50" },
    { title: "Woodwinds", labels: ["Fl", "Ob", "Cl", "Fg"], buttonClass: "bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/50" },
    { title: "Brass", labels: ["Hr", "Tp", "Tb", "Tba"], buttonClass: "bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800 text-orange-900 dark:text-orange-200 hover:bg-orange-100 dark:hover:bg-orange-900/50" },
    { title: "Percussion / Etc.", labels: ["Timp", "Perc", "Hp", "Pf"], buttonClass: "bg-zinc-100 dark:bg-zinc-800/80 border-zinc-300 dark:border-zinc-600 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700" },
    { title: "譜面台", labels: ["譜面台"], buttonClass: "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50" },
  ];

  useEffect(() => {
    setConductor(config.conductor);
  }, [config.conductor]);

  useEffect(() => {
    if (selectedSeatId && activeTab === "inspector") {
      const t = setTimeout(() => playerNameInputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [selectedSeatId, activeTab]);

  const arcRadii = getStringRadiiList(stringRadii);
  const windLinesY = getWindLinesY(windLines);
  /** 弦楽器ガイド: 中心は指揮台があればその位置、なければ (50, 88)。y=38 でカット */
  const guideCenterX = STAGE_CENTER_X;
  const guideCenterY = 83;
  const stringGuideClipY = BOUNDARY_Y;
  const cx = configConductor?.x ?? STAGE_CENTER_X;
  const cy = configConductor?.y ?? 88;

  const updateConfig = useCallback(
    (patch: Partial<OrchestraConfig>) => {
      const patchMeta = (patch as Partial<OrchestraConfig> & { meta?: OrchestraConfig["meta"] }).meta;
      const nextMeta = {
        ...config.meta,
        ...(patchMeta ?? {}),
        updatedAt: new Date().toISOString(),
      };
      onConfigChange({
        ...config,
        ...patch,
        meta: nextMeta,
      });
    },
    [config, onConfigChange]
  );

  const seat2Y = config.seats.find((s) => s.seatNumber === 2)?.y ?? null;
  useEffect(() => {
    const layoutSettings: SeatSetting[] =
      config.stringLayoutType === "facing" ? antiphonalSeatSettings : straightSeatSettings;
    const seat2Ref = config.seats.find((s) => s.seatNumber === 2);
    if (!seat2Ref || seat2Ref.type === "stand") return;
    const cx = GUIDE_CENTER_X;
    const cy = GUIDE_CENTER_Y;
    const y2 = seat2Ref.y;
    if (!Number.isFinite(y2)) return;

    const xFromCircleYLeft = (r: number, yVal: number): number | null => {
      const radicand = r * r - (yVal - cy) * (yVal - cy);
      if (radicand < 0) return null;
      return cx - Math.sqrt(radicand);
    };
    const Y82 = 82;

    const patches: { seatNumber: number; x: number; y: number }[] = [];
    // シート2用の水平同期ロジック:
    // yRule=ID:2と同期 かつ xRuleType=左端（10番/17番）だけ、Y2との交点から x を逆算する。
    // 対向配置など、左端以外の ID:2と同期（14番等）は build 側で x を決め、ここでは y だけ後段で同期させる。
    for (const setting of layoutSettings.filter((s: SeatSetting) => s.yRule === "ID:2と同期" && s.xRuleType === "左端")) {
      const seat = config.seats.find((s) => s.seatNumber === setting.id);
      if (!seat || seat.type === "stand") continue;
      let ySync = y2;
      let xLeft = xFromCircleYLeft(setting.r, ySync);
      if (xLeft == null) {
        ySync = Y82;
        xLeft = xFromCircleYLeft(setting.r, ySync);
      }
      if (xLeft != null && Number.isFinite(xLeft))
        patches.push({ seatNumber: setting.id, x: xLeft, y: ySync });
    }

    if (patches.length === 0) return;
    const nextSeats = config.seats.map((s) => {
      const patch = patches.find((p) => p.seatNumber === s.seatNumber);
      if (!patch) return s;
      return {
        ...s,
        x: patch.x,
        y: patch.y,
        rotation: focusAngleDeg(patch.x, patch.y),
      };
    });
    const changed = patches.some((p) => {
      const orig = config.seats.find((s) => s.seatNumber === p.seatNumber);
      return orig && (Math.abs(orig.x - p.x) > 1e-6 || Math.abs(orig.y - p.y) > 1e-6);
    });
    if (changed) updateConfig({ seats: nextSeats });
  }, [config.seats, seat2Y, updateConfig]);

  const handleConductorPointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      if (e.pointerType === "touch" || !conductor) return;
    e.stopPropagation();
    setSelectedSeatId("conductor");
    setSelectedIsAutoStand(false);
    setActiveTab("inspector");
    if (!isPanelOpen) setIsPanelOpen(true);
      const svg = e.currentTarget.ownerSVGElement;
      if (svg) {
        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const svgPt = pt.matrixTransform(svg.getScreenCTM()?.inverse());
        conductorDragRef.current = {
          startSvgX: svgPt.x,
          startSvgY: svgPt.y,
          originX: conductor.x,
          originY: conductor.y,
        };
      }
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsConductorDragging(true);
    },
    [isPanelOpen, conductor]
  );
  const handleConductorPointerUp = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      if (conductorDragRef.current && conductor) {
        const snapEnabled = config.meta?.snapToGuidesEnabled !== false;
        const final = snapEnabled
          ? { x: CONDUCTOR_SNAP_X, y: conductor.y }
          : { x: conductor.x, y: conductor.y };
        setConductor(final);
        onConfigChange({
          ...config,
          conductor: final,
          meta: { ...config.meta, updatedAt: new Date().toISOString() },
        });
        conductorDragRef.current = null;
      }
    e.currentTarget.releasePointerCapture(e.pointerId);
    setIsConductorDragging(false);
    },
    [config, conductor, onConfigChange]
  );
  const handleConductorPointerMove = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      if (!conductorDragRef.current) return;
      const svg = e.currentTarget.ownerSVGElement;
      if (!svg) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgPt = pt.matrixTransform(svg.getScreenCTM()?.inverse());
      const dx = svgPt.x - conductorDragRef.current.startSvgX;
      const dy = svgPt.y - conductorDragRef.current.startSvgY;
      const newX = conductorDragRef.current.originX + dx;
      const newY = conductorDragRef.current.originY + dy;
      setConductor({ x: newX, y: newY });
    },
    []
  );

  const handleConductorTouchStart = useCallback(
    (e: React.TouchEvent<SVGGElement>) => {
      e.stopPropagation();
      if (e.touches.length < 1 || !conductor) return;
      setSelectedSeatId("conductor");
      setSelectedIsAutoStand(false);
      setActiveTab("inspector");
      if (!isPanelOpen) setIsPanelOpen(true);
      const svg = e.currentTarget.ownerSVGElement;
      if (svg) {
        const pt = svg.createSVGPoint();
        pt.x = e.touches[0].clientX;
        pt.y = e.touches[0].clientY;
        const svgPt = pt.matrixTransform(svg.getScreenCTM()?.inverse());
        conductorDragRef.current = {
          startSvgX: svgPt.x,
          startSvgY: svgPt.y,
          originX: conductor.x,
          originY: conductor.y,
        };
      }
      setIsConductorDragging(true);
    },
    [isPanelOpen, conductor]
  );
  const handleConductorTouchMove = useCallback((e: React.TouchEvent<SVGGElement>) => {
    if (!conductorDragRef.current || e.touches.length < 1) return;
    e.preventDefault();
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.touches[0].clientX;
    pt.y = e.touches[0].clientY;
    const svgPt = pt.matrixTransform(svg.getScreenCTM()?.inverse());
    const dx = svgPt.x - conductorDragRef.current.startSvgX;
    const dy = svgPt.y - conductorDragRef.current.startSvgY;
    const newX = conductorDragRef.current.originX + dx;
    const newY = conductorDragRef.current.originY + dy;
    setConductor({ x: newX, y: newY });
  }, []);
  const handleConductorTouchEnd = useCallback(
    (e: React.TouchEvent<SVGGElement>) => {
      if (conductorDragRef.current && conductor) {
        const snapEnabled = config.meta?.snapToGuidesEnabled !== false;
        const final = snapEnabled
          ? { x: CONDUCTOR_SNAP_X, y: conductor.y }
          : { x: conductor.x, y: conductor.y };
        setConductor(final);
      onConfigChange({
        ...config,
          conductor: final,
        meta: { ...config.meta, updatedAt: new Date().toISOString() },
      });
        conductorDragRef.current = null;
      }
      setIsConductorDragging(false);
    },
    [config, conductor, onConfigChange]
  );

  const handlePanPointerDown = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      if (hallPlanEditMode) return;
      if (isConductorDragging || isSeatDragging) return;
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgPt = pt.matrixTransform(ctm);
      if (e.shiftKey) {
        // 範囲選択モード（Shift+ドラッグ）
      setSelectedSeatId(null);
        setSelectedSeatIds([]);
        selectionStartRef.current = { x: svgPt.x, y: svgPt.y };
        setSelectionRect({ x1: svgPt.x, y1: svgPt.y, x2: svgPt.x, y2: svgPt.y });
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      setSelectedSeatId(null);
      setSelectedSeatIds([]);
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanning(true);
      panStartRef.current = {
        startSvgX: svgPt.x,
        startSvgY: svgPt.y,
        viewX: viewState.viewX,
        viewY: viewState.viewY,
      };
    },
    [hallPlanEditMode, isConductorDragging, isSeatDragging, viewState.viewX, viewState.viewY]
  );
  const handlePanPointerUp = useCallback((e: React.PointerEvent<SVGRectElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    // 範囲選択の終了処理
    if (selectionStartRef.current && selectionRect) {
      const { x1, y1, x2, y2 } = selectionRect;
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      const ids = [
        ...config.seats
          .filter((s) => {
            if (typeof s.id === "string" && s.id.startsWith("auto-stand-")) return false;
            return s.x >= minX && s.x <= maxX && s.y >= minY && s.y <= maxY;
          })
          .map((s) => s.id),
      ];
      selectionStartRef.current = null;
      setSelectionRect(null);
      setSelectedSeatIds(ids);
      setSelectedSeatId(ids[0] ?? null);
    setIsPanning(false);
    panStartRef.current = null;
      return;
    }
    setIsPanning(false);
    panStartRef.current = null;
  }, [config.seats, selectionRect]);
  const handlePanPointerMove = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgPt = pt.matrixTransform(ctm);

      // 椅子ドラッグ中であれば、背景ではなくドラッグ処理を優先
      if (seatDragRef.current) {
        const dx = svgPt.x - seatDragRef.current.startSvgX;
        const dy = svgPt.y - seatDragRef.current.startSvgY;
        if (Math.abs(dx) >= 1e-6 || Math.abs(dy) >= 1e-6) {
          const selectedSet = new Set(seatDragRef.current.selectedIds);
          const nextOverlay = new Map<string, { x: number; y: number }>();
          for (const id of selectedSet) {
            const base = seatDragRef.current.originPositions.get(id);
            if (!base) continue;
            nextOverlay.set(id, { x: base.x + dx, y: base.y + dy });
          }
          seatDragRef.current.lastSvgX = svgPt.x;
          seatDragRef.current.lastSvgY = svgPt.y;
          setDragOverlay(nextOverlay);
        }
        return;
      }

      // 範囲選択中なら選択矩形を更新
      if (selectionStartRef.current && selectionRect) {
        setSelectionRect({
          x1: selectionStartRef.current.x,
          y1: selectionStartRef.current.y,
          x2: svgPt.x,
          y2: svgPt.y,
        });
        return;
      }

      if (!isPanning || !panStartRef.current) return;
      const dx = svgPt.x - panStartRef.current.startSvgX;
      const dy = svgPt.y - panStartRef.current.startSvgY;
      const next = clampView(
        panStartRef.current.viewX - dx,
        panStartRef.current.viewY - dy,
        viewState.viewW,
        viewState.viewH,
        viewBounds
      );
      setViewState(next);
    },
    [isPanning, selectionRect, viewState.viewW, viewState.viewH, viewBounds]
  );

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (hallPlanEditMode) return;
      e.preventDefault();
      setViewState((prev) => {
        viewStateRef.current = prev;
        const factor = e.deltaY > 0 ? 1.1 : 1 / 1.1;
        const newW = prev.viewW * factor;
        const newH = newW * (VIEWBOX.height / VIEWBOX.width);
        const centerX = prev.viewX + prev.viewW / 2;
        const centerY = prev.viewY + prev.viewH / 2;
        const clampedNewW = Math.max(26, newW);
        const clampedNewH = clampedNewW * (VIEWBOX.height / VIEWBOX.width);
        const newX = centerX - clampedNewW / 2;
        const newY = centerY - clampedNewH / 2;
        return clampView(newX, newY, clampedNewW, clampedNewH, viewBounds);
      });
    },
    [hallPlanEditMode, viewBounds]
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.addEventListener("wheel", handleWheel, { passive: false });
    return () => svg.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  // viewState の最新値を ref に保持（ピンチズーム開始時に参照）
  useEffect(() => {
    viewStateRef.current = viewState;
  }, [viewState]);

  // ピンチズーム（2本指）のサポート（iPad / モバイル）: TouchEvent ベース
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (hallPlanEditMode || e.touches.length !== 2) return;
      e.preventDefault();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY) || 1;
      pinchRef.current = {
        initialDistance: dist,
        initialView: { ...viewStateRef.current },
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (hallPlanEditMode || !pinchRef.current || e.touches.length !== 2) return;
      e.preventDefault();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY) || 1;
      const factor = pinchRef.current.initialDistance / dist;
      const base = pinchRef.current.initialView;
      const newW = base.viewW * factor;
      const clampedNewW = Math.max(26, newW);
      const clampedNewH = (clampedNewW * VIEWBOX.height) / VIEWBOX.width;
      const centerX = base.viewX + base.viewW / 2;
      const centerY = base.viewY + base.viewH / 2;
      const newX = centerX - clampedNewW / 2;
      const newY = centerY - clampedNewH / 2;
      setViewState((prev) => {
        return clampView(newX, newY, clampedNewW, clampedNewH, viewBounds);
      });
    };

    const handleTouchEnd = () => {
      if (!pinchRef.current) return;
      pinchRef.current = null;
    };

    svg.addEventListener("touchstart", handleTouchStart, { passive: false });
    svg.addEventListener("touchmove", handleTouchMove, { passive: false });
    svg.addEventListener("touchend", handleTouchEnd);
    svg.addEventListener("touchcancel", handleTouchEnd);

    return () => {
      svg.removeEventListener("touchstart", handleTouchStart);
      svg.removeEventListener("touchmove", handleTouchMove);
      svg.removeEventListener("touchend", handleTouchEnd);
      svg.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [hallPlanEditMode, viewBounds]);

  const zoomByFactor = useCallback(
    (factor: number) => {
      if (hallPlanEditMode) return;
      setViewState((prev) => {
        const newW = prev.viewW * factor;
        const clampedNewW = Math.max(26, newW);
        const clampedNewH = (clampedNewW * VIEWBOX.height) / VIEWBOX.width;
        const centerX = prev.viewX + prev.viewW / 2;
        const centerY = prev.viewY + prev.viewH / 2;
        const newX = centerX - clampedNewW / 2;
        const newY = centerY - clampedNewH / 2;
        return clampView(newX, newY, clampedNewW, clampedNewH, viewBounds);
      });
    },
    [hallPlanEditMode, viewBounds]
  );

  const handleHallPlanPointerDown = useCallback(
    (e: React.PointerEvent<SVGImageElement>) => {
      if (!hallPlanEditMode) return;
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgPt = pt.matrixTransform(ctm);
      e.currentTarget.setPointerCapture(e.pointerId);
      hallPlanDragRef.current = {
        startSvgX: svgPt.x,
        startSvgY: svgPt.y,
        originOffsetX: hallPlanOffsetX,
        originOffsetY: hallPlanOffsetY,
      };
    },
    [hallPlanEditMode, hallPlanOffsetX, hallPlanOffsetY]
  );

  const handleHallPlanPointerMove = useCallback(
    (e: React.PointerEvent<SVGImageElement>) => {
      if (!hallPlanEditMode || !hallPlanDragRef.current || !hallPlan) return;
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgPt = pt.matrixTransform(ctm);
      const dx = svgPt.x - hallPlanDragRef.current.startSvgX;
      const dy = svgPt.y - hallPlanDragRef.current.startSvgY;
      updateConfig({
        meta: {
          ...config.meta,
          hallPlan: {
            ...hallPlan,
            offsetX: hallPlanDragRef.current.originOffsetX + dx,
            offsetY: hallPlanDragRef.current.originOffsetY + dy,
          },
        },
      });
    },
    [hallPlanEditMode, hallPlan, updateConfig, config.meta]
  );

  const handleHallPlanPointerUp = useCallback((e: React.PointerEvent<SVGImageElement>) => {
    if (hallPlanDragRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      hallPlanDragRef.current = null;
    }
  }, []);

  const seatRotationDeg = (seat: SeatConfig): number => {
    return Math.max(0, Math.min(360, seat.rotation ?? (seat as { angleOffsetDeg?: number }).angleOffsetDeg ?? 0));
  };

  /** シート2/3 に基づき、弦楽器 18脚ぶんの譜面台を自動生成（ペア / 単独）。standsUnlinked 時は紐づけ解除済みのため生成しない。 */
  const autoStands = useMemo<SeatConfig[]>(() => {
    if (config.meta?.standsUnlinked) return [];

    const cxLocal = GUIDE_CENTER_X;
    const cyLocal = GUIDE_CENTER_Y;

    const seatsByNumber = new Map<number, SeatConfig>();
    for (const s of config.seats) {
      if (s.type === "stand") continue;
      if (s.seatNumber == null) continue;
      seatsByNumber.set(s.seatNumber, s);
    }

    const activeSettings: SeatSetting[] =
      config.stringLayoutType === "facing" ? antiphonalSeatSettings : straightSeatSettings;
    const settingsById = new Map<number, SeatSetting>(activeSettings.map((s) => [s.id, s]));
    const mutualPairs: [number, number][] = [];
    for (const s of activeSettings) {
      const p = s.pair;
      if (p == null) continue;
      const other = settingsById.get(p);
      if (!other || other.pair !== s.id) continue;
      const a = Math.min(s.id, p);
      const b = Math.max(s.id, p);
      if (!mutualPairs.some(([x, y]) => x === a && y === b)) mutualPairs.push([a, b]);
    }

    const result: SeatConfig[] = [];
    let autoId = 0;

    // ペア譜面台（1台 / 2脚）
    for (const [a, b] of mutualPairs) {
      const sa = seatsByNumber.get(a);
      const sb = seatsByNumber.get(b);
      if (!sa || !sb) continue;
      const mx = (sa.x + sb.x) / 2;
      const my = (sa.y + sb.y) / 2;
      const vx = cxLocal - mx;
      const vy = cyLocal - my;
      const len = Math.hypot(vx, vy) || 1;
      const sx = mx + (vx / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
      const sy = my + (vy / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
      const rotation = standAngleDeg(sx, sy);
      result.push({
        id: `auto-stand-pair-${++autoId}-${a}-${b}`,
        x: sx,
        y: sy,
        rotation,
        partName: "Stand",
        type: "stand",
      } as SeatConfig);
    }

    // 単独譜面台（1台 / 1脚）
    const pairedIds = new Set<number>();
    for (const [a, b] of mutualPairs) {
      pairedIds.add(a);
      pairedIds.add(b);
    }
    for (const s of activeSettings) {
      if (pairedIds.has(s.id)) continue;
      const seat = seatsByNumber.get(s.id);
      if (!seat) continue;
      const vx = cxLocal - seat.x;
      const vy = cyLocal - seat.y;
      const len = Math.hypot(vx, vy) || 1;
      const sx = seat.x + (vx / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
      const sy = seat.y + (vy / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
      const rotation = standAngleDeg(sx, sy);
      result.push({
        id: `auto-stand-single-${++autoId}-${s.id}`,
        x: sx,
        y: sy,
        rotation,
        partName: "Stand",
        type: "stand",
      } as SeatConfig);
    }

    // 木管（wind-*) 用の譜面台（1脚につき1台、弦楽器方向＝前方にまっすぐ）
    for (const seat of config.seats) {
      if (seat.type === "stand") continue;
      if (typeof seat.id !== "string" || !seat.id.startsWith("wind-")) continue;
      // X 座標は椅子と同じ、Y だけ弦楽器側（前方）に STAND_OFFSET 分だけ近づける
      const sx = seat.x;
      const sy = seat.y + ORCHESTRA_GLOBAL_CONFIG.standOffset;
      const rotation = 0;
      result.push({
        id: `auto-stand-wind-${++autoId}-${seat.id}`,
        x: sx,
        y: sy,
        rotation,
        partName: "Stand",
        type: "stand",
      } as SeatConfig);
    }

    const hidden = new Set(config.meta?.hiddenAutoStandIds ?? []);
    return result.filter((s) => !(typeof s.id === "string" && hidden.has(s.id)));
  }, [config.seats, config.stringLayoutType, config.meta?.hiddenAutoStandIds, config.meta?.standsUnlinked]);

  const updateSeat = useCallback(
    (seatId: string, patch: Partial<SeatConfig>) => {
      const nextSeats = config.seats.map((s) => (s.id === seatId ? { ...s, ...patch } : s));
      updateConfig({ seats: nextSeats });
    },
    [config.seats, updateConfig]
  );

  /** テンプレート座標（ストレート / 対向 / 木管）に座標を戻す。紐づけ解除済みの譜面台（stand-pair-* / stand-single-* / stand-wind-*）も対応 */
  const resetSeatToTemplate = useCallback(
    (seatId: string) => {
      const seat = config.seats.find((s) => s.id === seatId);
      if (!seat) return;
      const id = typeof seat.id === "string" ? seat.id : "";
      const cxLocal = GUIDE_CENTER_X;
      const cyLocal = GUIDE_CENTER_Y;

      let templateSeat: SeatConfig | null = null;

      if (seat.type === "stand") {
        if (id.startsWith("timpani-stand-")) {
          const count = config.seats.filter((s) => typeof s.id === "string" && s.id.startsWith("timpani-drum-")).length;
          const timpaniSeats = buildTimpaniLayerSeats(Math.max(1, count));
          templateSeat = timpaniSeats.find((s) => s.type === "stand") ?? null;
        } else if (id.startsWith("stand-pair-")) {
          const parts = id.replace("stand-pair-", "").split("-").map(Number);
          if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
            const [a, b] = parts;
            const templateChairs =
              config.stringLayoutType === "facing"
                ? build6type2TemplateSeatsAntiphonal(stringRadii)
                : build6type2TemplateSeats(stringRadii);
            const sa = templateChairs.find((s) => s.seatNumber === a);
            const sb = templateChairs.find((s) => s.seatNumber === b);
            if (sa && sb) {
              const mx = (sa.x + sb.x) / 2;
              const my = (sa.y + sb.y) / 2;
              const vx = cxLocal - mx;
              const vy = cyLocal - my;
              const len = Math.hypot(vx, vy) || 1;
              templateSeat = {
                ...seat,
                x: mx + (vx / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset,
                y: my + (vy / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset,
                rotation: standAngleDegFromTemplates(
                  mx + (vx / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset,
                  my + (vy / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset
                ),
              };
            }
          }
        } else if (id.startsWith("stand-single-")) {
          const num = Number(id.replace("stand-single-", ""));
          if (Number.isFinite(num)) {
            const templateChairs =
              config.stringLayoutType === "facing"
                ? build6type2TemplateSeatsAntiphonal(stringRadii)
                : build6type2TemplateSeats(stringRadii);
            const sc = templateChairs.find((s) => s.seatNumber === num);
            if (sc) {
              const vx = cxLocal - sc.x;
              const vy = cyLocal - sc.y;
              const len = Math.hypot(vx, vy) || 1;
              const sx = sc.x + (vx / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
              const sy = sc.y + (vy / len) * ORCHESTRA_GLOBAL_CONFIG.standOffset;
              templateSeat = { ...seat, x: sx, y: sy, rotation: standAngleDegFromTemplates(sx, sy) };
            }
          }
        } else if (id.startsWith("stand-wind-")) {
          const guides = getWindLinesY(windLines);
          const windStand = buildWindsLayerStands(guides).find((s) => s.id === seat.id);
          if (windStand) templateSeat = { ...seat, x: windStand.x, y: windStand.y, rotation: windStand.rotation };
        }
        if (!templateSeat) return;
        const nextSeats = config.seats.map((s) =>
          s.id === seatId ? { ...s, x: templateSeat!.x, y: templateSeat!.y, rotation: templateSeat!.rotation } : s
        );
        updateConfig({ seats: nextSeats });
        return;
      }

      // 椅子: 木管・ティンパニ・弦
      if (id.startsWith("wind-")) {
        const guides = getWindLinesY(windLines);
        const windTemplateSeats = buildWindsLayerSeats(guides);
        templateSeat = windTemplateSeats.find((s) => s.id === seat.id) ?? null;
      } else if (id.startsWith("timpani-")) {
        const count = config.seats.filter((s) => typeof s.id === "string" && s.id.startsWith("timpani-drum-")).length;
        const timpaniSeats = buildTimpaniLayerSeats(Math.max(1, count));
        templateSeat = timpaniSeats.find((s) => s.id === seat.id) ?? null;
      } else if (seat.seatNumber != null && seat.seatNumber >= 1 && seat.seatNumber <= 18) {
        const templateSeats =
          config.stringLayoutType === "facing"
            ? build6type2TemplateSeatsAntiphonal(stringRadii)
            : build6type2TemplateSeats(stringRadii);
        templateSeat = templateSeats.find((s) => s.seatNumber === seat.seatNumber) ?? null;
      }

      if (!templateSeat) return;

      const nextSeats = config.seats.map((s) =>
        s.id === seatId
          ? {
              ...s,
              x: templateSeat!.x,
              y: templateSeat!.y,
              rotation: templateSeat!.rotation,
              partName: templateSeat!.partName ?? s.partName,
            }
          : s
      );

      updateConfig({ seats: nextSeats });
    },
    [config.seats, config.stringLayoutType, stringRadii, windLines, updateConfig]
  );

  /** プルトセット: 選択椅子から UNIT_DISTANCE だけ円弧沿いに内側（センター方向）へ椅子＋譜面台を追加。x<50 は時計回り、x>50 は反時計回り。 */
  const handlePultSet = useCallback(() => {
    if (!selectedSeatId) return;
    const seat = config.seats.find((s) => s.id === selectedSeatId);
    if (!seat || seat.type === "stand") return;
    const cx = GUIDE_CENTER_X;
    const cy = GUIDE_CENTER_Y;
    const r = Math.hypot(seat.x - cx, seat.y - cy);
    const theta = Math.atan2(seat.y - cy, seat.x - cx);
    const deltaAngle = UNIT_DISTANCE / r;
    const newTheta = seat.x < 50 ? theta - deltaAngle : theta + deltaAngle;
    const newX = cx + r * Math.cos(newTheta);
    const newY = cy + r * Math.sin(newTheta);
    const newSeat: SeatConfig = {
      id: `seat-${Date.now()}`,
      x: newX,
      y: newY,
      rotation: focusAngleDeg(newX, newY),
      partName: seat.partName ?? "Vn1",
      chairType: seat.chairType ?? "standard",
    };
    const mx = (seat.x + newX) / 2;
    const my = (seat.y + newY) / 2;
    const seat1 = config.seats.find((s) => s.seatNumber === 1);
    const seat2 = config.seats.find((s) => s.seatNumber === 2);
    let standX: number;
    let standY: number;
    if (seat1 && seat2 && seat1.type !== "stand" && seat2.type !== "stand") {
      const mid12 = { x: (seat1.x + seat2.x) / 2, y: (seat1.y + seat2.y) / 2 };
      const standOffsetDx = STAND_INWARD_OFFSET * (cx - mid12.x);
      const standOffsetDy = STAND_INWARD_OFFSET * (cy - mid12.y);
      standX = mx + standOffsetDx;
      standY = my + standOffsetDy;
    } else {
      standX = mx + STAND_INWARD_OFFSET * (cx - mx);
      standY = my + STAND_INWARD_OFFSET * (cy - my);
    }
    const newStand: SeatConfig = {
      id: `stand-${Date.now()}`,
      x: standX,
      y: standY,
      rotation: 0,
      partName: "Stand",
      type: "stand",
    };
    updateConfig({ seats: [...config.seats, newSeat, newStand] });
  }, [selectedSeatId, config.seats, updateConfig]);

  const addSeat = useCallback(
    (partName: string) => {
      const firstR = arcRadii[0] ?? 25;
      const isStand = partName === "Stand" || partName === "譜面台（Stand）" || partName === "譜面台";
      const isConcertmaster = partName === "Concertmaster";
      const isVc = partName === "Vc";
      const defaultBench = isConcertmaster || isVc;
      const x = cx + firstR * 0.85;
      const y = cy - 3;
      const isStringPart = STRING_PART_NAMES.includes(partName);
      const rotation = isStringPart ? focusAngleDeg(x, y) : 0;
      const newSeat: SeatConfig = {
        id: `${isStand ? "stand" : "seat"}-${Date.now()}`,
        x,
        y,
        rotation,
        partName: isStand ? "Stand" : isConcertmaster ? "Conc.M." : partName,
        chairType: isStand ? undefined : (defaultBench ? "bench" : "standard"),
        ...(isStand ? { type: "stand" as const } : {}),
      };
      updateConfig({ seats: [...config.seats, newSeat] });
    },
    [config.seats, cx, cy, arcRadii, updateConfig]
  );

  const handleSeatPointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>, seat: SeatConfig) => {
      // タッチ入力は専用の Touch ハンドラで処理するので、Pointer 経路では何もしない
      if ((e as any).pointerType === "touch") {
        return;
      }
      e.stopPropagation();
      const isMulti = e.shiftKey || e.ctrlKey || e.metaKey;
      let nextSelectedIds: string[];
      if (isMulti) {
        // 既存選択に対してトグル
        nextSelectedIds = selectedSeatIds.includes(seat.id)
          ? selectedSeatIds.filter((id) => id !== seat.id)
          : [...selectedSeatIds, seat.id];
      } else {
        // すでに複数選択されていて、その中の1つをつかんだ場合は選択状態を維持してグループでドラッグ
        if (selectedSeatIds.length > 0 && selectedSeatIds.includes(seat.id)) {
          nextSelectedIds = selectedSeatIds;
        } else {
          // それ以外の場合は単一選択に切り替え
          nextSelectedIds = [seat.id];
        }
      }
      if (nextSelectedIds.length === 0) {
        setSelectedSeatId(null);
      } else {
      setSelectedSeatId(seat.id);
      }
      setSelectedSeatIds(nextSelectedIds);
      setSelectedIsAutoStand(typeof seat.id === "string" && seat.id.startsWith("auto-stand-"));
      setActiveTab("inspector");
      if (!isPanelOpen) setIsPanelOpen(true);
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgPt = pt.matrixTransform(ctm);
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsSeatDragging(true);
      const groupIds = nextSelectedIds.length > 0 ? nextSelectedIds : [seat.id];
      const originPositions = new Map<string, { x: number; y: number }>();
      for (const id of groupIds) {
        const s = config.seats.find((x) => x.id === id);
        if (s) originPositions.set(id, { x: s.x, y: s.y });
      }
      seatDragRef.current = {
        seatId: seat.id,
        startSvgX: svgPt.x,
        startSvgY: svgPt.y,
        lastSvgX: svgPt.x,
        lastSvgY: svgPt.y,
        selectedIds: groupIds,
        originPositions,
      };
      // 初期オーバーレイは originPositions から生成
      setDragOverlay(originPositions.size > 0 ? new Map(originPositions) : null);
    },
    [isPanelOpen, selectedSeatIds, config.seats]
  );

  // iPad / タッチ用: 椅子・譜面台のドラッグ（1本指）
  const handleSeatTouchStart = useCallback(
    (e: React.TouchEvent<SVGGElement>, seat: SeatConfig) => {
      e.stopPropagation();
      e.preventDefault();
      const touch = e.touches[0];
      if (!touch) return;
      // タッチでは単一選択ドラッグを基本とし、既存の複数選択があればそれを維持
      let nextSelectedIds: string[];
      if (selectedSeatIds.length > 0 && selectedSeatIds.includes(seat.id)) {
        nextSelectedIds = selectedSeatIds;
      } else {
        nextSelectedIds = [seat.id];
      }
      setSelectedSeatId(seat.id);
      setSelectedSeatIds(nextSelectedIds);
      setSelectedIsAutoStand(typeof seat.id === "string" && seat.id.startsWith("auto-stand-"));
      setActiveTab("inspector");
      if (!isPanelOpen) setIsPanelOpen(true);
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = touch.clientX;
      pt.y = touch.clientY;
      const svgPt = pt.matrixTransform(ctm);
      setIsSeatDragging(true);
      const originPositions = new Map<string, { x: number; y: number }>();
      for (const id of nextSelectedIds) {
        const s = config.seats.find((x) => x.id === id);
        if (s) originPositions.set(id, { x: s.x, y: s.y });
      }
      seatDragRef.current = {
        seatId: seat.id,
        startSvgX: svgPt.x,
        startSvgY: svgPt.y,
        lastSvgX: svgPt.x,
        lastSvgY: svgPt.y,
        selectedIds: nextSelectedIds,
        originPositions,
      };
      setDragOverlay(originPositions.size > 0 ? new Map(originPositions) : null);
    },
    [isPanelOpen, selectedSeatIds, config.seats]
  );

  const handleSeatTouchMove = useCallback(
    (e: React.TouchEvent<SVGGElement>) => {
      if (!seatDragRef.current) return;
      const touch = e.touches[0];
      if (!touch) return;
      e.preventDefault();
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = touch.clientX;
      pt.y = touch.clientY;
      const svgPt = pt.matrixTransform(ctm);
      const dx = svgPt.x - seatDragRef.current.startSvgX;
      const dy = svgPt.y - seatDragRef.current.startSvgY;
      if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
      const selectedSet = new Set(seatDragRef.current.selectedIds);
      const nextOverlay = new Map<string, { x: number; y: number }>();
      for (const id of selectedSet) {
        const base = seatDragRef.current.originPositions.get(id);
        if (!base) continue;
        nextOverlay.set(id, { x: base.x + dx, y: base.y + dy });
      }
      seatDragRef.current.lastSvgX = svgPt.x;
      seatDragRef.current.lastSvgY = svgPt.y;
      setDragOverlay(nextOverlay);
    },
    []
  );

  const handleSeatTouchEnd = useCallback(
    (e: React.TouchEvent<SVGGElement>) => {
      e.preventDefault();
      const dragState = seatDragRef.current;
      setIsSeatDragging(false);
      seatDragRef.current = null;
      if (!dragState) return;
      const overlay = dragOverlay;
      if (!overlay || overlay.size === 0) return;
      const snapOn = config.meta?.snapToGuidesEnabled !== false;
      const nextSeats = config.seats.map((s) => {
        const pos = overlay.get(s.id);
        if (!pos) return s;
        const finalPos = snapOn
          ? snapSeatPositionToGuides(s, pos, {
              guideCenterX,
              guideCenterY,
              arcRadii,
              windLinesY,
              clipY: stringGuideClipY,
            })
          : pos;
        const base: SeatConfig = { ...s, x: finalPos.x, y: finalPos.y };
        if (base.type !== "stand" && !(typeof base.id === "string" && base.id.startsWith("wind-"))) {
          if (base.seatFacesCenter !== false) {
            return { ...base, rotation: focusAngleDeg(finalPos.x, finalPos.y) };
          }
          return base;
        }
        return base;
      });
      setDragOverlay(null);
      onConfigChange({
        ...config,
        seats: nextSeats,
        meta: { ...config.meta, updatedAt: new Date().toISOString() },
      });
    },
    [config, dragOverlay, onConfigChange, guideCenterX, guideCenterY, arcRadii, windLinesY, stringGuideClipY]
  );

  const handleSeatPointerMove = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      if (!seatDragRef.current) return;
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM()?.inverse();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgPt = pt.matrixTransform(ctm);
      const dx = svgPt.x - seatDragRef.current.startSvgX;
      const dy = svgPt.y - seatDragRef.current.startSvgY;
      if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
      const selectedSet = new Set(seatDragRef.current.selectedIds);
      const nextOverlay = new Map<string, { x: number; y: number }>();
      for (const id of selectedSet) {
        const base = seatDragRef.current.originPositions.get(id);
        if (!base) continue;
        nextOverlay.set(id, { x: base.x + dx, y: base.y + dy });
      }
      seatDragRef.current.lastSvgX = svgPt.x;
      seatDragRef.current.lastSvgY = svgPt.y;
      setDragOverlay(nextOverlay);
    },
    []
  );

  const handleSeatPointerUp = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      e.currentTarget.releasePointerCapture(e.pointerId);
      const dragState = seatDragRef.current;
      setIsSeatDragging(false);
      seatDragRef.current = null;

      if (!dragState) return;
      const overlay = dragOverlay;
      if (!overlay || overlay.size === 0) return;
      const snapOn = config.meta?.snapToGuidesEnabled !== false;
      const nextSeats = config.seats.map((s) => {
        const pos = overlay.get(s.id);
        if (!pos) return s;
        const finalPos = snapOn
          ? snapSeatPositionToGuides(s, pos, {
              guideCenterX,
              guideCenterY,
              arcRadii,
              windLinesY,
              clipY: stringGuideClipY,
            })
          : pos;
        const base: SeatConfig = { ...s, x: finalPos.x, y: finalPos.y };
        if (base.type !== "stand" && !(typeof base.id === "string" && base.id.startsWith("wind-"))) {
          if (base.seatFacesCenter !== false) {
            return { ...base, rotation: focusAngleDeg(finalPos.x, finalPos.y) };
          }
          return base;
        }
        return base;
      });
      setDragOverlay(null);
      onConfigChange({
        ...config,
        seats: nextSeats,
        meta: { ...config.meta, updatedAt: new Date().toISOString() },
      });
    },
    [config, dragOverlay, onConfigChange, guideCenterX, guideCenterY, arcRadii, windLinesY, stringGuideClipY]
  );

  const lastExportPngTriggerRef = useRef(0);
  const lastExportSvgTriggerRef = useRef(0);
  const lastExportPdfTriggerRef = useRef(0);

  const handleExportPng = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const { exportMinX, exportMinY, exportW, exportH } = getExportBounds();
    const outPxW = 4000;
    const outPxH = Math.max(1, Math.round((outPxW / exportW) * exportH));
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("viewBox", `${exportMinX} ${exportMinY} ${exportW} ${exportH}`);
    clone.removeAttribute("style");
    clone.setAttribute("width", String(outPxW));
    clone.setAttribute("height", String(outPxH));
    const svgData = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || outPxW;
      const h = img.naturalHeight || outPxH;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const a = document.createElement("a");
        const baseName =
          (config.meta?.title ?? "").trim().replace(/[/\\?%*:|"]/g, "_") || "orchestra";
        const datePart = config.meta?.updatedAt?.slice(0, 10) ?? "export";
        a.download = `${baseName}-${datePart}.png`;
        a.href = canvas.toDataURL("image/png");
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, [config.meta?.updatedAt, config.meta?.title, getExportBounds]);

  const handleExportSvg = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const { exportMinX, exportMinY, exportW, exportH } = getExportBounds();
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("viewBox", `${exportMinX} ${exportMinY} ${exportW} ${exportH}`);
    clone.removeAttribute("style");
    clone.setAttribute("width", String(Math.round(exportW * 100)));
    clone.setAttribute("height", String(Math.round(exportH * 100)));
    const svgData = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const baseName =
      (config.meta?.title ?? "").trim().replace(/[/\\?%*:|"]/g, "_") || "orchestra";
    const datePart = config.meta?.updatedAt?.slice(0, 10) ?? "export";
    a.download = `${baseName}-${datePart}.svg`;
    a.href = url;
    a.click();
    URL.revokeObjectURL(url);
  }, [config.meta?.updatedAt, config.meta?.title, getExportBounds]);

  const handleExportPdf = useCallback(async () => {
    const svg = svgRef.current;
    if (!svg) return;
    const { exportMinX, exportMinY, exportW, exportH } = getExportBounds();
    const outPxW = 3200;
    const outPxH = Math.max(1, Math.round((outPxW / exportW) * exportH));
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("viewBox", `${exportMinX} ${exportMinY} ${exportW} ${exportH}`);
    clone.removeAttribute("style");
    clone.setAttribute("width", String(outPxW));
    clone.setAttribute("height", String(outPxH));
    const svgData = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = outPxW;
      canvas.height = outPxH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outPxW, outPxH);
      ctx.drawImage(img, 0, 0, outPxW, outPxH);
      const imageData = canvas.toDataURL("image/png");
      const { jsPDF } = await import("jspdf");
      const orientation = outPxW >= outPxH ? "l" : "p";
      const doc = new jsPDF({ orientation, unit: "px", format: [outPxW, outPxH] });
      doc.addImage(imageData, "PNG", 0, 0, outPxW, outPxH);
      const baseName =
        (config.meta?.title ?? "").trim().replace(/[/\\?%*:|"]/g, "_") || "orchestra";
      const datePart = config.meta?.updatedAt?.slice(0, 10) ?? "export";
      doc.save(`${baseName}-${datePart}.pdf`);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, [config.meta?.updatedAt, config.meta?.title, getExportBounds]);

  useEffect(() => {
    if (exportPngTrigger != null && exportPngTrigger > lastExportPngTriggerRef.current) {
      lastExportPngTriggerRef.current = exportPngTrigger;
      handleExportPng();
    }
  }, [exportPngTrigger, handleExportPng]);

  useEffect(() => {
    if (exportSvgTrigger != null && exportSvgTrigger > lastExportSvgTriggerRef.current) {
      lastExportSvgTriggerRef.current = exportSvgTrigger;
      handleExportSvg();
    }
  }, [exportSvgTrigger, handleExportSvg]);

  useEffect(() => {
    if (exportPdfTrigger != null && exportPdfTrigger > lastExportPdfTriggerRef.current) {
      lastExportPdfTriggerRef.current = exportPdfTrigger;
      void handleExportPdf();
    }
  }, [exportPdfTrigger, handleExportPdf]);

  const showPartLabels = config.showPartLabels !== false;

  /** ステージ範囲外の椅子 id 一覧（インスペクター警告・描画色・コンソール用） */
  const outOfBoundsSeatIds = useMemo(
    () =>
      stageBoundsEnabled
        ? new Set(
            config.seats
              .filter((s) => isSeatOutOfBounds(s, stageConfig, stageCenterX))
              .map((s) => s.id)
          )
        : new Set<string>(),
    [config.seats, stageConfig, stageBoundsEnabled]
  );

  useEffect(() => {
    if (!stageBoundsEnabled) return;
    if (outOfBoundsSeatIds.size > 0 && typeof window !== "undefined") {
      const list = [...outOfBoundsSeatIds].join(", ");
      console.warn(`[ステージ外枠] 以下の椅子が有効範囲外です: ${list}`);
    }
  }, [outOfBoundsSeatIds, stageBoundsEnabled]);

  const { viewX, viewY, viewW, viewH } = viewState;
  const clipPathHeight = VIEWBOX_MAX_Y - clipBoundaryY;

  return (
    <div className="relative flex h-full w-full orchestra-canvas-root">
      <div className="flex-1 min-w-0 min-h-0">
        <div className="pointer-events-none absolute left-3 top-16 z-20 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => zoomByFactor(1 / 1.1)}
            className="pointer-events-auto inline-flex items-center justify-center rounded-full bg-white/90 px-2 min-h-[44px] min-w-[44px] text-lg font-semibold shadow border border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => zoomByFactor(1.1)}
            className="pointer-events-auto inline-flex items-center justify-center rounded-full bg-white/90 px-2 min-h-[44px] min-w-[44px] text-lg font-semibold shadow border border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100"
          >
            −
          </button>
        </div>
        <svg
          ref={svgRef}
          viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
          preserveAspectRatio="xMidYMid meet"
          className="block h-full w-full select-none"
          style={{ cursor: isPanning ? "grabbing" : isConductorDragging ? "grabbing" : isSeatDragging ? "grabbing" : "default" }}
        >
          <defs>
            {/* 指揮台・弦/管ガイドはすべて世界座標で固定。パン/ズームは viewBox のみ変更するため相対位置は崩れない */}
            <clipPath id="strings-smart-clip">
              <rect x={0} y={clipBoundaryY} width={VIEWBOX.width} height={clipPathHeight} />
            </clipPath>
            <clipPath id="string-guide-clip">
              {/* y=38 のみでカット。左右は切らないので十分な幅の rect */}
              <rect x={-500} y={stringGuideClipY} width={2000} height={VIEWBOX_MAX_Y - stringGuideClipY} />
            </clipPath>
          </defs>
          <rect
            x={VIEWBOX_MIN_X}
            y={VIEWBOX_MIN_Y}
            width={VIEWBOX_MAX_X - VIEWBOX_MIN_X}
            height={VIEWBOX_MAX_Y - VIEWBOX_MIN_Y}
            fill="transparent"
            onPointerDown={handlePanPointerDown}
            onPointerUp={handlePanPointerUp}
            onPointerLeave={handlePanPointerUp}
            onPointerMove={handlePanPointerMove}
            style={{ cursor: isPanning ? "grabbing" : "grab", pointerEvents: hallPlanEditMode ? "none" : "auto" }}
          />
          <rect
            x={VIEWBOX_MIN_X}
            y={VIEWBOX_MIN_Y}
            width={VIEWBOX_MAX_X - VIEWBOX_MIN_X}
            height={VIEWBOX_MAX_Y - VIEWBOX_MIN_Y}
            fill="#ffffff"
            className="dark:fill-zinc-800"
            style={{ pointerEvents: "none" }}
          />
          {/* 取り込んだ図面は常に最背面（白背景の直上） */}
          {hallPlan?.dataUrl ? (
            <image
              href={hallPlan.dataUrl}
              x={hallPlanX}
              y={hallPlanY}
              width={hallPlanW}
              height={hallPlanH}
              preserveAspectRatio="xMidYMid meet"
              opacity={hallPlanOpacity}
              style={{ pointerEvents: hallPlanEditMode ? "auto" : "none", cursor: hallPlanEditMode ? "move" : "default" }}
              onPointerDown={handleHallPlanPointerDown}
              onPointerMove={handleHallPlanPointerMove}
              onPointerUp={handleHallPlanPointerUp}
              onPointerLeave={handleHallPlanPointerUp}
            />
          ) : null}
          <g opacity={hallPlanEditMode ? 0.35 : 1} style={{ pointerEvents: hallPlanEditMode ? "none" : "auto" }}>
          {selectionRect && (
            <rect
              x={Math.min(selectionRect.x1, selectionRect.x2)}
              y={Math.min(selectionRect.y1, selectionRect.y2)}
              width={Math.abs(selectionRect.x2 - selectionRect.x1)}
              height={Math.abs(selectionRect.y2 - selectionRect.y1)}
              fill="rgba(59,130,246,0.12)"
              stroke="#3b82f6"
              strokeWidth={0.1}
              strokeDasharray="0.6 0.6"
              style={{ pointerEvents: "none" }}
            />
          )}
          {stageBoundsEnabled && (
            <>
              {/* ステージ有効範囲の可変バウンディングボックス（指揮台中心軸で最背面） */}
              <rect
                x={stageXMin}
                y={stageYMin}
                width={stageConfig.width}
                height={stageConfig.depth}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={0.15}
                strokeDasharray="1.2 0.8"
                className="dark:stroke-slate-500"
                style={{ pointerEvents: "none" }}
              />
              {/* ひな壇（山台）ガイド：細い点線＋ラベル。pointer-events: none でスナップ等に影響しない */}
              {(stageConfig.risers ?? []).map((r, idx) => {
            const rx = stageCenterX - r.width / 2;
            const ry = r.y - r.height;
            const label = r.label ?? `${idx + 1}st Riser`;
            return (
              <g key={`riser-${idx}`} style={{ pointerEvents: "none" }}>
                <rect
                  x={rx}
                  y={ry}
                  width={r.width}
                  height={r.height}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth={0.1}
                  strokeDasharray="0.4 0.6"
                  className="dark:stroke-slate-400"
                />
                <text
                  x={rx + 1}
                  y={ry + r.height / 2}
                  dominantBaseline="middle"
                  fontSize={1.2}
                  fill="#475569"
                  className="dark:fill-slate-400"
                >
                  {label}
                </text>
              </g>
            );
          })}
            </>
          )}
          {arcRadii.map((r) => {
            const d = `M ${guideCenterX - r} ${guideCenterY} A ${r} ${r} 0 0 1 ${guideCenterX + r} ${guideCenterY}`;
            return (
              <path
                key={r}
                d={d}
                fill="none"
                stroke="#eee"
                strokeWidth={0.1}
                clipPath="url(#string-guide-clip)"
                style={{ pointerEvents: "none" }}
              />
            );
          })}
          {windLinesY.map((y) => (
            <line
              key={`guide-${y}`}
              x1={0}
              y1={y}
              x2={VIEWBOX.width}
              y2={y}
              stroke="#eee"
              strokeWidth={0.1}
              style={{ pointerEvents: "none" }}
            />
          ))}
          {[...seats, ...autoStands].map((seat) => {
            const overlayPos = dragOverlay?.get(seat.id);
            const seatX = overlayPos?.x ?? seat.x;
            const seatY = overlayPos?.y ?? seat.y;
            const isStand = seat.type === "stand";
            const isWindStandId =
              typeof seat.id === "string" &&
              (seat.id.startsWith("stand-wind-") || seat.id.startsWith("auto-stand-wind-"));
            const effectiveStandFacesCenter =
              seat.standFacesCenter ?? config.meta?.standFacesCenterById?.[seat.id] ?? !isWindStandId;
            const standDoesNotFaceCenter = isStand && !effectiveStandFacesCenter;
            const standRotationFromMeta =
              typeof seat.id === "string" ? config.meta?.standRotationById?.[seat.id] : undefined;
            const standRotationWhenNotCenter =
              (standRotationFromMeta != null ? standRotationFromMeta : seat.rotation) ?? 0;
            const chairFacesCenter = seat.seatFacesCenter !== false;
            const rotationDeg = isStand
              ? standDoesNotFaceCenter
                ? Math.max(0, Math.min(360, standRotationWhenNotCenter))
                : focusAngleDeg(seatX, seatY)
              : chairFacesCenter
                ? focusAngleDeg(seatX, seatY)
                : seatRotationDeg({ ...seat, x: seatX, y: seatY });
            // ティンパニの〇（独立した席・位置・サイズを個別に編集可能）
            if (seat.type === "timpani-drum") {
              const circleR = Math.max(0.5, seat.timpaniRadius ?? TIMPANI_DEFAULT_RADII[0]);
              const strokeW = Math.max(0.1, 0.2 * (circleR / TIMPANI_DEFAULT_RADII[0]));
              const selected = selectedSeatIds.includes(seat.id);
              return (
                <g
                  key={seat.id}
                  transform={`translate(${seatX}, ${seatY})`}
                  onPointerDown={(e) => handleSeatPointerDown(e, seat)}
                  onPointerMove={handleSeatPointerMove}
                  onPointerUp={handleSeatPointerUp}
                  onPointerLeave={handleSeatPointerUp}
                  onTouchStart={(e) => handleSeatTouchStart(e, seat)}
                  onTouchMove={handleSeatTouchMove}
                  onTouchEnd={handleSeatTouchEnd}
                  onTouchCancel={handleSeatTouchEnd}
                  style={{ cursor: isSeatDragging ? "grabbing" : "grab" }}
                >
                  <title>{`${seat.id}\nX = ${(seatX - 50).toFixed(1)} Y = ${(83 - seatY).toFixed(1)}\n半径 = ${circleR.toFixed(1)}`}</title>
                  <circle
                    r={circleR}
                    fill="transparent"
                    stroke={selected ? "#4f46e5" : "#000"}
                    strokeWidth={strokeW}
                    className="dark:stroke-zinc-700"
                  />
                </g>
              );
            }
            // ティンパニの椅子（小さい丸のみ）
            if (!isStand && typeof seat.id === "string" && seat.id === "timpani-1") {
              const chairRadius = 2.85 * 0.8 * 0.8;
              const isOutOfBounds = outOfBoundsSeatIds.has(seat.id);
              return (
                <g
                  key="timpani-1"
                  transform={`translate(${seatX}, ${seatY})`}
                  onPointerDown={(e) => handleSeatPointerDown(e, seat)}
                  onPointerMove={handleSeatPointerMove}
                  onPointerUp={handleSeatPointerUp}
                  onPointerLeave={handleSeatPointerUp}
                  onTouchStart={(e) => handleSeatTouchStart(e, seat)}
                  onTouchMove={handleSeatTouchMove}
                  onTouchEnd={handleSeatTouchEnd}
                  onTouchCancel={handleSeatTouchEnd}
                  style={{ cursor: isSeatDragging ? "grabbing" : "grab" }}
                >
                  <title>{`ID: timpani-1\nRel Pos: (${(seatX - 50).toFixed(1)}, ${(83 - seatY).toFixed(1)})\nRole: Timp`}</title>
                  <circle
                    r={chairRadius}
                    fill={isOutOfBounds ? "#fef2f2" : "#ffffff"}
                    stroke={selectedSeatIds.includes(seat.id) ? "#4f46e5" : isOutOfBounds ? "#dc2626" : "#000000"}
                    strokeWidth={isOutOfBounds ? 0.18 : 0.1}
                    className={isOutOfBounds ? "" : "dark:fill-white dark:stroke-zinc-700"}
                  />
                  {showPartLabels && (
                    <g style={{ pointerEvents: "none" }}>
                      <text x={0} y={-chairRadius - 0.5} textAnchor="middle" fontSize={1.65} fill="#374151" className="dark:fill-zinc-600">
                        {seat.partName ?? "Timp"}
                      </text>
                    </g>
                  )}
                </g>
              );
            }
            if (isStand) {
              const half = 2.1;
              const selected = selectedSeatIds.includes(seat.id);
              const relX = seatX - 50;
              const relY = 83 - seatY;
              const isAutoStand = typeof seat.id === "string" && seat.id.startsWith("auto-stand-");
              const standLabel =
                (config.meta?.standNames && typeof seat.id === "string" && config.meta.standNames[seat.id]) ||
                seat.playerName ||
                "";
              return (
                <g
                  key={seat.id}
                  transform={`translate(${seatX}, ${seatY}) rotate(${rotationDeg})`}
                  onPointerDown={(e) => handleSeatPointerDown(e, seat)}
                  onPointerMove={isAutoStand ? undefined : handleSeatPointerMove}
                  onPointerUp={isAutoStand ? undefined : handleSeatPointerUp}
                  onPointerLeave={isAutoStand ? undefined : handleSeatPointerUp}
                  onTouchStart={isAutoStand ? undefined : (e) => handleSeatTouchStart(e, seat)}
                  onTouchMove={isAutoStand ? undefined : handleSeatTouchMove}
                  onTouchEnd={isAutoStand ? undefined : handleSeatTouchEnd}
                  onTouchCancel={isAutoStand ? undefined : handleSeatTouchEnd}
                  style={{ cursor: isAutoStand ? "pointer" : isSeatDragging ? "grabbing" : "grab" }}
                >
                  <title>{`ID: Stand\nLabel: ${standLabel || "-"}\nRel Pos: (${relX.toFixed(1)}, ${relY.toFixed(1)})\nRule: Stand\nAngle: ${rotationDeg}°`}</title>
                  <line x1={-half} y1={-half} x2={half} y2={half} stroke={selected ? "#111827" : "#000000"} strokeWidth={selected ? 0.18 : 0.1} className="dark:stroke-zinc-200" />
                  <line x1={-half} y1={half} x2={half} y2={-half} stroke={selected ? "#111827" : "#000000"} strokeWidth={selected ? 0.18 : 0.1} className="dark:stroke-zinc-200" />
                  {standLabel && (
                    <g transform={`rotate(${-rotationDeg})`} style={{ pointerEvents: "none" }}>
                      <text
                        x={0}
                        y={-half - 0.6}
                        textAnchor="middle"
                        fontSize={1.4}
                        fill="#111827"
                        className="dark:fill-zinc-100"
                      >
                        {standLabel}
                      </text>
                    </g>
                  )}
                  <rect x={-half} y={-half} width={half * 2} height={half * 2} fill="transparent" stroke="none" />
                </g>
              );
            }
            // バス椅子（ティンパニの椅子と同様に小さい〇）
            if (!isStand && seat.chairType === "bass") {
              const chairRadius = 2.85 * 0.8 * 0.8;
              const isOutOfBoundsBass = outOfBoundsSeatIds.has(seat.id);
              return (
                <g
                  key={seat.id}
                  transform={`translate(${seatX}, ${seatY})`}
                  onPointerDown={(e) => handleSeatPointerDown(e, seat)}
                  onPointerMove={handleSeatPointerMove}
                  onPointerUp={handleSeatPointerUp}
                  onPointerLeave={handleSeatPointerUp}
                  onTouchStart={(e) => handleSeatTouchStart(e, seat)}
                  onTouchMove={handleSeatTouchMove}
                  onTouchEnd={handleSeatTouchEnd}
                  onTouchCancel={handleSeatTouchEnd}
                  style={{ cursor: isSeatDragging ? "grabbing" : "grab" }}
                >
                  <title>{`${seat.id}\nRel Pos: (${(seatX - 50).toFixed(1)}, ${(83 - seatY).toFixed(1)})\nバス椅子`}</title>
                  <circle
                    r={chairRadius}
                    fill={isOutOfBoundsBass ? "#fef2f2" : "#ffffff"}
                    stroke={selectedSeatIds.includes(seat.id) ? "#4f46e5" : isOutOfBoundsBass ? "#dc2626" : "#000000"}
                    strokeWidth={isOutOfBoundsBass ? 0.18 : 0.1}
                    className={isOutOfBoundsBass ? "" : "dark:fill-white dark:stroke-zinc-700"}
                  />
                  {showPartLabels && (
                    <g style={{ pointerEvents: "none" }}>
                      <text x={0} y={-chairRadius - 0.5} textAnchor="middle" fontSize={1.65} fill="#374151" className="dark:fill-zinc-600">
                        {seat.partName ?? "Bass"}
                      </text>
                    </g>
                  )}
                </g>
              );
            }
            const half = 2.85;
            const centerLabel = seat.playerName ?? "";
            const fontSize = centerLabel.length > 0
              ? Math.max(0.85, Math.min(1.7, 4.2 / Math.max(1, centerLabel.length)))
              : 1.7;
            const isConcertmaster = seat.seatNumber === ORCHESTRA_GLOBAL_CONFIG.concertmasterSeatNumber;
            const isBench = seat.chairType === "bench";
            const showSeatNumber = seat.seatNumber != null;
            const isOutOfBounds = outOfBoundsSeatIds.has(seat.id);
            const relX = seatX - 50;
            const relY = 83 - seatY;
            const angleDeg = Math.max(0, Math.min(360, seat.rotation ?? 0));
            const activeSettings = config.stringLayoutType === "facing" ? antiphonalSeatSettings : straightSeatSettings;
            const roleLabel = isConcertmaster ? "Concertmaster" : seat.partName ?? "";
            const tooltipTitle = `ID: ${seat.seatNumber ?? "-"}${isConcertmaster ? " (Concertmaster)" : ""}\nRel Pos: (${relX.toFixed(1)}, ${relY.toFixed(1)})\nRole: ${roleLabel || "-"}\nRule: ${getDebugRule(seat, activeSettings)}\nAngle: ${angleDeg}°`;
            return (
            <g
              key={seat.id}
              transform={`translate(${seatX}, ${seatY}) rotate(${rotationDeg})`}
              onPointerDown={(e) => handleSeatPointerDown(e, seat)}
              onPointerMove={handleSeatPointerMove}
              onPointerUp={handleSeatPointerUp}
              onPointerLeave={handleSeatPointerUp}
              onTouchStart={(e) => handleSeatTouchStart(e, seat)}
              onTouchMove={handleSeatTouchMove}
              onTouchEnd={handleSeatTouchEnd}
              onTouchCancel={handleSeatTouchEnd}
              style={{ cursor: isSeatDragging ? "grabbing" : "grab" }}
            >
              <title>{tooltipTitle}</title>
              <rect
                x={-half}
                y={-half}
                width={half * 2}
                height={half * 2}
                fill={isOutOfBounds ? "#fef2f2" : "#ffffff"}
                stroke={selectedSeatIds.includes(seat.id) ? "#4f46e5" : isOutOfBounds ? "#dc2626" : "#000000"}
                strokeWidth={isOutOfBounds ? 0.18 : 0.1}
                className={isOutOfBounds ? "" : "dark:fill-white dark:stroke-zinc-700"}
              />
              {isBench ? (
                <rect
                  x={-half * 0.85}
                  y={-half * 0.85}
                  width={half * 1.7}
                  height={half * 1.7}
                  fill="none"
                  stroke={selectedSeatId === seat.id ? "#4f46e5" : isOutOfBounds ? "#dc2626" : "#000000"}
                  strokeWidth={isOutOfBounds ? 0.18 : 0.1}
                  className={isOutOfBounds ? "" : "dark:stroke-zinc-700"}
                />
              ) : null}
              {/* ID 表示はツールチップのみ。キャンバス上には表示しない */}
              {showPartLabels && seat.partName != null && seat.partName !== "" && (
                <g transform={`rotate(${-rotationDeg})`} style={{ pointerEvents: "none" }}>
                  {/* パート名は椅子の回転に関係なく常に水平（0度） */}
                  <text
                    x={0}
                    y={-half - 0.5}
                    textAnchor="middle"
                    fontSize={1.65}
                    fill="#374151"
                    className="dark:fill-zinc-600"
                  >
                    {seat.partName}
                  </text>
                </g>
              )}
              {centerLabel.length > 0 && (
                <g transform={`rotate(${-rotationDeg})`} style={{ pointerEvents: "none" }}>
                  <text
                    x={0}
                    y={showSeatNumber ? 0.6 : 0}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={fontSize}
                    fill="#171717"
                    className="dark:fill-zinc-800"
                  >
                    {centerLabel}
                  </text>
                </g>
              )}
            </g>
            );
          })}
          {conductor != null && (
          <g
            transform={`translate(${conductor.x}, ${conductor.y})`}
            onPointerDown={handleConductorPointerDown}
            onPointerUp={handleConductorPointerUp}
            onPointerLeave={handleConductorPointerUp}
            onPointerMove={handleConductorPointerMove}
              onTouchStart={handleConductorTouchStart}
              onTouchMove={handleConductorTouchMove}
              onTouchEnd={handleConductorTouchEnd}
              onTouchCancel={handleConductorTouchEnd}
            style={{ cursor: isConductorDragging ? "grabbing" : "grab" }}
          >
            {/* 短辺=椅子1辺(5.7)、長辺=1.5倍(8.55)。文字は3倍(1.65)・常に水平 */}
            <rect
              x={-4.275}
              y={-2.85}
              width={8.55}
              height={5.7}
              fill="#ffffff"
              stroke={selectedSeatId === "conductor" ? "#4f46e5" : "#000000"}
              strokeWidth={0.12}
              className="dark:fill-white dark:stroke-zinc-700"
            />
            <text y={-3.35} textAnchor="middle" fontSize={1.65} fill="#374151" className="dark:fill-zinc-600">
              指揮台
            </text>
            {config.meta?.conductorName && (
              <text
                y={-1.2}
                textAnchor="middle"
                fontSize={1.4}
                fill="#111827"
                className="dark:fill-zinc-700"
              >
                {config.meta.conductorName}
              </text>
            )}
          </g>
          )}
          </g>
        </svg>
      </div>

      <SidePanel isOpen={isPanelOpen} onToggle={() => setIsPanelOpen((v) => !v)}>
        <PanelTabHeader activeTab={activeTab} onChange={setActiveTab} />
        <div
          className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 p-3 writing-mode-horizontal"
          style={{ writingMode: "horizontal-tb", textOrientation: "mixed" }}
        >
              {activeTab === "seats" && (
            <RightPanelSeatsTab
              config={config}
              stringRadii={stringRadii}
              windLines={windLines}
              partGroups={PART_GROUPS}
              addSeat={addSeat}
              updateConfig={updateConfig}
            />
              )}
              {activeTab === "inspector" && (
                <RightPanelInspectorTab
                  config={config}
                  autoStands={autoStands}
                  selectedSeatId={selectedSeatId}
                  selectedSeatIds={selectedSeatIds}
                  selectedIsAutoStand={selectedIsAutoStand}
                  outOfBoundsSeatIds={outOfBoundsSeatIds}
                  clipboardSeats={clipboardSeats}
                  updateConfig={updateConfig}
                  updateSeat={updateSeat}
                  resetSeatToTemplate={resetSeatToTemplate}
                  handlePultSet={handlePultSet}
                  setSelectedSeatId={setSelectedSeatId}
                  setSelectedSeatIds={setSelectedSeatIds}
                  setClipboardSeats={setClipboardSeats}
                  playerNameInputRef={playerNameInputRef}
                />
              )}
              {activeTab === "settings" && (
                <RightPanelSettingsTab
                  config={config}
                  stageConfig={stageConfig}
                  stringRadii={stringRadii}
                  windLines={windLines}
                  windLinesY={windLinesY}
                  arcRadii={arcRadii}
                  clipBoundaryY={clipBoundaryY}
                  showPartLabels={showPartLabels}
                  updateConfig={updateConfig}
                />
              )}
              {activeTab === "plan" && (
                <RightPanelPlanTab
                  config={config}
                  updateConfig={updateConfig}
                />
              )}
            </div>
      </SidePanel>
    </div>
  );
}
