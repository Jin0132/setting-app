"use client";

import { useRef } from "react";
import type { OrchestraConfig } from "@/lib/orchestra-config";
import { fileToHallPlan } from "@/lib/hall-plan-utils";

interface RightPanelPlanTabProps {
  config: OrchestraConfig;
  updateConfig: (patch: Partial<OrchestraConfig>) => void;
}

export default function RightPanelPlanTab({ config, updateConfig }: RightPanelPlanTabProps) {
  const hallPlanInputRef = useRef<HTMLInputElement | null>(null);

  const handleHallPlanFile = async (file: File | null) => {
    if (!file) return;
    const next = await fileToHallPlan(file);
    if (!next) return;
    updateConfig({ meta: { ...config.meta, hallPlan: next } });
  };

  return (
    <section className="space-y-3">
      <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">図面</h3>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={config.meta?.hallPlanEditEnabled ?? false}
          onChange={(e) =>
            updateConfig({
              meta: { ...config.meta, hallPlanEditEnabled: e.target.checked },
            })
          }
          className="rounded"
        />
        <span className="text-xs">図面を編集する（他の要素はグレー・操作不可）</span>
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => hallPlanInputRef.current?.click()}
          className="rounded border border-zinc-300 px-2 py-1 text-[11px] hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800"
        >
          図面を取り込み
        </button>
        {config.meta?.hallPlan?.name ? (
          <span className="text-[10px] text-zinc-500 truncate">読込済み: {config.meta.hallPlan.name}</span>
        ) : (
          <span className="text-[10px] text-zinc-400">未取り込み</span>
        )}
        {config.meta?.hallPlan ? (
          <button
            type="button"
            onClick={() =>
              updateConfig({
                meta: { ...config.meta, hallPlan: undefined, hallPlanEditEnabled: false },
              })
            }
            className="rounded border border-red-300 px-2 py-1 text-[10px] text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-400"
          >
            解除
          </button>
        ) : null}
        <input
          ref={hallPlanInputRef}
          type="file"
          accept="image/*,.svg,image/svg+xml,application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            void handleHallPlanFile(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
      </div>
      {config.meta?.hallPlan ? (
        <div className="rounded border border-zinc-200 dark:border-zinc-700 p-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px]">透明度</span>
            <input
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={config.meta.hallPlan.opacity ?? 0.55}
              onChange={(e) =>
                updateConfig({
                  meta: {
                    ...config.meta,
                    hallPlan: {
                      ...config.meta!.hallPlan!,
                      opacity: Math.max(0, Math.min(1, Number(e.target.value))),
                    },
                  },
                })
              }
              className="w-16 rounded border border-zinc-300 px-1 py-0.5 text-[11px] dark:border-zinc-600 dark:bg-zinc-800"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px]">拡大率</span>
            <input
              type="number"
              min={0.1}
              max={5}
              step={0.1}
              value={config.meta.hallPlan.scale ?? 1}
              onChange={(e) =>
                updateConfig({
                  meta: {
                    ...config.meta,
                    hallPlan: {
                      ...config.meta!.hallPlan!,
                      scale: Math.max(0.1, Math.min(5, Number(e.target.value))),
                    },
                  },
                })
              }
              className="w-16 rounded border border-zinc-300 px-1 py-0.5 text-[11px] dark:border-zinc-600 dark:bg-zinc-800"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px]">Xオフセット</span>
            <input
              type="number"
              step={0.5}
              value={config.meta.hallPlan.offsetX ?? 0}
              onChange={(e) =>
                updateConfig({
                  meta: {
                    ...config.meta,
                    hallPlan: {
                      ...config.meta!.hallPlan!,
                      offsetX: Number(e.target.value) || 0,
                    },
                  },
                })
              }
              className="w-16 rounded border border-zinc-300 px-1 py-0.5 text-[11px] dark:border-zinc-600 dark:bg-zinc-800"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px]">Yオフセット</span>
            <input
              type="number"
              step={0.5}
              value={config.meta.hallPlan.offsetY ?? 0}
              onChange={(e) =>
                updateConfig({
                  meta: {
                    ...config.meta,
                    hallPlan: {
                      ...config.meta!.hallPlan!,
                      offsetY: Number(e.target.value) || 0,
                    },
                  },
                })
              }
              className="w-16 rounded border border-zinc-300 px-1 py-0.5 text-[11px] dark:border-zinc-600 dark:bg-zinc-800"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

