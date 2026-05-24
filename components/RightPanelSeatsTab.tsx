"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { OrchestraConfig, StringRadiiConfig, WindLinesConfig } from "@/lib/orchestra-config";
import { getWindLinesY } from "@/lib/orchestra-config";
import { CONDUCTOR_DEFAULT } from "@/lib/canvas-constants";
import {
  build6type2TemplateSeats,
  build6type2TemplateSeatsAntiphonal,
  build6type2TemplateStands,
  buildWindsLayerSeats,
  buildWindsLayerStands,
  buildTimpaniLayerSeats,
} from "@/components/Templates";

interface PartGroup {
  title: string;
  labels: readonly string[];
  buttonClass: string;
}

interface RightPanelSeatsTabProps {
  config: OrchestraConfig;
  stringRadii: StringRadiiConfig;
  windLines: WindLinesConfig;
  partGroups: PartGroup[];
  addSeat: (label: string) => void;
  updateConfig: (patch: Partial<OrchestraConfig>) => void;
}

export default function RightPanelSeatsTab({
  config,
  stringRadii,
  windLines,
  partGroups,
  addSeat,
  updateConfig,
}: RightPanelSeatsTabProps) {
  const [isTemplateOpen, setIsTemplateOpen] = useState(true);

  return (
    <section>
      {config.conductor == null && (
        <div className="mb-4">
          <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">指揮台</h3>
          <button
            type="button"
            onClick={() => updateConfig({ conductor: { ...CONDUCTOR_DEFAULT } })}
            className="w-full rounded-lg border-2 border-violet-400 bg-violet-50 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-100 dark:border-violet-600 dark:bg-violet-950/60 dark:text-violet-200 dark:hover:bg-violet-900/60"
          >
            指揮台を追加
          </button>
        </div>
      )}
      <div className="mb-4 space-y-2">
        <button
          type="button"
          onClick={() => setIsTemplateOpen((v) => !v)}
          className="w-full flex items-center justify-between rounded border border-zinc-200 dark:border-zinc-700 bg-white/60 dark:bg-zinc-800/40 px-2 py-1.5"
        >
          <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400">テンプレート</h3>
          <ChevronDown
            className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${isTemplateOpen ? "rotate-180" : ""}`}
          />
        </button>
        {isTemplateOpen && (
          <>
        <button
          type="button"
          onClick={() => {
            if (
              typeof window !== "undefined" &&
              !window.confirm("テンプレで配置されている弦楽器の椅子と譜面台がすべてリセットされます。よろしいですか？")
            )
              return;
            const templateSeats = build6type2TemplateSeats(stringRadii);
            const templateStands = build6type2TemplateStands(stringRadii, "straight");
            const preserved = config.seats.filter((s) => {
              if (s.seatNumber != null && s.seatNumber >= 1 && s.seatNumber <= 18) return false;
              if (s.type === "stand") {
                const id = typeof s.id === "string" ? s.id : "";
                return id.startsWith("stand-wind-") || id.startsWith("timpani-");
              }
              if (
                s.seatNumber == null &&
                (s.partName == null || s.partName === "") &&
                (s.playerName == null || s.playerName === "")
              ) {
                return false;
              }
              return true;
            });
            updateConfig({
              seats: [...preserved, ...templateSeats, ...templateStands],
              stringRadii: { ...stringRadii, count: Math.max(3, stringRadii.count) },
              stringLayoutType: "straight",
              meta: { ...config.meta, standsUnlinked: true },
            });
          }}
          className="w-full rounded-lg border-2 border-indigo-400 bg-indigo-50 py-2.5 text-sm font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
        >
          6型ストレート
        </button>
        <button
          type="button"
          onClick={() => {
            if (
              typeof window !== "undefined" &&
              !window.confirm("テンプレで配置されている弦楽器の椅子と譜面台がすべてリセットされます。よろしいですか？")
            )
              return;
            const templateSeats = build6type2TemplateSeatsAntiphonal(stringRadii);
            const templateStands = build6type2TemplateStands(stringRadii, "facing");
            const preserved = config.seats.filter((s) => {
              if (s.seatNumber != null && s.seatNumber >= 1 && s.seatNumber <= 18) return false;
              if (s.type === "stand") {
                const id = typeof s.id === "string" ? s.id : "";
                return id.startsWith("stand-wind-") || id.startsWith("timpani-");
              }
              if (
                s.seatNumber == null &&
                (s.partName == null || s.partName === "") &&
                (s.playerName == null || s.playerName === "")
              ) {
                return false;
              }
              return true;
            });
            updateConfig({
              seats: [...preserved, ...templateSeats, ...templateStands],
              stringRadii: { ...stringRadii, count: Math.max(3, stringRadii.count) },
              stringLayoutType: "facing",
              meta: { ...config.meta, standsUnlinked: true },
            });
          }}
          className="w-full rounded-lg border-2 border-emerald-400 bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
        >
          6型対向配置
        </button>
        <button
          type="button"
          onClick={() => {
            const enabled = config.meta?.showWindsLayer ?? false;
            if (!enabled) {
              const guides = getWindLinesY(windLines);
              const layerSeats = buildWindsLayerSeats(guides);
              const layerStands = buildWindsLayerStands(guides);
              updateConfig({
                seats: [
                  ...config.seats.filter(
                    (s) =>
                      typeof s.id !== "string" ||
                      (!s.id.startsWith("wind-") && !s.id.startsWith("stand-wind-"))
                  ),
                  ...layerSeats,
                  ...layerStands,
                ],
                meta: { ...config.meta, showWindsLayer: true, standsUnlinked: true },
              });
            } else {
              updateConfig({
                seats: config.seats.filter(
                  (s) =>
                    typeof s.id !== "string" ||
                    (!s.id.startsWith("wind-") && !s.id.startsWith("stand-wind-"))
                ),
                meta: { ...config.meta, showWindsLayer: false },
              });
            }
          }}
          className="w-full rounded-lg border border-sky-400 bg-sky-50 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200 dark:hover:bg-sky-900/60"
        >
          2管2列
        </button>
        <button
          type="button"
          onClick={() => {
            const enabled = config.meta?.showTimpaniLayer ?? false;
            const count = Math.min(5, Math.max(1, config.meta?.timpaniCount ?? 1));
            if (!enabled) {
              const layerSeats = buildTimpaniLayerSeats(count);
              updateConfig({
                seats: [...config.seats.filter((s) => typeof s.id !== "string" || !s.id.startsWith("timpani-")), ...layerSeats],
                meta: { ...config.meta, showTimpaniLayer: true, timpaniCount: count },
              });
            } else {
              updateConfig({
                seats: config.seats.filter(
                  (s) => typeof s.id !== "string" || !s.id.startsWith("timpani-")
                ),
                meta: { ...config.meta, showTimpaniLayer: false },
              });
            }
          }}
          className="w-full rounded-lg border border-amber-500 bg-amber-50 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
        >
          ティンパニセット
        </button>
        {config.meta?.showTimpaniLayer && (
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
        <p className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-450">
          弦テンプレは既存をクリア、2管2列/ティンパニはトグルで追加・削除します
        </p>
          </>
        )}
      </div>
      <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">椅子を追加</h3>
      <p className="text-[11px] text-zinc-500 dark:text-zinc-450 mb-3">パートをクリックでキャンバスに追加</p>
      <div className="space-y-4">
        {partGroups.map((group) => (
          <div key={group.title}>
            <h4 className="text-[11px] font-medium text-zinc-500 dark:text-zinc-450 mb-1.5">{group.title}</h4>
            <div className="flex flex-wrap gap-1.5">
              {group.labels.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => addSeat(label)}
                  className={`px-2 py-1 rounded border text-xs font-medium ${group.buttonClass}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

