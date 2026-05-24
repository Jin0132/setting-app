"use client";

import type { MutableRefObject } from "react";
import type { OrchestraConfig, SeatConfig } from "@/lib/orchestra-config";
import { TIMPANI_DEFAULT_RADII, buildTimpaniLayerSeats } from "@/components/Templates";
import { RotateCcw, AlertTriangle } from "lucide-react";

interface RightPanelInspectorTabProps {
  config: OrchestraConfig;
  autoStands: SeatConfig[];
  selectedSeatId: string | null;
  selectedSeatIds: string[];
  selectedIsAutoStand: boolean;
  outOfBoundsSeatIds: Set<string>;
  clipboardSeats: SeatConfig[] | null;
  updateConfig: (patch: Partial<OrchestraConfig>) => void;
  updateSeat: (seatId: string, patch: Partial<SeatConfig>) => void;
  resetSeatToTemplate: (seatId: string) => void;
  handlePultSet: () => void;
  setSelectedSeatId: (id: string | null) => void;
  setSelectedSeatIds: (ids: string[]) => void;
  setClipboardSeats: (seats: SeatConfig[] | null) => void;
  playerNameInputRef: MutableRefObject<HTMLInputElement | null>;
}

export default function RightPanelInspectorTab({
  config,
  autoStands,
  selectedSeatId,
  selectedSeatIds,
  selectedIsAutoStand,
  outOfBoundsSeatIds,
  clipboardSeats,
  updateConfig,
  updateSeat,
  resetSeatToTemplate,
  handlePultSet,
  setSelectedSeatId,
  setSelectedSeatIds,
  setClipboardSeats,
  playerNameInputRef,
}: RightPanelInspectorTabProps) {
  return (
    <section className="space-y-3">
      <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">選択中（Inspector）</h3>
      {selectedSeatId ? (() => {
        if (selectedSeatId === "conductor") {
          if (!config.conductor) return <p className="text-[11px] text-zinc-500">指揮台は未追加です</p>;
          const CONDUCTOR_ORIGIN_X = 50;
          const CONDUCTOR_ORIGIN_Y = 83;
          const displayX = config.conductor.x - CONDUCTOR_ORIGIN_X;
          const displayY = CONDUCTOR_ORIGIN_Y - config.conductor.y;
          return (
            <div className="space-y-3">
              <div className="rounded border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/60 px-2 py-2">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">指揮台（相対座標）</span>
                <p className="text-xs font-mono text-zinc-800 dark:text-zinc-200">
                  X = {displayX.toFixed(1)} &nbsp; Y = {displayY.toFixed(1)}
                </p>
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">表示 X = x − 50, 表示 Y = 83 − y</p>
              </div>
              <label className="block">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">指揮者名（例: 指揮：〇〇）</span>
                <input
                  type="text"
                  value={config.meta?.conductorName ?? ""}
                  onChange={(e) =>
                    updateConfig({
                      meta: {
                        ...config.meta,
                        conductorName: e.target.value || undefined,
                      },
                    })
                  }
                  placeholder="例: 指揮：山田太郎"
                  className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1.5 text-xs"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined" && !window.confirm("指揮台を削除しますか？")) return;
                  updateConfig({ conductor: null });
                  setSelectedSeatId(null);
                }}
                className="rounded border border-red-300 bg-red-50 px-3 py-2 min-h-[44px] text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-700 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/50"
              >
                指揮台を削除
              </button>
              <button
                type="button"
                onClick={() => setSelectedSeatId(null)}
                className="text-[11px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                選択解除
              </button>
            </div>
          );
        }

        const isAutoStand = selectedIsAutoStand;
        const seat = isAutoStand
          ? autoStands.find((s) => s.id === selectedSeatId) ?? null
          : config.seats.find((s) => s.id === selectedSeatId) ?? null;
        if (!seat) return <p className="text-[11px] text-zinc-500">選択された要素が見つかりません</p>;

        const CONDUCTOR_ORIGIN_X = 50;
        const CONDUCTOR_ORIGIN_Y = 83;
        const displayX = seat.x - CONDUCTOR_ORIGIN_X;
        const displayY = CONDUCTOR_ORIGIN_Y - seat.y;

        if (seat.type === "stand") {
          const standLabel =
            (config.meta?.standNames && typeof seat.id === "string" && config.meta.standNames[seat.id]) ||
            seat.playerName ||
            "";
          const isAutoStandLocal = isAutoStand;
          const isWindStandId =
            typeof seat.id === "string" &&
            (seat.id.startsWith("stand-wind-") || seat.id.startsWith("auto-stand-wind-"));
          const effectiveFacesCenter =
            seat.standFacesCenter ?? config.meta?.standFacesCenterById?.[seat.id] ?? !isWindStandId;
          const handleFacesCenterChange = (checked: boolean) => {
            if (isAutoStandLocal && typeof seat.id === "string") {
              const prev = config.meta?.standFacesCenterById ?? {};
              updateConfig({
                meta: {
                  ...config.meta,
                  standFacesCenterById: { ...prev, [seat.id]: checked },
                },
              });
            } else {
              updateSeat(seat.id, { standFacesCenter: checked });
            }
          };
          const standRotationValue = Math.max(
            0,
            Math.min(
              360,
              (isAutoStandLocal && typeof seat.id === "string"
                ? config.meta?.standRotationById?.[seat.id]
                : seat.rotation) ?? 0
            )
          );
          const canEditStandPosition = !isAutoStandLocal;
          return (
            <div className="space-y-3">
              <div className="rounded border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/60 px-2 py-2">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">座標（X = x − 50, 表示 Y = 83 − y）</span>
                <div className="flex gap-2 items-center">
                  <label className="flex-1">
                    <span className="text-[10px] text-zinc-500 block">X</span>
                    <input
                      type="number"
                      step={0.5}
                      value={displayX}
                      disabled={!canEditStandPosition}
                      onChange={(e) => {
                        if (!canEditStandPosition) return;
                        const v = Number(e.target.value);
                        if (!Number.isFinite(v)) return;
                        updateSeat(seat.id, { x: 50 + v });
                      }}
                      className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1 text-xs disabled:opacity-60"
                    />
                  </label>
                  <label className="flex-1">
                    <span className="text-[10px] text-zinc-500 block">Y</span>
                    <input
                      type="number"
                      step={0.5}
                      value={displayY}
                      disabled={!canEditStandPosition}
                      onChange={(e) => {
                        if (!canEditStandPosition) return;
                        const v = Number(e.target.value);
                        if (!Number.isFinite(v)) return;
                        updateSeat(seat.id, { y: 83 - v });
                      }}
                      className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1 text-xs disabled:opacity-60"
                    />
                  </label>
                </div>
                {!canEditStandPosition && (
                  <p className="text-[10px] text-zinc-400 mt-1">自動配置のため座標は編集できません</p>
                )}
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={effectiveFacesCenter}
                  onChange={(e) => handleFacesCenterChange(e.target.checked)}
                  className="rounded"
                />
                <span className="text-xs">中心を向く</span>
              </label>
              <label className="block">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">角度（°）スライダー＋数値</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={standRotationValue}
                    onChange={(e) => {
                      const deg = Number(e.target.value);
                      if (isAutoStandLocal && typeof seat.id === "string") {
                        const prev = config.meta?.standRotationById ?? {};
                        updateConfig({
                          meta: { ...config.meta, standRotationById: { ...prev, [seat.id]: deg } },
                        });
                      } else {
                        updateSeat(seat.id, { rotation: deg });
                      }
                    }}
                    className="flex-1 h-2 rounded accent-indigo-600"
                  />
                  <input
                    type="number"
                    min={0}
                    max={360}
                    step={1}
                    value={Math.round(standRotationValue)}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      const deg = Math.max(0, Math.min(360, v));
                      if (isAutoStandLocal && typeof seat.id === "string") {
                        const prev = config.meta?.standRotationById ?? {};
                        updateConfig({
                          meta: { ...config.meta, standRotationById: { ...prev, [seat.id]: deg } },
                        });
                      } else {
                        updateSeat(seat.id, { rotation: deg });
                      }
                    }}
                    className="w-14 rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                  />
                </div>
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">中心を向く OFF のとき有効</p>
              </label>
              <label className="block">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">譜面台名（例: 第1プルト譜面台）</span>
                <input
                  type="text"
                  value={standLabel}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (isAutoStand) {
                      updateConfig({
                        meta: {
                          ...config.meta,
                          standNames: {
                            ...(config.meta?.standNames ?? {}),
                            [seat.id]: value || undefined,
                          } as Record<string, string>,
                        },
                      });
                    } else {
                      updateSeat(seat.id, { playerName: value || undefined });
                    }
                  }}
                  placeholder="例: 第1プルト譜面台"
                  className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1.5 text-xs"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (
                    typeof window !== "undefined" &&
                    !window.confirm("この譜面台の位置をテンプレートの初期状態に戻しますか？")
                  ) {
                    return;
                  }
                  resetSeatToTemplate(seat.id);
                }}
                className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-zinc-50 px-3 py-2 min-h-[44px] text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                テンプレ位置に戻す
              </button>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!seat.id) return;
                    const s = config.seats.find((x) => x.id === seat.id);
                    if (!s) return;
                    setClipboardSeats([s]);
                  }}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 min-h-[44px] text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
                >
                  コピー
                </button>
                <button
                  type="button"
                  disabled={!clipboardSeats || clipboardSeats.length === 0}
                  onClick={() => {
                    if (!clipboardSeats || clipboardSeats.length === 0) return;
                    const now = Date.now();
                    let idx = 0;
                    const offsetX = 2;
                    const offsetY = 2;
                    const newSeats = clipboardSeats
                      .filter((s) => !(typeof s.id === "string" && s.id.startsWith("auto-stand-")))
                      .map((s) => {
                        const baseId = typeof s.id === "string" ? s.id.replace(/^auto-stand-/, "") : `${s.id}`;
                        const newId = `${baseId}-copy-${now}-${idx++}`;
                        return {
                          ...s,
                          id: newId,
                          x: s.x + offsetX,
                          y: s.y + offsetY,
                        } as SeatConfig;
                      });
                    if (newSeats.length === 0) return;
                    updateConfig({ seats: [...config.seats, ...newSeats] });
                    setSelectedSeatIds(newSeats.map((s) => s.id));
                    setSelectedSeatId(newSeats[0].id);
                  }}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 min-h-[44px] text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
                >
                  ペースト
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (
                    typeof window !== "undefined" &&
                    !window.confirm("この譜面台を削除しますか？")
                  ) {
                    return;
                  }
                  if (isAutoStandLocal && typeof seat.id === "string") {
                    const prev = config.meta?.hiddenAutoStandIds ?? [];
                    if (!prev.includes(seat.id)) {
                      updateConfig({
                        meta: {
                          ...config.meta,
                          hiddenAutoStandIds: [...prev, seat.id],
                        },
                      });
                    }
                  } else {
                    const nextSeats = config.seats.filter((s) => s.id !== seat.id);
                    let nextStandNames = config.meta?.standNames;
                    if (nextStandNames && typeof seat.id === "string" && nextStandNames[seat.id] != null) {
                      const copy = { ...nextStandNames };
                      delete copy[seat.id];
                      nextStandNames = copy;
                    }
                    updateConfig({
                      seats: nextSeats,
                      meta: { ...config.meta, standNames: nextStandNames },
                    });
                  }
                  setSelectedSeatId(null);
                }}
                className="rounded border border-red-300 bg-red-50 px-3 py-2 min-h-[44px] text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-700 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/50"
              >
                削除
              </button>
              <button
                type="button"
                onClick={() => setSelectedSeatId(null)}
                className="text-[11px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                選択解除
              </button>
            </div>
          );
        }

        // ティンパニの〇: 位置・サイズを個別に編集
        if (seat.type === "timpani-drum") {
          const radius = Math.max(0.5, Math.min(10, seat.timpaniRadius ?? TIMPANI_DEFAULT_RADII[0]));
          return (
            <div className="space-y-3">
              <div className="rounded border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/60 px-2 py-2">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">座標（指揮台を原点 0,0 とした相対）</span>
                <p className="text-xs font-mono text-zinc-800 dark:text-zinc-200">
                  X = {displayX.toFixed(1)} &nbsp; Y = {displayY.toFixed(1)}
                </p>
              </div>
              <label className="block">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">サイズ（半径）</span>
                <div className="flex items-center min-h-[44px]">
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={0.1}
                    value={radius}
                    onChange={(e) => updateSeat(seat.id, { timpaniRadius: Number(e.target.value) })}
                    className="w-full h-2 rounded accent-indigo-600"
                  />
                </div>
                <span className="text-[11px] text-zinc-500 ml-1">{radius.toFixed(1)}</span>
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const selected = config.seats.filter((s) =>
                      selectedSeatIds.length > 0 ? selectedSeatIds.includes(s.id) : s.id === seat.id
                    );
                    if (selected.length === 0) return;
                    setClipboardSeats(
                      selected.filter(
                        (s) => !(typeof s.id === "string" && s.id.startsWith("auto-stand-"))
                      )
                    );
                  }}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 min-h-[44px] text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
                >
                  コピー
                </button>
                <button
                  type="button"
                  disabled={!clipboardSeats || clipboardSeats.length === 0}
                  onClick={() => {
                    if (!clipboardSeats || clipboardSeats.length === 0) return;
                    const now = Date.now();
                    let idx = 0;
                    const offsetX = 2;
                    const offsetY = 2;
                    const newSeats = clipboardSeats
                      .filter((s) => !(typeof s.id === "string" && s.id.startsWith("auto-stand-")))
                      .map((s) => {
                        const baseId = typeof s.id === "string" ? s.id.replace(/^auto-stand-/, "") : `${s.id}`;
                        const newId = `${baseId}-copy-${now}-${idx++}`;
                        return {
                          ...s,
                          id: newId,
                          x: s.x + offsetX,
                          y: s.y + offsetY,
                        } as SeatConfig;
                      });
                    if (newSeats.length === 0) return;
                    updateConfig({ seats: [...config.seats, ...newSeats] });
                    setSelectedSeatIds(newSeats.map((s) => s.id));
                    setSelectedSeatId(newSeats[0].id);
                  }}
                  className="rounded border border-zinc-300 bg-white px-3 py-2 min-h-[44px] text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
                >
                  ペースト
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (
                    typeof window !== "undefined" &&
                    !window.confirm("この椅子の位置をテンプレートの初期状態に戻しますか？")
                  ) {
                    return;
                  }
                  resetSeatToTemplate(seat.id);
                }}
                className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-zinc-50 px-3 py-2 min-h-[44px] text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                テンプレ位置に戻す
              </button>
              <button
                type="button"
                onClick={() => {
                  updateConfig({ seats: config.seats.filter((s) => s.id !== seat.id) });
                  setSelectedSeatId(null);
                }}
                className="rounded border border-red-300 bg-red-50 px-3 py-2 min-h-[44px] text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-700 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/50"
              >
                削除
              </button>
              <button
                type="button"
                onClick={() => setSelectedSeatId(null)}
                className="text-[11px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                選択解除
              </button>
            </div>
          );
        }

        const rotation = Math.max(
          0,
          Math.min(360, seat.rotation ?? (seat as { angleOffsetDeg?: number }).angleOffsetDeg ?? 0)
        );
        return (
          <div className="space-y-3">
            {seat.id === "timpani-1" && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-450">ティンパニ数:</span>
                {[1, 2, 3, 4, 5].map((n) => {
                  const currentCount = config.seats.filter((s) => typeof s.id === "string" && s.id.startsWith("timpani-drum-")).length;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        const otherSeats = config.seats.filter((s) => typeof s.id !== "string" || !s.id.startsWith("timpani-"));
                        const newTimpaniSeats = buildTimpaniLayerSeats(n);
                        updateConfig({
                          seats: [...otherSeats, ...newTimpaniSeats],
                          meta: { ...config.meta, timpaniCount: n },
                        });
                      }}
                      className={`min-w-[28px] py-1 rounded border text-xs font-medium ${
                        currentCount === n
                          ? "border-amber-600 bg-amber-200 text-amber-900 dark:bg-amber-700 dark:text-amber-100"
                          : "border-zinc-300 bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600"
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            )}
            {outOfBoundsSeatIds.has(seat.id) && (
              <div className="flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-2 py-2 text-amber-800 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="text-xs font-medium">この椅子はステージの有効範囲外にあります</span>
              </div>
            )}
            <div className="rounded border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/60 px-2 py-2">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">座標（X = x − 50, 表示 Y = 83 − y）</span>
              <div className="flex gap-2 items-center">
                <label className="flex-1">
                  <span className="text-[10px] text-zinc-500 block">X</span>
                  <input
                    type="number"
                    step={0.5}
                    value={displayX}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      updateSeat(seat.id, { x: 50 + v });
                    }}
                    className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                  />
                </label>
                <label className="flex-1">
                  <span className="text-[10px] text-zinc-500 block">Y</span>
                  <input
                    type="number"
                    step={0.5}
                    value={displayY}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      updateSeat(seat.id, { y: 83 - v });
                    }}
                    className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                  />
                </label>
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={seat.seatFacesCenter !== false}
                onChange={(e) => updateSeat(seat.id, { seatFacesCenter: e.target.checked })}
                className="rounded"
              />
              <span className="text-xs">中央を向く</span>
            </label>
            <label className="block">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">角度（°）スライダー＋数値</span>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={rotation}
                  onChange={(e) => updateSeat(seat.id, { rotation: Number(e.target.value) })}
                  className="flex-1 h-2 rounded accent-indigo-600"
                />
                <input
                  type="number"
                  min={0}
                  max={360}
                  step={1}
                  value={rotation}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v)) return;
                    updateSeat(seat.id, { rotation: Math.max(0, Math.min(360, v)) });
                  }}
                  className="w-14 rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                />
              </div>
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">中央を向く OFF のとき有効</p>
            </label>
            <label className="block">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">パート名（例: Vn1）</span>
              <input
                type="text"
                value={seat.partName ?? ""}
                onChange={(e) => updateSeat(seat.id, { partName: e.target.value || undefined })}
                placeholder={seat.seatNumber === 1 ? "例: Concertmaster" : "例: Vn1"}
                className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1.5 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">個人名（例: 名字。入力時は椅子内に優先表示）</span>
              <input
                ref={playerNameInputRef}
                type="text"
                value={seat.playerName ?? ""}
                onChange={(e) => updateSeat(seat.id, { playerName: e.target.value || undefined })}
                placeholder={seat.seatNumber === 1 ? "例: Concertmaster 氏名" : "例: 山田"}
                className="w-full rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2 py-1.5 text-xs"
              />
            </label>
            <div className="block">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-450 block mb-1">椅子の種類</span>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name={`chairType-${seat.id}`}
                    checked={(seat.chairType ?? "standard") === "standard"}
                    onChange={() => updateSeat(seat.id, { chairType: "standard" })}
                    className="rounded"
                  />
                  <span className="text-xs">普通</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name={`chairType-${seat.id}`}
                    checked={(seat.chairType ?? "standard") === "bench"}
                    onChange={() => updateSeat(seat.id, { chairType: "bench" })}
                    className="rounded"
                  />
                  <span className="text-xs">ピアノ椅子</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name={`chairType-${seat.id}`}
                    checked={(seat.chairType ?? "standard") === "bass"}
                    onChange={() => updateSeat(seat.id, { chairType: "bass" })}
                    className="rounded"
                  />
                  <span className="text-xs">バス椅子</span>
                </label>
              </div>
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">バス椅子はティンパニと同様に小さい〇で表示</p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handlePultSet}
                className="rounded border border-indigo-300 bg-indigo-50 px-3 py-2 min-h-[44px] text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-200 dark:hover:bg-indigo-900/50"
              >
                プルトセット
              </button>
              {(typeof seat.id === "string" && seat.id.startsWith("wind-")) ||
              (seat.seatNumber != null && seat.seatNumber >= 1 && seat.seatNumber <= 18) ||
              (typeof seat.id === "string" && seat.id.startsWith("timpani-")) ? (
                <button
                  type="button"
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      !window.confirm("この椅子の位置をテンプレートの初期状態に戻しますか？")
                    ) {
                      return;
                    }
                    resetSeatToTemplate(seat.id);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-zinc-50 px-3 py-2 min-h-[44px] text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:bg-zinc-800/60"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  テンプレ位置に戻す
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  updateConfig({ seats: config.seats.filter((s) => s.id !== seat.id) });
                  setSelectedSeatId(null);
                }}
                className="rounded border border-red-300 bg-red-50 px-3 py-2 min-h-[44px] text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-700 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/50"
              >
                削除
              </button>
              <button
                type="button"
                onClick={() => setSelectedSeatId(null)}
                className="text-[11px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                選択解除
              </button>
            </div>
          </div>
        );
      })() : (
        <p className="text-[11px] text-zinc-500 dark:text-zinc-450">椅子・譜面台・指揮台をクリックして選択してください</p>
      )}
    </section>
  );
}

