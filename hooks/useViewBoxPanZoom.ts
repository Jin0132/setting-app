"use client";

import { useRef, useState, useCallback } from "react";

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_VIEW_BOX: ViewBox = {
  x: 0,
  y: -25,
  width: 100,
  height: 120,
};

const MIN_ZOOM = 0.05;
const MAX_ZOOM = 20;

export interface UseViewBoxPanZoomOptions {
  /** true または (e) => true のとき 1本指でパン。false または (e) => false のとき 1本指ではパンしない（例: マウスのみパン = (e) => e.pointerType === "mouse"） */
  singlePointerPan?: boolean | ((e: React.PointerEvent) => boolean);
}

export function useViewBoxPanZoom(
  svgRef: React.RefObject<SVGSVGElement | null>,
  options?: UseViewBoxPanZoomOptions
) {
  const singlePointerPanOpt = options?.singlePointerPan ?? true;
  const singlePointerPan = typeof singlePointerPanOpt === "function"
    ? singlePointerPanOpt
    : () => singlePointerPanOpt;

  const [viewBox, setViewBox] = useState<ViewBox>({ ...DEFAULT_VIEW_BOX });

  const panRef = useRef<{
    startClientX: number;
    startClientY: number;
    startViewBox: ViewBox;
  } | null>(null);

  const pinchRef = useRef<{
    pointers: Map<number, { clientX: number; clientY: number }>;
    initialDistance: number;
    initialViewBox: ViewBox;
  } | null>(null);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!svgRef.current) return;
      svgRef.current.setPointerCapture(e.pointerId);

      if (!pinchRef.current) {
        pinchRef.current = {
          pointers: new Map(),
          initialDistance: 0,
          initialViewBox: { ...viewBox },
        };
      }
      pinchRef.current.pointers.set(e.pointerId, {
        clientX: e.clientX,
        clientY: e.clientY,
      });

      const pointers = pinchRef.current.pointers;

      if (pointers.size === 1 && singlePointerPan(e)) {
        panRef.current = {
          startClientX: e.clientX,
          startClientY: e.clientY,
          startViewBox: { ...viewBox },
        };
      } else if (pointers.size === 2) {
        const [p1, p2] = Array.from(pointers.values());
        const dx = p2.clientX - p1.clientX;
        const dy = p2.clientY - p1.clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        pinchRef.current.initialDistance = dist || 1;
        pinchRef.current.initialViewBox = { ...viewBox };
        panRef.current = null;
      }
    },
    [viewBox, svgRef]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg) return;

      const pinch = pinchRef.current;
      if (pinch && pinch.pointers.has(e.pointerId)) {
        pinch.pointers.set(e.pointerId, {
          clientX: e.clientX,
          clientY: e.clientY,
        });
      }

      const rect = svg.getBoundingClientRect();

      if (pinch && pinch.pointers.size >= 2 && pinch.initialDistance > 0) {
        const [p1, p2] = Array.from(pinch.pointers.values());
        const dx = p2.clientX - p1.clientX;
        const dy = p2.clientY - p1.clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (!dist) return;

        let scale = pinch.initialDistance / dist;
        scale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));

        const iv = pinch.initialViewBox;
        const newWidth = iv.width * scale;
        const newHeight = iv.height * scale;
        const centerX = iv.x + iv.width / 2;
        const centerY = iv.y + iv.height / 2;

        setViewBox({
          x: centerX - newWidth / 2,
          y: centerY - newHeight / 2,
          width: newWidth,
          height: newHeight,
        });
        return;
      }

      const pan = panRef.current;
      if (pan) {
        const dxClient = e.clientX - pan.startClientX;
        const dyClient = e.clientY - pan.startClientY;
        const scaleX = pan.startViewBox.width / rect.width;
        const scaleY = pan.startViewBox.height / rect.height;
        setViewBox({
          x: pan.startViewBox.x - dxClient * scaleX,
          y: pan.startViewBox.y - dyClient * scaleY,
          width: pan.startViewBox.width,
          height: pan.startViewBox.height,
        });
      }
    },
    [svgRef]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (svgRef.current) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    const pinch = pinchRef.current;
    if (pinch) {
      pinch.pointers.delete(e.pointerId);
      if (pinch.pointers.size < 2) {
        pinchRef.current = null;
      }
    }
    panRef.current = null;
  }, [svgRef]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<SVGSVGElement>) => {
      e.preventDefault();
      e.stopPropagation();

      const { x, y, width, height } = viewBox;
      const zoomFactor = e.deltaY < 0 ? 0.9 : 1.1;

      let newWidth = width * zoomFactor;
      let newHeight = height * zoomFactor;

      const MIN_HEIGHT = 120 * 0.25;
      const MAX_HEIGHT = 120 * 8;
      if (newHeight < MIN_HEIGHT) {
        newHeight = MIN_HEIGHT;
        newWidth = (MIN_HEIGHT / height) * width;
      } else if (newHeight > MAX_HEIGHT) {
        newHeight = MAX_HEIGHT;
        newWidth = (MAX_HEIGHT / height) * width;
      }

      const svg = svgRef.current;
      if (!svg) {
        setViewBox({
          x: x + (width - newWidth) / 2,
          y: y + (height - newHeight) / 2,
          width: newWidth,
          height: newHeight,
        });
        return;
      }
      const rect = svg.getBoundingClientRect();
      const offsetX = ((e.clientX - rect.left) / rect.width) * width;
      const offsetY = ((e.clientY - rect.top) / rect.height) * height;
      const newX = x + offsetX - (offsetX * newWidth) / width;
      const newY = y + offsetY - (offsetY * newHeight) / height;

      setViewBox({ x: newX, y: newY, width: newWidth, height: newHeight });
    },
    [viewBox, svgRef]
  );

  return {
    viewBox,
    setViewBox,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWheel,
  };
}
