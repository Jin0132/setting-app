"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { OrchestraConfig } from "@/lib/orchestra-config";

interface OrchestraConfigContextValue {
  orchestraConfig: OrchestraConfig | null;
  setOrchestraConfig: (config: OrchestraConfig | null) => void;
}

const OrchestraConfigContext = createContext<OrchestraConfigContextValue | null>(null);

export function OrchestraConfigProvider({
  config,
  setConfig,
  children,
}: {
  config: OrchestraConfig | null;
  setConfig: (c: OrchestraConfig | null) => void;
  children: ReactNode;
}) {
  const value: OrchestraConfigContextValue = {
    orchestraConfig: config,
    setOrchestraConfig: setConfig,
  };
  return (
    <OrchestraConfigContext.Provider value={value}>
      {children}
    </OrchestraConfigContext.Provider>
  );
}

export function useOrchestraConfig(): OrchestraConfigContextValue {
  const ctx = useContext(OrchestraConfigContext);
  if (!ctx) {
    throw new Error("useOrchestraConfig must be used within OrchestraConfigProvider");
  }
  return ctx;
}

/** config が存在するときだけ参照。null の場合は undefined */
export function useOrchestraConfigOptional(): OrchestraConfig | undefined {
  const ctx = useContext(OrchestraConfigContext);
  return ctx?.orchestraConfig ?? undefined;
}
