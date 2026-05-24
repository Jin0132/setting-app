"use client";

import { useRef, useState, useCallback } from "react";
import type { SeatConfig } from "@/lib/orchestra-config";

const LONG_PRESS_MS = 500;
const MOVE_THRESHOLD_SQ = 100; // 10px 以上動いたら長押しキャンセル

export interface LongPressTooltipState {
  seatId: string;
  text: string;
  x: number;
  y: number;
}

export function useLongPressTooltip() {
  const [tooltip, setTooltip] = useState<LongPressTooltipState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<{
    seatId: string;
    text: string;
    clientX: number;
    clientY: number;
  } | null>(null);
  const firedRef = useRef(false);

  const getSeatTitleText = useCallback((seat: SeatConfig) => {
    const isStand = seat.type === "stand";
    const isTimpaniChair = !isStand && seat.id === "timpani-1";
    if (seat.type === "timpani-drum")
      return `ティンパニ (${seat.id})\nX=${seat.x.toFixed(1)} Y=${seat.y.toFixed(1)}`;
    if (isStand)
      return `譜面台 (${seat.id})\nX=${seat.x.toFixed(1)} Y=${seat.y.toFixed(1)}`;
    if (isTimpaniChair)
      return `ティンパニ椅子 (${seat.id})\nX=${seat.x.toFixed(1)} Y=${seat.y.toFixed(1)}`;
    return `椅子 (${seat.id})\nX=${seat.x.toFixed(1)} Y=${seat.y.toFixed(1)}`;
  }, []);

  const startLongPress = useCallback(
    (seat: SeatConfig, clientX: number, clientY: number) => {
      firedRef.current = false;
      const text = getSeatTitleText(seat);
      pendingRef.current = { seatId: seat.id, text, clientX, clientY };
      timerRef.current = setTimeout(() => {
        if (!pendingRef.current) return;
        setTooltip({
          seatId: seat.id,
          text: pendingRef.current.text,
          x: pendingRef.current.clientX,
          y: pendingRef.current.clientY,
        });
        timerRef.current = null;
        pendingRef.current = null;
        firedRef.current = true;
      }, LONG_PRESS_MS);
    },
    [getSeatTitleText]
  );

  const cancelLongPress = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
    firedRef.current = false;
  }, []);

  /** 指が動いたとき: 長押し待ちならキャンセル、表示中なら解除してドラッグに移行するか判定 */
  const onMove = useCallback(
    (clientX: number, clientY: number): { switchedToDrag: boolean } => {
      const pending = pendingRef.current;
      if (pending) {
        const dx = clientX - pending.clientX;
        const dy = clientY - pending.clientY;
        if (dx * dx + dy * dy > MOVE_THRESHOLD_SQ) {
          if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          pendingRef.current = null;
        }
      }
      if (firedRef.current) {
        setTooltip(null);
        firedRef.current = false;
        return { switchedToDrag: true };
      }
      return { switchedToDrag: false };
    },
    []
  );

  const onUp = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
    firedRef.current = false;
    setTooltip(null);
  }, []);

  return {
    longPressTooltip: tooltip,
    getSeatTitleText,
    startLongPress,
    cancelLongPress,
    onMove,
    onUp,
    isLongPressFired: () => firedRef.current,
  };
}
