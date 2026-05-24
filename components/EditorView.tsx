"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, Save, Download, Image, Undo2 } from "lucide-react";
import OrchestraCanvas from "@/components/OrchestraCanvas";
import { useOrchestraConfig } from "@/lib/OrchestraConfigContext";
import {
  saveOrchestraConfigToStorageList,
  updateOrchestraConfigInStorageList,
  saveOrchestraConfigAsNewToStorageList,
} from "@/lib/orchestra-config";
import type { OrchestraConfig, StoredOrchestraConfig } from "@/lib/orchestra-config";

function downloadConfigAsJson(config: OrchestraConfig) {
  const json = JSON.stringify(config, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const baseName = (config.meta?.title ?? "").trim().replace(/[/\\?%*:|"]/g, "_") || "orchestra-setting";
  a.download = `${baseName}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

interface EditorViewProps {
  onBack?: () => void;
  /** 既存ファイルを開いて編集中ならその ID。新規作成なら null */
  savedFileId?: string | null;
  onSavedFileIdChange?: (id: string | null) => void;
  onSavedConfigsChange?: (list: StoredOrchestraConfig[]) => void;
}

export default function EditorView({
  onBack,
  savedFileId = null,
  onSavedFileIdChange,
  onSavedConfigsChange,
}: EditorViewProps) {
  const { orchestraConfig, setOrchestraConfig } = useOrchestraConfig();
  const [savedMessage, setSavedMessage] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);
  const [showAppSaveSubMenu, setShowAppSaveSubMenu] = useState(false);
  const [showSaveAsModal, setShowSaveAsModal] = useState(false);
  const [saveAsName, setSaveAsName] = useState("");
  const [exportPngTrigger, setExportPngTrigger] = useState(0);
  const [exportSvgTrigger, setExportSvgTrigger] = useState(0);
  const [exportPdfTrigger, setExportPdfTrigger] = useState(0);
  const [undoStack, setUndoStack] = useState<OrchestraConfig[]>([]);
  const isUndoingRef = useRef(false);
  const saveMenuRef = useRef<HTMLDivElement | null>(null);

  const handleConfigChange = useCallback(
    (newConfig: OrchestraConfig) => {
      if (orchestraConfig && !isUndoingRef.current) {
        setUndoStack((prev) => [...prev.slice(-99), orchestraConfig]);
      }
      isUndoingRef.current = false;
      setOrchestraConfig(newConfig);
    },
    [orchestraConfig, setOrchestraConfig]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const last = next.pop();
      if (last) {
        isUndoingRef.current = true;
        setOrchestraConfig(last);
      }
      return next;
    });
  }, [setOrchestraConfig]);

  const showSavedMessage = useCallback(() => {
    setSavedMessage(true);
    setTimeout(() => setSavedMessage(false), 2000);
  }, []);

  const handleOverwriteSave = useCallback(() => {
    if (!orchestraConfig || savedFileId == null) return;
    const toSave = {
      ...orchestraConfig,
      meta: { ...orchestraConfig.meta, updatedAt: new Date().toISOString() },
    };
    const list = updateOrchestraConfigInStorageList(savedFileId, toSave);
    setOrchestraConfig(toSave);
    onSavedConfigsChange?.(list);
    setShowSaveMenu(false);
    setShowAppSaveSubMenu(false);
    showSavedMessage();
  }, [orchestraConfig, savedFileId, setOrchestraConfig, onSavedConfigsChange, showSavedMessage]);

  const handleSaveAsNew = useCallback((name: string) => {
    if (!orchestraConfig) return;
    const safeName = name.trim();
    if (safeName === "") return;
    const result = saveOrchestraConfigAsNewToStorageList(orchestraConfig, name);
    if (!result) return;
    const { list, stored } = result;
    setOrchestraConfig(stored.config);
    onSavedFileIdChange?.(stored.id);
    onSavedConfigsChange?.(list);
    showSavedMessage();
  }, [orchestraConfig, setOrchestraConfig, onSavedFileIdChange, onSavedConfigsChange, showSavedMessage]);

  // 保存メニューの外側クリックでメニューを閉じる
  useEffect(() => {
    if (!showSaveMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (!saveMenuRef.current) return;
      if (saveMenuRef.current.contains(e.target as Node)) return;
      setShowSaveMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showSaveMenu]);

  if (!orchestraConfig) return null;

  return (
    <div className="h-[100dvh] w-screen bg-white orchestra-canvas-root flex flex-col">
      <div className="relative z-20 flex items-center justify-between px-3 py-2 border-b border-zinc-200 bg-white">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100"
          >
            <ChevronLeft className="h-3 w-3" />
            戻る
          </button>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed"
            title="巻き戻し"
          >
            <Undo2 className="h-3 w-3" />
            巻き戻し
          </button>
          {savedMessage && (
            <span className="text-[11px] text-emerald-600">保存しました</span>
          )}
          <div className="relative" ref={saveMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowAppSaveSubMenu(false);
                setShowSaveMenu((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Save className="h-3 w-3" />
              保存
            </button>
            {showSaveMenu && orchestraConfig && (
              <div className="absolute right-0 top-full mt-1 w-56 rounded-md border border-zinc-200 bg-white shadow-lg z-50 text-xs text-zinc-700">
                {showAppSaveSubMenu ? (
                  <>
                    {savedFileId != null && (
                      <button
                        type="button"
                        onClick={handleOverwriteSave}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-50"
                      >
                        <Save className="w-3 h-3" />
                        上書き保存
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSaveAsName(orchestraConfig.meta?.title || "無題のセッティング");
                        setShowSaveAsModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-50"
                    >
                      <Save className="w-3 h-3" />
                      名前を付けて新規保存
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAppSaveSubMenu(false)}
                      className="w-full px-3 py-2 hover:bg-zinc-50 text-zinc-500"
                    >
                      ← 戻る
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowAppSaveSubMenu(true)}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-50"
                    >
                      <Save className="w-3 h-3" />
                      このアプリに保存
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadConfigAsJson(orchestraConfig);
                        setShowSaveMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-50"
                    >
                      <Download className="w-3 h-3" />
                      設定データを出力 (JSON)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExportPngTrigger((t) => t + 1);
                        setShowSaveMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-50"
                    >
                      <Image className="w-3 h-3" />
                      画像で保存 (PNG)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExportSvgTrigger((t) => t + 1);
                        setShowSaveMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-50"
                    >
                      <Image className="w-3 h-3" />
                      画像で保存 (SVG)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExportPdfTrigger((t) => t + 1);
                        setShowSaveMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-zinc-50"
                    >
                      <Download className="w-3 h-3" />
                      PDFで保存
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 relative z-0">
        <OrchestraCanvas
          config={orchestraConfig}
          onConfigChange={handleConfigChange}
          onExportJson={downloadConfigAsJson}
          exportPngTrigger={exportPngTrigger}
          exportSvgTrigger={exportSvgTrigger}
          exportPdfTrigger={exportPdfTrigger}
        />
      </div>
      {showSaveAsModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4" onClick={() => setShowSaveAsModal(false)}>
          <div className="w-full max-w-sm rounded-xl bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold mb-2">名前を付けて新規保存</h3>
            <input
              type="text"
              value={saveAsName}
              onChange={(e) => setSaveAsName(e.target.value)}
              className="w-full rounded border border-zinc-300 px-2 py-1.5 text-sm"
              placeholder="ファイル名"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveAsModal(false)}
                className="rounded border border-zinc-300 px-3 py-1.5 text-xs"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSaveAsNew(saveAsName);
                  setShowSaveAsModal(false);
                  setShowAppSaveSubMenu(false);
                  setShowSaveMenu(false);
                }}
                className="rounded bg-indigo-600 px-3 py-1.5 text-xs text-white"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
