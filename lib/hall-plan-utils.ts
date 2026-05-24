"use client";

import type { OrchestraConfig } from "@/lib/orchestra-config";

type HallPlan = NonNullable<NonNullable<OrchestraConfig["meta"]>["hallPlan"]>;

async function fileToDataUrl(file: File): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("file-read-failed"));
    reader.readAsDataURL(file);
  });
}

async function pdfToPngDataUrl(file: File): Promise<string> {
  const pdfjsLib = await import("pdfjs-dist");
  const workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  if (pdfjsLib.GlobalWorkerOptions.workerSrc !== workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
  }
  const data = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas-context-unavailable");
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas.toDataURL("image/png");
}

export async function fileToHallPlan(file: File): Promise<HallPlan | null> {
  if (!file) return null;
  const mime = file.type || "";
  const isPdf = mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (isPdf) {
    const dataUrl = await pdfToPngDataUrl(file);
    return {
      dataUrl,
      name: file.name,
      mimeType: "application/pdf",
      sourceType: "pdf",
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      opacity: 0.55,
    };
  }
  const dataUrl = await fileToDataUrl(file);
  if (!dataUrl.startsWith("data:")) return null;
  return {
    dataUrl,
    name: file.name,
    mimeType: mime || undefined,
    sourceType: "image",
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    opacity: 0.55,
  };
}

