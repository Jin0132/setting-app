"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import { MoreVertical, Share2, Download, Link2 } from "lucide-react";
import type { OrchestraConfig, StoredOrchestraConfig } from "@/lib/orchestra-config";
import {
  saveOrchestraConfigToStorageList,
  deleteOrchestraConfigFromStorageList,
  updateOrchestraConfigInStorageList,
} from "@/lib/orchestra-config";

interface DashboardProps {
  onNewSetting: () => void;
  savedConfigs: StoredOrchestraConfig[];
  onOpenSaved: (stored: StoredOrchestraConfig) => void;
  onSavedConfigsChange?: (list: StoredOrchestraConfig[]) => void;
}

export default function Dashboard({
  onNewSetting,
  savedConfigs,
  onOpenSaved,
  onSavedConfigsChange,
}: DashboardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [sendModalItem, setSendModalItem] = useState<StoredOrchestraConfig | null>(null);
  const [renameItem, setRenameItem] = useState<StoredOrchestraConfig | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openMenuId === null) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openMenuId]);

  const handleClickImport = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const text = String(reader.result ?? "");
          const parsed = JSON.parse(text) as OrchestraConfig;
          const list = saveOrchestraConfigToStorageList(parsed);
          onSavedConfigsChange?.(list);
        } catch {
          // 失敗時は何もしない（将来トーストなど追加してもよい）
        } finally {
          e.target.value = "";
        }
      };
      reader.readAsText(file);
    },
    [onSavedConfigsChange]
  );

  const handleDownloadJson = useCallback(
    (item: StoredOrchestraConfig) => {
      const blob = new Blob([JSON.stringify(item.config, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(item.config.meta?.title || "setting").replace(/[/\\?%*:|"]/g, "_")}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSendModalItem(null);
    },
    []
  );

  const handleCopyLink = useCallback(
    (item: StoredOrchestraConfig) => {
      if (typeof window === "undefined") return;
      try {
        const json = JSON.stringify(item.config);
        const base64 = btoa(unescape(encodeURIComponent(json)));
        const url = `${window.location.origin}${window.location.pathname}#import=${base64}`;
        void navigator.clipboard.writeText(url);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      } catch {
        setSendModalItem(null);
      }
    },
    []
  );

  const sorted = [...savedConfigs].sort((a, b) => {
    const aTime = a.config.meta?.updatedAt ? Date.parse(a.config.meta.updatedAt) : 0;
    const bTime = b.config.meta?.updatedAt ? Date.parse(b.config.meta.updatedAt) : 0;
    return bTime - aTime;
  });

  return (
    <div className="flex h-full w-full flex-col items-center overflow-auto bg-zinc-100 p-4 pt-8 dark:bg-zinc-900">
      <h1 className="text-lg font-semibold text-zinc-800 dark:text-zinc-200 mb-2">
        オーケストラ・セッティング表
      </h1>

      <div className="flex flex-col items-center gap-4 w-full max-w-md flex-1 min-h-0">
        {/* ファイル選択を最前面に: 保存済み一覧を最初に大きく表示 */}
        {sorted.length > 0 ? (
          <div className="w-full flex-1 min-h-0 flex flex-col rounded-xl border-2 border-indigo-200 bg-white shadow-lg dark:border-indigo-800 dark:bg-zinc-800 ring-2 ring-indigo-100 dark:ring-indigo-900/50">
            <p className="text-sm font-medium text-indigo-800 dark:text-indigo-200 px-4 pt-4 pb-2">
              ファイルを選択
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 px-4 pb-2">
              保存済みセッティング一覧（タップで開く）
            </p>
            <div className="flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto px-4 pb-4">
              {sorted.map((item) => {
                const updatedAt = item.config.meta?.updatedAt;
                const title = item.config.meta?.title || "無題のセッティング";
                const dateLabel = updatedAt
                  ? new Date(updatedAt).toLocaleString("ja-JP", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "";
                const isMenuOpen = openMenuId === item.id;
                return (
                  <div
                    key={item.id}
                    className="w-full flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSaved(item)}
                      className="flex-1 min-w-0 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md px-1 py-0.5"
                    >
                      <div className="font-medium truncate">{title}</div>
                      {dateLabel && (
                        <div className="text-[10px] text-zinc-500 mt-0.5">{dateLabel}</div>
                      )}
                    </button>
                    <div className="relative shrink-0" ref={isMenuOpen ? menuRef : undefined}>
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(isMenuOpen ? null : item.id)}
                        className="p-1.5 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-400"
                        aria-haspopup="true"
                        aria-expanded={isMenuOpen}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {isMenuOpen && (
                        <div
                          className="absolute right-0 top-full mt-1 z-50 min-w-[160px] rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-600 dark:bg-zinc-800"
                          role="menu"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onOpenSaved(item);
                              setOpenMenuId(null);
                            }}
                            className="w-full px-3 py-2 text-left text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700"
                          >
                            開く
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              setRenameItem(item);
                              setRenameValue(title);
                            }}
                            className="w-full px-3 py-2 text-left text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700"
                          >
                            ファイル名を変更
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              const copyTitle = `コピー - ${title}`;
                              const duplicated = {
                                ...item.config,
                                meta: {
                                  ...item.config.meta,
                                  id: undefined,
                                  title: copyTitle,
                                  updatedAt: new Date().toISOString(),
                                },
                              };
                              const next = saveOrchestraConfigToStorageList(duplicated);
                              onSavedConfigsChange?.(next);
                            }}
                            className="w-full px-3 py-2 text-left text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700"
                          >
                            複製
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              setSendModalItem(item);
                            }}
                            className="w-full px-3 py-2 text-left text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700 flex items-center gap-2"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            他の端末へ送信
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              if (
                                typeof window !== "undefined" &&
                                !window.confirm(`「${title}」を削除しますか？`)
                              ) {
                                return;
                              }
                              setOpenMenuId(null);
                              const next = deleteOrchestraConfigFromStorageList(item.id);
                              onSavedConfigsChange?.(next);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            削除
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="w-full rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-700 dark:bg-zinc-800">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">保存済みのセッティングはありません</p>
          </div>
        )}

        <div className="flex w-full max-w-md gap-2 shrink-0">
          <button
            type="button"
            onClick={onNewSetting}
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-3 text-base font-medium text-white shadow-lg hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            新規セッティング作成
          </button>
          <button
            type="button"
            onClick={handleClickImport}
            className="rounded-xl border border-zinc-300 bg-white px-4 py-3 text-xs font-medium text-zinc-700 shadow hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            JSON から読み込み
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* 他の端末へ送信モーダル */}
      {sendModalItem && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSendModalItem(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-modal-title"
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl dark:bg-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="send-modal-title" className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
              他の端末へ送信
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
              {sendModalItem.config.meta?.title || "無題のセッティング"}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleDownloadJson(sendModalItem)}
                className="flex items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-600"
              >
                <Download className="w-4 h-4" />
                JSON をダウンロード
              </button>
              <button
                type="button"
                onClick={() => handleCopyLink(sendModalItem)}
                className="flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 py-3 text-sm font-medium text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200 dark:hover:bg-indigo-900/50"
              >
                <Link2 className="w-4 h-4" />
                {linkCopied ? "コピーしました" : "リンクをコピー"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSendModalItem(null)}
              className="mt-4 w-full rounded-lg border border-zinc-200 py-2 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-700"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
      {renameItem && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setRenameItem(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-4 shadow-xl dark:bg-zinc-800" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 mb-2">ファイル名を変更</h3>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full rounded border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameItem(null)}
                className="rounded border border-zinc-300 px-3 py-1.5 text-xs dark:border-zinc-600 dark:text-zinc-200"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = updateOrchestraConfigInStorageList(renameItem.id, {
                    meta: { ...renameItem.config.meta, title: renameValue.trim() || undefined },
                  });
                  onSavedConfigsChange?.(next);
                  setRenameItem(null);
                }}
                className="rounded bg-indigo-600 px-3 py-1.5 text-xs text-white"
              >
                変更
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
