"use client";

import type { OrchestraConfig, StringRadiiConfig, WindLinesConfig, StageConfig } from "@/lib/orchestra-config";

interface RightPanelSettingsTabProps {
  config: OrchestraConfig;
  stageConfig: StageConfig;
  stringRadii: StringRadiiConfig;
  windLines: WindLinesConfig;
  windLinesY: number[];
  arcRadii: number[];
  clipBoundaryY: number;
  showPartLabels: boolean;
  updateConfig: (patch: Partial<OrchestraConfig>) => void;
}

export default function RightPanelSettingsTab({
  config,
  stageConfig,
  stringRadii,
  windLines,
  windLinesY,
  arcRadii,
  clipBoundaryY,
  showPartLabels,
  updateConfig,
}: RightPanelSettingsTabProps) {
  return (
    <>
      <section className="mb-4">
        <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">表示</h3>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={showPartLabels}
            onChange={(e) => updateConfig({ showPartLabels: e.target.checked })}
            className="rounded"
          />
          <span className="text-xs">パート名を表示</span>
        </label>
        <label className="mt-2 flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.meta?.snapToGuidesEnabled ?? true}
            onChange={(e) =>
              updateConfig({
                meta: { ...config.meta, snapToGuidesEnabled: e.target.checked },
              })
            }
            className="rounded"
          />
          <span className="text-xs">スナップを有効にする（弦・管ガイドおよび指揮台の x=50 吸着）</span>
        </label>
      </section>

      <section className="mb-4">
        <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">ステージ・ひな壇</h3>
        <p className="text-[10px] text-zinc-500 dark:text-zinc-450 mb-2">
          外枠は指揮台(50,83)中心。ひな壇はy・幅・高さで矩形を描画します。
        </p>
        <label className="mb-2 flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.meta?.stageBoundsEnabled ?? true}
            onChange={(e) =>
              updateConfig({
                meta: { ...config.meta, stageBoundsEnabled: e.target.checked },
              })
            }
            className="rounded"
          />
          <span className="text-xs">ステージ枠を使う（範囲外判定・赤表示・可動範囲制限）</span>
        </label>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs">外枠 幅</span>
            <input
              type="number"
              min={1}
              value={stageConfig.width}
              onChange={(e) =>
                updateConfig({
                  stageConfig: { ...stageConfig, width: Number(e.target.value) || 90 },
                })
              }
              className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs">外枠 奥行き</span>
            <input
              type="number"
              min={1}
              value={stageConfig.depth}
              onChange={(e) =>
                updateConfig({
                  stageConfig: { ...stageConfig, depth: Number(e.target.value) || 40 },
                })
              }
              className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs">外枠 手前Y</span>
            <input
              type="number"
              min={0}
              value={stageConfig.yOffset}
              onChange={(e) =>
                updateConfig({
                  stageConfig: { ...stageConfig, yOffset: Number(e.target.value) ?? 85 },
                })
              }
              className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs">ひな壇</span>
              <button
                type="button"
                onClick={() =>
                  updateConfig({
                    stageConfig: {
                      ...stageConfig,
                      risers: [
                        ...(stageConfig.risers ?? []),
                        { y: 30, width: 80, height: 12, label: `${(stageConfig.risers?.length ?? 0) + 1}st Riser` },
                      ],
                    },
                  })
                }
                className="text-[11px] rounded border border-zinc-300 dark:border-zinc-600 px-2 py-0.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                追加
              </button>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {(stageConfig.risers ?? []).map((r, idx) => (
                <div
                  key={idx}
                  className="rounded border border-zinc-200 dark:border-zinc-600 p-2 space-y-1.5 bg-zinc-50/50 dark:bg-zinc-800/30"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      {r.label ?? `${idx + 1}st Riser`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({
                          stageConfig: {
                            ...stageConfig,
                            risers: (stageConfig.risers ?? []).filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-[10px] text-red-600 hover:text-red-700 dark:text-red-400"
                    >
                      削除
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                    <label className="flex items-center justify-between gap-1">
                      <span className="text-[10px]">y</span>
                      <input
                        type="number"
                        value={r.y}
                        onChange={(e) => {
                          const next = [...(stageConfig.risers ?? [])];
                          next[idx] = { ...r, y: Number(e.target.value) };
                          updateConfig({ stageConfig: { ...stageConfig, risers: next } });
                        }}
                        className="w-12 rounded border border-zinc-300 px-1 py-0.5 text-[10px] dark:border-zinc-600 dark:bg-zinc-800"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1">
                      <span className="text-[10px]">幅</span>
                      <input
                        type="number"
                        min={10}
                        value={r.width}
                        onChange={(e) => {
                          const next = [...(stageConfig.risers ?? [])];
                          next[idx] = { ...r, width: Number(e.target.value) || 80 };
                          updateConfig({ stageConfig: { ...stageConfig, risers: next } });
                        }}
                        className="w-12 rounded border border-zinc-300 px-1 py-0.5 text-[10px] dark:border-zinc-600 dark:bg-zinc-800"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1">
                      <span className="text-[10px]">高さ</span>
                      <input
                        type="number"
                        min={2}
                        value={r.height}
                        onChange={(e) => {
                          const next = [...(stageConfig.risers ?? [])];
                          next[idx] = { ...r, height: Number(e.target.value) || 12 };
                          updateConfig({ stageConfig: { ...stageConfig, risers: next } });
                        }}
                        className="w-12 rounded border border-zinc-300 px-1 py-0.5 text-[10px] dark:border-zinc-600 dark:bg-zinc-800"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1 col-span-2">
                      <span className="text-[10px]">ラベル</span>
                      <input
                        type="text"
                        value={r.label ?? ""}
                        onChange={(e) => {
                          const next = [...(stageConfig.risers ?? [])];
                          next[idx] = { ...r, label: e.target.value || undefined };
                          updateConfig({ stageConfig: { ...stageConfig, risers: next } });
                        }}
                        placeholder="1st Riser"
                        className="flex-1 min-w-0 rounded border border-zinc-300 px-1 py-0.5 text-[10px] dark:border-zinc-600 dark:bg-zinc-800"
                      />
                    </label>
                  </div>
                </div>
              ))}
              {(stageConfig.risers ?? []).length === 0 && (
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500">ひな壇は「追加」で登録</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mb-4">
        <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">弦楽器の間隔</h3>
        <div className="space-y-2">
          <label className="flex items-center justify-between gap-2">
            <span className="text-xs">1列目半径 r</span>
            <input
              type="number"
              min={5}
              max={50}
              value={stringRadii.firstR}
              onChange={(e) =>
                updateConfig({ stringRadii: { ...stringRadii, firstR: Number(e.target.value) || 25 } })
              }
              className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-xs">間隔</span>
            <input
              type="number"
              min={5}
              max={40}
              value={stringRadii.interval}
              onChange={(e) =>
                updateConfig({ stringRadii: { ...stringRadii, interval: Number(e.target.value) || 18 } })
              }
              className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-xs">列数（0〜5）</span>
            <input
              type="number"
              min={0}
              max={5}
              value={stringRadii.count}
              onChange={(e) => {
                const v = Math.max(0, Math.min(5, Number(e.target.value) ?? 0));
                updateConfig({ stringRadii: { ...stringRadii, count: v } });
              }}
              className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
            />
          </label>
          <p className="text-[10px] text-zinc-500">
            r = {arcRadii.length ? arcRadii.join(", ") : "（0列）"}（y=38でカット）
          </p>
        </div>
      </section>

      <section className="mb-4">
        <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">管楽器の座標</h3>
        <label className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs">列数（0〜3）</span>
          <input
            type="number"
            min={0}
            max={3}
            value={windLines.count ?? 3}
            onChange={(e) =>
              updateConfig({
                windLines: { ...windLines, count: Math.max(0, Math.min(3, Number(e.target.value) ?? 0)) },
              })
            }
            className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
          />
        </label>
        <label className="flex items-center gap-2 mb-2">
          <input
            type="checkbox"
            checked={windLines.equalSpacing ?? false}
            onChange={(e) =>
              updateConfig({
                windLines: {
                  ...windLines,
                  equalSpacing: e.target.checked,
                  equalStep: windLines.equalStep ?? 20,
                },
              })
            }
            className="rounded"
          />
          <span className="text-xs">等間隔</span>
        </label>
        {windLines.equalSpacing ? (
          <div className="space-y-2">
            <label className="flex items-center justify-between gap-2">
              <span className="text-xs">1列目 y</span>
              <input
                type="number"
                value={windLines.y1}
                onChange={(e) =>
                  updateConfig({
                    windLines: { ...windLines, y1: Number(e.target.value), equalStep: windLines.equalStep ?? 20 },
                  })
                }
                className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-xs">間隔</span>
              <input
                type="number"
                value={windLines.equalStep ?? 20}
                onChange={(e) =>
                  updateConfig({
                    windLines: { ...windLines, equalStep: Number(e.target.value) || 20 },
                  })
                }
                className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
              />
            </label>
            <p className="text-[10px] text-zinc-500">y = {windLinesY.join(", ")}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {[
              { label: "1列目 y", key: "y1" as const },
              { label: "2列目 y", key: "y2" as const },
              { label: "3列目 y", key: "y3" as const },
            ].map(({ label, key }) => (
              <label key={label} className="flex items-center justify-between gap-2">
                <span className="text-xs">{label}</span>
                <input
                  type="number"
                  value={windLines[key]}
                  onChange={(e) =>
                    updateConfig({ windLines: { ...windLines, [key]: Number(e.target.value) } as WindLinesConfig })
                  }
                  className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
                />
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="mb-4">
        <h3 className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">スマート・クリッピング</h3>
        <label className="flex items-center justify-between gap-2">
          <span className="text-xs">管楽器1列目 y</span>
          <input
            type="number"
            value={clipBoundaryY}
            onChange={(e) => updateConfig({ clipBoundaryY: Number(e.target.value) })}
            className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-800"
          />
        </label>
      </section>
    </>
  );
}

