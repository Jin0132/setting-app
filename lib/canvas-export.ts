/**
 * SVG キャンバスの PNG / SVG / PDF 書き出し
 */

export type ExportBounds = {
  exportMinX: number;
  exportMinY: number;
  exportW: number;
  exportH: number;
};

export type ExportMeta = {
  title?: string;
  updatedAt?: string;
};

function downloadBaseName(meta: ExportMeta): { baseName: string; datePart: string } {
  const baseName =
    (meta.title ?? "").trim().replace(/[/\\?%*:|"]/g, "_") || "orchestra";
  const datePart = meta.updatedAt?.slice(0, 10) ?? "export";
  return { baseName, datePart };
}

function cloneSvgForExport(
  svg: SVGSVGElement,
  bounds: ExportBounds,
  widthPx: number,
  heightPx: number
): SVGElement {
  const clone = svg.cloneNode(true) as SVGElement;
  clone.setAttribute(
    "viewBox",
    `${bounds.exportMinX} ${bounds.exportMinY} ${bounds.exportW} ${bounds.exportH}`
  );
  clone.removeAttribute("style");
  clone.setAttribute("width", String(widthPx));
  clone.setAttribute("height", String(heightPx));
  return clone;
}

export function exportCanvasPng(
  svg: SVGSVGElement,
  bounds: ExportBounds,
  meta: ExportMeta
): void {
  const outPxW = 4000;
  const outPxH = Math.max(1, Math.round((outPxW / bounds.exportW) * bounds.exportH));
  const clone = cloneSvgForExport(svg, bounds, outPxW, outPxH);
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
      const { baseName, datePart } = downloadBaseName(meta);
      a.download = `${baseName}-${datePart}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

export function exportCanvasSvg(
  svg: SVGSVGElement,
  bounds: ExportBounds,
  meta: ExportMeta
): void {
  const clone = cloneSvgForExport(
    svg,
    bounds,
    Math.round(bounds.exportW * 100),
    Math.round(bounds.exportH * 100)
  );
  const svgData = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const { baseName, datePart } = downloadBaseName(meta);
  a.download = `${baseName}-${datePart}.svg`;
  a.href = url;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportCanvasPdf(
  svg: SVGSVGElement,
  bounds: ExportBounds,
  meta: ExportMeta
): Promise<void> {
  const outPxW = 3200;
  const outPxH = Math.max(1, Math.round((outPxW / bounds.exportW) * bounds.exportH));
  const clone = cloneSvgForExport(svg, bounds, outPxW, outPxH);
  const svgData = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = outPxW;
      canvas.height = outPxH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve();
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
      const { baseName, datePart } = downloadBaseName(meta);
      doc.save(`${baseName}-${datePart}.pdf`);
      URL.revokeObjectURL(url);
      resolve();
    };
    img.src = url;
  });
}
