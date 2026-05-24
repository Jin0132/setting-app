"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface SidePanelProps {
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export default function SidePanel({ isOpen, onToggle, children }: SidePanelProps) {
  return (
    <div className="relative h-full">
      <aside
        className={`relative z-[100] shrink-0 flex h-full flex-col border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 transition-[width] duration-300 ease-in-out ${
          isOpen ? "border-l" : ""
        }`}
        style={{ width: isOpen ? 280 : 0 }}
      >
        {isOpen ? children : null}
      </aside>

      <button
        type="button"
        onClick={onToggle}
        className={`absolute z-[110] w-8 h-14 flex items-center justify-center border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700 shadow-sm ${
          isOpen
            ? "right-[280px] top-1/2 -translate-y-1/2 rounded-l border-r-0"
            : "right-0 top-1/2 -translate-y-1/2 rounded-l border-r-0"
        }`}
        title={isOpen ? "パネルを閉じる" : "パネルを開く"}
      >
        {isOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
    </div>
  );
}

