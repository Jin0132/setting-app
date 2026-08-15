"use client";

/**
 * @deprecated ステージ bounds 付きのパン／ズームは `useOrchestraPanZoom` を使う。
 * このファイルは後方互換のための薄い再エクスポートのみ。
 */
export type { ViewBounds, ViewState as ViewBox } from "@/hooks/useOrchestraPanZoom";
export { useOrchestraPanZoom as useViewBoxPanZoom } from "@/hooks/useOrchestraPanZoom";
