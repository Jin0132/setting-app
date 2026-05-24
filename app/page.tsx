"use client";

import { useState, useCallback, useEffect } from "react";
import { OrchestraConfigProvider } from "@/lib/OrchestraConfigContext";
import Dashboard from "@/components/Dashboard";
import SetupForm from "@/components/SetupForm";
import EditorView from "@/components/EditorView";
import type { OrchestraConfig, StoredOrchestraConfig } from "@/lib/orchestra-config";
import { loadAllOrchestraConfigsFromStorage, saveOrchestraConfigToStorageList } from "@/lib/orchestra-config";

type AppStage = "dashboard" | "setup" | "editor";

export default function Home() {
  const [stage, setStage] = useState<AppStage>("dashboard");
  const [config, setConfig] = useState<OrchestraConfig | null>(null);
  const [savedConfigs, setSavedConfigs] = useState<StoredOrchestraConfig[]>([]);
  /** 編集中のファイルが一覧のどれか（既存を開いた場合のみセット。新規は null） */
  const [savedFileId, setSavedFileId] = useState<string | null>(null);

  useEffect(() => {
    setSavedConfigs(loadAllOrchestraConfigsFromStorage());
  }, [stage]);

  // 他の端末から送られたリンク（#import=base64）を開いたときに読み込む
  useEffect(() => {
    if (stage !== "dashboard" || typeof window === "undefined") return;
    const hash = window.location.hash;
    const match = /^#import=(.+)$/.exec(hash);
    if (!match) return;
    try {
      const json = decodeURIComponent(escape(atob(match[1])));
      const parsed = JSON.parse(json) as OrchestraConfig;
      const list = saveOrchestraConfigToStorageList(parsed);
      setSavedConfigs(list);
      const added = list[list.length - 1];
      if (added) {
        setConfig(added.config);
        setSavedFileId(added.id);
        setStage("editor");
      }
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [stage]);

  const handleNewSetting = useCallback(() => {
    setStage("setup");
  }, []);

  const handleSetupSubmit = useCallback((newConfig: OrchestraConfig) => {
    setConfig(newConfig);
    setSavedFileId(null);
    setStage("editor");
  }, []);

  const handleSetupBack = useCallback(() => {
    setStage("dashboard");
  }, []);

  const handleEditorBack = useCallback(() => {
    setStage("setup");
  }, []);

  const handleOpenSaved = useCallback((stored: StoredOrchestraConfig) => {
    setConfig(stored.config);
    setSavedFileId(stored.id);
    setStage("editor");
  }, []);

  return (
    <OrchestraConfigProvider config={config} setConfig={setConfig}>
      <main className="h-[100dvh] w-screen overflow-hidden bg-white font-sans flex flex-col">
        {stage === "dashboard" && (
          <Dashboard
            onNewSetting={handleNewSetting}
            savedConfigs={savedConfigs}
            onOpenSaved={handleOpenSaved}
            onSavedConfigsChange={setSavedConfigs}
          />
        )}
        {stage === "setup" && (
          <SetupForm
            onSubmit={handleSetupSubmit}
            onBack={handleSetupBack}
          />
        )}
        {stage === "editor" && config !== null && (
          <div className="flex-1 min-h-0 flex flex-col pt-0 mt-0 overflow-hidden">
            <EditorView
              onBack={handleEditorBack}
              savedFileId={savedFileId}
              onSavedFileIdChange={setSavedFileId}
              onSavedConfigsChange={setSavedConfigs}
            />
          </div>
        )}
      </main>
    </OrchestraConfigProvider>
  );
}
