"use client";

import { useRef, useState, useCallback } from "react";
import type { SeatConfig } from "@/lib/orchestra-config";
import type { ViewBox } from "./useViewBoxPanZoom";

export interface SelectionRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function useSeatSelection(
  svgRef: React.RefObject<SVGSVGElement | null>,
  viewBox: ViewBox,
  seats: SeatConfig[]
) {
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [selectionRect, setSelectionRect] = useState<SelectionRect | null>(null);
  const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
  const selectionRectRef = useRef<SelectionRect | null>(null);

  const startRangeSelection = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());
      const r = { x1: svgPt.x, y1: svgPt.y, x2: svgPt.x, y2: svgPt.y };
      selectionStartRef.current = { x: svgPt.x, y: svgPt.y };
      selectionRectRef.current = r;
      setSelectionRect(r);
    },
    [svgRef]
  );

  const updateRangeSelection = useCallback(
    (clientX: number, clientY: number) => {
      const start = selectionStartRef.current;
      const svg = svgRef.current;
      if (!start || !svg) return;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());
      const r = { x1: start.x, y1: start.y, x2: svgPt.x, y2: svgPt.y };
      selectionRectRef.current = r;
      setSelectionRect(r);
    },
    [svgRef]
  );

  const endRangeSelection = useCallback(
    (_currentRect?: SelectionRect | null) => {
      const rect = _currentRect ?? selectionRectRef.current;
      selectionStartRef.current = null;
      selectionRectRef.current = null;
      setSelectionRect(null);
      if (!rect) return;

      const minX = Math.min(rect.x1, rect.x2);
      const maxX = Math.max(rect.x1, rect.x2);
      const minY = Math.min(rect.y1, rect.y2);
      const maxY = Math.max(rect.y1, rect.y2);

      const ids = seats
        .filter((s) => {
          if (typeof s.id === "string" && s.id.startsWith("auto-stand-")) return false;
          return s.x >= minX && s.x <= maxX && s.y >= minY && s.y <= maxY;
        })
        .map((s) => s.id);

      setSelectedSeatIds(ids);
    },
    [seats]
  );

  const cancelRangeSelection = useCallback(() => {
    selectionStartRef.current = null;
    selectionRectRef.current = null;
    setSelectionRect(null);
  }, []);

  /** 席クリック時の選択更新: 単一選択 or 追加/トグル */
  const updateSelectionOnSeatClick = useCallback(
    (seatId: string, isMultiKey: boolean): string[] => {
      if (isMultiKey) {
        return selectedSeatIds.includes(seatId)
          ? selectedSeatIds.filter((id) => id !== seatId)
          : [...selectedSeatIds, seatId];
      }
      if (selectedSeatIds.length > 0 && selectedSeatIds.includes(seatId)) {
        return selectedSeatIds;
      }
      return [seatId];
    },
    [selectedSeatIds]
  );

  const clearSelection = useCallback(() => {
    setSelectedSeatIds([]);
  }, []);

  return {
    selectedSeatIds,
    setSelectedSeatIds,
    selectionRect,
    startRangeSelection,
    updateRangeSelection,
    endRangeSelection,
    cancelRangeSelection,
    updateSelectionOnSeatClick,
    clearSelection,
  };
}
