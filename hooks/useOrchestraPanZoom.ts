"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { VIEWBOX, VIEWBOX_MIN_Y } from "@/lib/canvas-constants";
import { clampView, type ViewBounds, type ViewState } from "@/lib/canvas-geometry";

export type { ViewBounds, ViewState };

export interface UseOrchestraPanZoomOptions {
  viewBounds?: ViewBounds;
  /** false のときホイール・ピンチ・ズームボタンを無効化（例: ホール図面編集中） */
  interactionEnabled?: boolean;
}

/**
 * キャンバスのパン／ズーム／ピンチ。
 * ステージ bounds 付き clampView を使う（旧 useViewBoxPanZoom の簡易版とは別）。
 */
export function useOrchestraPanZoom(
  svgRef: React.RefObject<SVGSVGElement | null>,
  options: UseOrchestraPanZoomOptions = {}
) {
  const { viewBounds, interactionEnabled = true } = options;

  const [viewState, setViewState] = useState<ViewState>(() =>
    clampView(0, VIEWBOX_MIN_Y, VIEWBOX.width, VIEWBOX.height, viewBounds)
  );
  const viewStateRef = useRef(viewState);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{
    startSvgX: number;
    startSvgY: number;
    viewX: number;
    viewY: number;
  } | null>(null);
  const pinchRef = useRef<{
    initialDistance: number;
    initialView: ViewState;
  } | null>(null);

  useEffect(() => {
    viewStateRef.current = viewState;
  }, [viewState]);

  // viewBounds が変わったら現在の view を再クランプ
  useEffect(() => {
    setViewState((prev) =>
      clampView(prev.viewX, prev.viewY, prev.viewW, prev.viewH, viewBounds)
    );
  }, [viewBounds]);

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (!interactionEnabled) return;
      e.preventDefault();
      setViewState((prev) => {
        viewStateRef.current = prev;
        const factor = e.deltaY > 0 ? 1.1 : 1 / 1.1;
        const newW = prev.viewW * factor;
        const clampedNewW = Math.max(26, newW);
        const clampedNewH = clampedNewW * (VIEWBOX.height / VIEWBOX.width);
        const centerX = prev.viewX + prev.viewW / 2;
        const centerY = prev.viewY + prev.viewH / 2;
        const newX = centerX - clampedNewW / 2;
        const newY = centerY - clampedNewH / 2;
        return clampView(newX, newY, clampedNewW, clampedNewH, viewBounds);
      });
    },
    [interactionEnabled, viewBounds]
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.addEventListener("wheel", handleWheel, { passive: false });
    return () => svg.removeEventListener("wheel", handleWheel);
  }, [svgRef, handleWheel]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (!interactionEnabled || e.touches.length !== 2) return;
      e.preventDefault();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY) || 1;
      pinchRef.current = {
        initialDistance: dist,
        initialView: { ...viewStateRef.current },
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!interactionEnabled || !pinchRef.current || e.touches.length !== 2) return;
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
      setViewState(clampView(newX, newY, clampedNewW, clampedNewH, viewBounds));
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
  }, [svgRef, interactionEnabled, viewBounds]);

  const zoomByFactor = useCallback(
    (factor: number) => {
      if (!interactionEnabled) return;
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
    [interactionEnabled, viewBounds]
  );

  const applyPanDelta = useCallback(
    (svgPtX: number, svgPtY: number) => {
      const pan = panStartRef.current;
      if (!pan) return;
      const dx = svgPtX - pan.startSvgX;
      const dy = svgPtY - pan.startSvgY;
      const originX = pan.viewX;
      const originY = pan.viewY;
      setViewState((prev) =>
        clampView(originX - dx, originY - dy, prev.viewW, prev.viewH, viewBounds)
      );
    },
    [viewBounds]
  );

  const beginPan = useCallback((svgPtX: number, svgPtY: number, current: ViewState) => {
    setIsPanning(true);
    panStartRef.current = {
      startSvgX: svgPtX,
      startSvgY: svgPtY,
      viewX: current.viewX,
      viewY: current.viewY,
    };
  }, []);

  const endPan = useCallback(() => {
    setIsPanning(false);
    panStartRef.current = null;
  }, []);

  return {
    viewState,
    setViewState,
    viewStateRef,
    isPanning,
    setIsPanning,
    panStartRef,
    beginPan,
    endPan,
    applyPanDelta,
    zoomByFactor,
  };
}
