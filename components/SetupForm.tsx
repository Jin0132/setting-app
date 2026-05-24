"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { OrchestraConfig } from "@/lib/orchestra-config";
import {
  saveOrchestraConfigToStorage,
  loadOrchestraConfigFromStorage,
  DEFAULT_STAGE_CONFIG,
  getStringRadiiList,
  getWindLinesY,
} from "@/lib/orchestra-config";
import RightPanelSettingsTab from "@/components/RightPanelSettingsTab";

interface SetupFormProps {
  onSubmit: (config: OrchestraConfig) => void;
  onBack?: () => void;
}

const DEFAULT_SETUP_CONFIG: OrchestraConfig = {
  stringRadii: { firstR: 25, interval: 18, count: 4 },
  windLines: { y1: 32, y2: 16, y3: 0, count: 3, equalSpacing: true, equalStep: 16 },
  stringLayoutType: "straight",
  clipBoundaryY: 30,
  seats: [],
  conductor: null,
  stageConfig: { ...DEFAULT_STAGE_CONFIG, risers: [...(DEFAULT_STAGE_CONFIG.risers ?? [])] },
  showPartLabels: true,
  meta: { updatedAt: new Date().toISOString(), snapToGuidesEnabled: true, stageBoundsEnabled: true },
};

export default function SetupForm({ onSubmit, onBack }: SetupFormProps) {
  const [draft, setDraft] = useState<OrchestraConfig>(DEFAULT_SETUP_CONFIG);

  useEffect(() => {
    const saved = loadOrchestraConfigFromStorage();
    if (!saved) return;
    setDraft({
      ...DEFAULT_SETUP_CONFIG,
      ...saved,
      stageConfig: saved.stageConfig ?? DEFAULT_SETUP_CONFIG.stageConfig,
      meta: {
        ...DEFAULT_SETUP_CONFIG.meta,
        ...saved.meta,
      },
    });
  }, []);

  const updateDraft = useCallback((patch: Partial<OrchestraConfig>) => {
    setDraft((prev) => {
      const patchMeta = (patch as Partial<OrchestraConfig> & { meta?: OrchestraConfig["meta"] }).meta;
      return {
        ...prev,
        ...patch,
        meta: {
          ...prev.meta,
          ...(patchMeta ?? {}),
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveOrchestraConfigToStorage(draft);
    onSubmit(draft);
  };

  const arcRadii = useMemo(() => getStringRadiiList(draft.stringRadii), [draft.stringRadii]);
  const windLinesY = useMemo(() => getWindLinesY(draft.windLines), [draft.windLines]);
  const showPartLabels = draft.showPartLabels !== false;
  const stageConfig = draft.stageConfig ?? DEFAULT_STAGE_CONFIG;

  return (
    <div className="flex h-full w-full items-center justify-center overflow-auto bg-zinc-100 p-4 dark:bg-zinc-900">
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-[600px] max-h-[85vh] flex-col rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-800"
      >
        {/* ヘッダー */}
        <div className="shrink-0 px-4 pt-4 pb-1">
          <h1 className="text-lg font-semibold text-zinc-800 dark:text-zinc-200">
            詳細設定
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            ガイド線の骨組みを決め、下部の「編集を開始する」でメイン画面へ進みます。
          </p>
        </div>

        {/* 設定タブと同一UI・同一挙動 */}
        <div className="max-h-[80vh] min-h-0 flex-1 overflow-y-auto px-4 py-2">
          <RightPanelSettingsTab
            config={draft}
            stageConfig={stageConfig}
            stringRadii={draft.stringRadii}
            windLines={draft.windLines}
            windLinesY={windLinesY}
            arcRadii={arcRadii}
            clipBoundaryY={draft.clipBoundaryY}
            showPartLabels={showPartLabels}
            updateConfig={updateDraft}
          />
        </div>

        {/* フッター固定 */}
        <div className="sticky bottom-0 shrink-0 border-t border-zinc-200 bg-white px-4 py-3 dark:border-zinc-700 dark:bg-zinc-800">
          <div className="flex gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-700"
              >
                戻る
              </button>
            )}
            <button
              type="submit"
              className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              編集を開始する
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
