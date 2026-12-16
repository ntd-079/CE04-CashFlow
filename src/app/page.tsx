"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Download, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { useCashflow } from "@/context/CashflowContext";
import type { Campaign, Transaction } from "@/types/database";
import SummaryCards from "@/components/SummaryCards";
import StudentSearchBox from "@/components/StudentSearchBox";
import ImportTransactionsModal from "@/components/ImportTransactionsModal";
import { exportCashflowReportToExcel } from "@/lib/excel";
import { formatBaht, formatSignedBaht } from "@/lib/format";

type TxFilter = "all" | "income" | "expense";

export default function DashboardPage() {
  const router = useRouter();
  const {
    members,
    transactions,
    campaigns,
    lastUpdatedLabel,
    openTransactionModal,
    openEditTransactionModal,
    deleteTransaction,
    importTransactions,
    openCampaignModal,
    openEditCampaignModal,
    deleteCampaign,
    openSlipPreview,
    setSelectedCampaignId,
    showToast,
  } = useCashflow();

  const [searchQuery, setSearchQuery] = useState("");
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [importTxModalOpen, setImportTxModalOpen] = useState(false);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (txFilter !== "all" && tx.type !== txFilter) return false;
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.date.toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery, txFilter]);

  const visibleTransactions = showAllTransactions
    ? filteredTransactions
    : filteredTransactions.slice(0, 5);

  const handleExportExcel = () => {
    if (
      transactions.length === 0 &&
      campaigns.length === 0 &&
      members.length === 0
    ) {
      showToast("ยังไม่มีข้อมูลในระบบสำหรับส่งออกไฟล์ Excel");
      return;
    }
    exportCashflowReportToExcel({ transactions, campaigns, members });
    showToast("ดาวน์โหลดรายงานการเงิน Excel (ครบทุกชีต) เรียบร้อยแล้ว");
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    const confirmed = window.confirm(
      `ยืนยันการลบรายการ "${tx.title}" (${formatSignedBaht(tx.amount, tx.type)}) ใช่หรือไม่?`
    );
    if (confirmed) {
      deleteTransaction(tx.id);
    }
  };

  const handleDeleteCampaign = (campaign: Campaign) => {
    const confirmed = window.confirm(
      `ยืนยันการลบรอบเก็บเงิน "${campaign.title}" ใช่หรือไม่? ข้อมูลการเช็กยอดในรอบนี้จะถูกลบทั้งหมด`
    );
    if (confirmed) {
      deleteCampaign(campaign.id);
    }
  };

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-gray-900">
            ภาพรวมการเงิน กองกลางรุ่น CE04
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {lastUpdatedLabel !== "-"
              ? `อัปเดตล่าสุด: ${lastUpdatedLabel} • กองกลางรุ่น CE04`
              : "ยังไม่มีข้อมูลในระบบ • กองกลางรุ่น CE04"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openTransactionModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            บันทึกรายรับ-รายจ่าย
          </button>

          <button
            type="button"
            onClick={openCampaignModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50"
          >
            <Plus className="h-4 w-4" />
            สร้างรอบเก็บเงิน
          </button>

          <button
            type="button"
            onClick={() => setImportTxModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50"
          >
            <Upload className="h-4 w-4 text-gray-600" />
            Import Excel
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50"
          >
            <Download className="h-4 w-4 text-gray-600" />
            Export Excel
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="mt-6">
        <SummaryCards />
      </div>

      {/* Main Content 2-Column Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (8 cols): Recent Transactions */}
        <section className="flex flex-col rounded-2xl border border-[#E5EAE8] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] lg:col-span-8">
          <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[17px] font-bold text-gray-900">
              รายการล่าสุด (รายรับ-รายจ่าย)
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-48 sm:flex-none">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหา"
                  className="w-full rounded-xl border border-gray-200 bg-white py-1.5 pr-3 pl-9 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-0.5 text-xs font-medium">
                {(
                  [
                    { key: "all", label: "ทั้งหมด" },
                    { key: "income", label: "รายรับ" },
                    { key: "expense", label: "รายจ่าย" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTxFilter(tab.key)}
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
                      txFilter === tab.key
                        ? "bg-white font-semibold text-gray-900 shadow-xs"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-[#FAFBFB] text-xs font-semibold text-gray-500">
                  <th className="px-5 py-3.5">วันที่</th>
                  <th className="px-4 py-3.5">รายการ</th>
                  <th className="px-4 py-3.5">หมวดหมู่</th>
                  <th className="px-4 py-3.5 text-right">จำนวนเงิน</th>
                  <th className="px-4 py-3.5 text-right">สลิป</th>
                  <th className="px-5 py-3.5 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleTransactions.length > 0 ? (
                  visibleTransactions.map((tx) => {
                    const thaiYear = tx.isoDate
                      ? Number(tx.isoDate.slice(0, 4)) + 543
                      : "";
                    const displaySlipDate = thaiYear
                      ? `${tx.date} ${thaiYear}`
                      : tx.date;

                    return (
                      <tr
                        key={tx.id}
                        className="transition-colors hover:bg-gray-50/70"
                      >
                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                          {tx.date}
                        </td>
                        <td className="px-4 py-4 font-medium text-gray-900">
                          {tx.title}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-gray-600">
                          {tx.category}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${
                            tx.type === "income"
                              ? "text-emerald-600"
                              : "text-rose-500"
                          }`}
                        >
                          {formatSignedBaht(tx.amount, tx.type)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-right">
                          {tx.slipUrl || tx.slipLabel ? (
                            <button
                              type="button"
                              onClick={() =>
                                openSlipPreview({
                                  title: tx.title,
                                  subtitle: `กองกลางรุ่น CE04 (${tx.category})`,
                                  amount: tx.amount,
                                  date: displaySlipDate,
                                  reference: `TX-${tx.id.toUpperCase()}`,
                                  imageUrl: tx.slipUrl,
                                  note: tx.note,
                                })
                              }
                              className="rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                            >
                              {tx.slipLabel || "ดูสลิป"}
                            </button>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditTransactionModal(tx)}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                              title="แก้ไขรายการ"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTransaction(tx)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                              title="ลบรายการ"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-sm text-gray-400"
                    >
                      {transactions.length === 0
                        ? "ยังไม่มีรายการรายรับ-รายจ่าย กดปุ่ม \"บันทึกรายรับ-รายจ่าย\" เพื่อเริ่มต้น"
                        : "ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredTransactions.length > 5 && (
            <div className="mt-auto border-t border-gray-100 py-3.5 text-center">
              <button
                type="button"
                onClick={() => setShowAllTransactions((prev) => !prev)}
                className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-600 transition-colors hover:text-emerald-700"
              >
                {showAllTransactions
                  ? "ย่อรายการล่าสุด"
                  : `ดูรายการทั้งหมด (${filteredTransactions.length} รายการ)`}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>

        {/* Right Column (4 cols): Student Search + Campaigns */}
        <aside className="flex flex-col gap-6 lg:col-span-4">
          <StudentSearchBox />

          {/* Active & Recent Campaigns Card */}
          <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <h2 className="text-[16px] font-bold text-gray-900">
              รอบเก็บเงินปัจจุบัน (Campaigns)
            </h2>

            <div className="mt-4 space-y-5">
              {campaigns.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center">
                  <p className="text-sm text-gray-400">ยังไม่มีรอบเก็บเงินในระบบ</p>
                  <button
                    type="button"
                    onClick={openCampaignModal}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    สร้างรอบเก็บเงินแรก
                  </button>
                </div>
              ) : (
                campaigns.slice(0, 3).map((campaign) => {
                const totalMembers = members.length || 1;
                const paidCount = members.filter(
                  (m) => campaign.payments[m.id]?.status === "paid"
                ).length;
                const unpaidCount = members.length - paidCount;
                const percent = Math.round((paidCount / totalMembers) * 100);
                const unpaidAmount = unpaidCount * campaign.amountPerPerson;
                const collectedAmount = paidCount * campaign.amountPerPerson;
                const isCompleted = unpaidCount === 0 && members.length > 0;

                return (
                  <div
                    key={campaign.id}
                    className="rounded-xl border border-transparent p-2 transition-colors hover:border-gray-100 hover:bg-gray-50/80"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCampaignId(campaign.id);
                          router.push("/tracking");
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block truncate text-sm font-semibold text-gray-900 hover:text-emerald-700">
                          {campaign.title}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {isCompleted && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            เก็บครบแล้ว
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditCampaignModal(campaign)}
                          className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-white hover:text-gray-700"
                          title="แก้ไขรอบเก็บเงิน"
                          aria-label={`แก้ไข ${campaign.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCampaign(campaign)}
                          className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          title="ลบรอบเก็บเงิน"
                          aria-label={`ลบ ${campaign.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCampaignId(campaign.id);
                        router.push("/tracking");
                      }}
                      className="block w-full text-left"
                    >
                      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${percent}%` }}
                        />
                      </div>

                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-600">
                          {percent}%{" "}
                          <span className="font-normal text-gray-500">
                            ({paidCount}/{members.length} คน)
                          </span>
                        </span>

                        {isCompleted ? (
                          <span className="font-semibold text-gray-700">
                            ยอดรวม: {formatBaht(collectedAmount, false)}
                          </span>
                        ) : (
                          <span className="font-semibold text-amber-600">
                            ค้างจ่าย {unpaidCount} คน ({formatBaht(unpaidAmount, false)})
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                );
                })
              )}
            </div>
          </div>
        </aside>
      </div>

      {importTxModalOpen && (
        <ImportTransactionsModal
          existingCount={transactions.length}
          onClose={() => setImportTxModalOpen(false)}
          onConfirmImport={(imported, options) => {
            importTransactions(imported, options);
          }}
        />
      )}
    </main>
  );
}
