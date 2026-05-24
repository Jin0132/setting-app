"use client";

import type { Dispatch, SetStateAction } from "react";
import { User, Settings, ClipboardList, Image } from "lucide-react";

export type PanelTab = "seats" | "inspector" | "settings" | "plan";

interface PanelTabHeaderProps {
  activeTab: PanelTab;
  onChange: Dispatch<SetStateAction<PanelTab>>;
}

export default function PanelTabHeader({ activeTab, onChange }: PanelTabHeaderProps) {
  return (
    <div className="flex items-center shrink-0 border-b border-zinc-200 dark:border-zinc-700">
      <div className="flex gap-0.5 p-1 flex-1 min-w-0">
        <button
          type="button"
          onClick={() => onChange("seats")}
          className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            activeTab === "seats"
              ? "bg-zinc-200 dark:bg-zinc-600 text-zinc-900 dark:text-zinc-100"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
          title="椅子を追加"
        >
          <User className="w-3.5 h-3.5" />
          椅子
        </button>
        <button
          type="button"
          onClick={() => onChange("inspector")}
          className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            activeTab === "inspector"
              ? "bg-zinc-200 dark:bg-zinc-600 text-zinc-900 dark:text-zinc-100"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
          title="選択中の椅子（Inspector）"
        >
          <ClipboardList className="w-3.5 h-3.5" />
          選択中
        </button>
        <button
          type="button"
          onClick={() => onChange("plan")}
          className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            activeTab === "plan"
              ? "bg-zinc-200 dark:bg-zinc-600 text-zinc-900 dark:text-zinc-100"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
          title="図面"
        >
          <Image className="w-3.5 h-3.5" />
          図面
        </button>
        <button
          type="button"
          onClick={() => onChange("settings")}
          className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            activeTab === "settings"
              ? "bg-zinc-200 dark:bg-zinc-600 text-zinc-900 dark:text-zinc-100"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
          title="レイアウト設定"
        >
          <Settings className="w-3.5 h-3.5" />
          設定
        </button>
      </div>
    </div>
  );
}

