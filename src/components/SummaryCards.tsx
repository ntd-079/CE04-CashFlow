"use client";

import React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { useCashflow } from "@/context/CashflowContext";
import { formatBaht } from "@/lib/format";

export default function SummaryCards() {
  const {
    members,
    transactions,
    campaigns,
    currentBalance,
    totalIncome,
    totalExpense,
    incomeCount,
    expenseCount,
    totalUnpaidAmount,
    activeUnpaidCount,
    activeCampaign,
  } = useCashflow();

  const hasActiveTracking = campaigns.length > 0 && members.length > 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* Card 1: Current Balance */}
      <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <p className="text-[13px] font-medium text-gray-500">ยอดเงินคงเหลือปัจจุบัน</p>
        <p className="mt-2 text-[28px] font-bold tracking-tight text-gray-900">
          {formatBaht(currentBalance)}
        </p>
        <div className="mt-3">
          {transactions.length > 0 ? (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              ทั้งหมด {transactions.length} รายการเคลื่อนไหว
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-500">
              ยังไม่มีรายการเคลื่อนไหว
            </span>
          )}
        </div>
      </div>

      {/* Card 2: Total Income */}
      <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <p className="text-[13px] font-medium text-gray-500">รายรับรวมทั้งหมด</p>
        <p className="mt-2 text-[28px] font-bold tracking-tight text-gray-900">
          {formatBaht(totalIncome)}
        </p>
        <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-gray-500">
          <TrendingUp className="h-4 w-4 text-emerald-500" />
          <span>จาก {incomeCount} รายการ</span>
        </div>
      </div>

      {/* Card 3: Total Expense */}
      <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <p className="text-[13px] font-medium text-gray-500">รายจ่ายรวมทั้งหมด</p>
        <p className="mt-2 text-[28px] font-bold tracking-tight text-gray-900">
          {formatBaht(totalExpense)}
        </p>
        <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-gray-500">
          <TrendingDown className="h-4 w-4 text-rose-500" />
          <span>จาก {expenseCount} รายการ</span>
        </div>
      </div>

      {/* Card 4: Total Unpaid */}
      <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <p className="text-[13px] font-medium text-gray-500">ยอดค้างชำระทั้งหมด</p>
        <p className="mt-2 text-[28px] font-bold tracking-tight text-gray-900">
          {formatBaht(totalUnpaidAmount)}
        </p>
        <div className="mt-3">
          {!hasActiveTracking ? (
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-500">
              ยังไม่มีรอบเก็บเงิน
            </span>
          ) : activeUnpaidCount > 0 ? (
            <span className="inline-flex items-center rounded-full bg-amber-100/80 px-2.5 py-1 text-xs font-semibold text-amber-800">
              {activeUnpaidCount} คนยังไม่จ่าย ({activeCampaign?.shortTitle ?? "รอบปัจจุบัน"})
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              ชำระครบทุกคนแล้ว
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
