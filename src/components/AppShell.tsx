"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { CashflowProvider, useCashflow } from "@/context/CashflowContext";
import Navbar from "@/components/Navbar";
import TransactionModal from "@/components/TransactionModal";
import CampaignModal from "@/components/CampaignModal";
import SlipModal from "@/components/SlipModal";

function AppShellInner({ children }: { children: React.ReactNode }) {
  const { toastMessage, isLoading, dbError, refreshData } = useCashflow();

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      {isLoading && (
        <div className="border-b border-emerald-100 bg-emerald-50/80 px-4 py-2 text-center text-xs font-medium text-emerald-800">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            กำลังซิงก์ข้อมูลจากฐานข้อมูล Supabase...
          </span>
        </div>
      )}

      {dbError && (
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 sm:px-2 lg:px-4">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              ไม่สามารถเชื่อมต่อฐานข้อมูล Supabase ได้: {dbError}
            </span>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <RefreshCw className="h-3 w-3" />
              ลองใหม่
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">{children}</div>

      <TransactionModal />
      <CampaignModal />
      <SlipModal />

      {toastMessage && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-gray-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <CashflowProvider>
      <AppShellInner>{children}</AppShellInner>
    </CashflowProvider>
  );
}
