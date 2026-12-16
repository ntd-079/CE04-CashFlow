"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Transaction, TransactionType } from "@/types/database";
import {
  downloadTransactionsTemplate,
  parseTransactionsFromFile,
  type ParsedTransactionsResult,
} from "@/lib/excel";
import { formatBaht, formatSignedBaht } from "@/lib/format";

interface ImportTransactionsModalProps {
  existingCount: number;
  onClose: () => void;
  onConfirmImport: (
    transactions: Transaction[],
    options: { mode: "append" | "replace" }
  ) => void;
}

export default function ImportTransactionsModal({
  existingCount,
  onClose,
  onConfirmImport,
}: ImportTransactionsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedTransactionsResult | null>(null);
  const [rows, setRows] = useState<Transaction[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"append" | "replace">("append");

  const handleReadFile = async (file: File, sheetName?: string) => {
    const lowerName = file.name.toLowerCase();
    if (
      !lowerName.endsWith(".xlsx") &&
      !lowerName.endsWith(".xls") &&
      !lowerName.endsWith(".csv")
    ) {
      setErrorMessage("กรุณาเลือกไฟล์นามสกุล .xlsx, .xls หรือ .csv เท่านั้น");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setSelectedFile(file);

    try {
      const result = await parseTransactionsFromFile(file, sheetName);
      setParsed(result);
      setRows(result.transactions);
      if (result.transactions.length === 0) {
        setErrorMessage(
          "ไม่พบรายการรายรับ-รายจ่ายในชีตนี้ กรุณาตรวจสอบหัวคอลัมน์ (รายการ, รายรับ/รายจ่าย หรือ จำนวนเงิน) หรือลองเปลี่ยนชีต / ดาวน์โหลดไฟล์ตัวอย่าง"
        );
      }
    } catch {
      setParsed(null);
      setRows([]);
      setErrorMessage(
        "ไม่สามารถอ่านไฟล์ได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหายและเป็นรูปแบบ Excel / CSV ที่ถูกต้อง"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleReadFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleReadFile(file);
    }
  };

  const handleSheetChange = (nextSheet: string) => {
    if (!selectedFile) return;
    void handleReadFile(selectedFile, nextSheet);
  };

  const handleChangeType = (id: string, nextType: TransactionType) => {
    setRows((prev) =>
      prev.map((tx) => (tx.id === id ? { ...tx, type: nextType } : tx))
    );
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => prev.filter((tx) => tx.id !== id));
  };

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    rows.forEach((tx) => {
      if (tx.type === "income") income += tx.amount;
      else expense += tx.amount;
    });
    return { income, expense, net: income - expense };
  }, [rows]);

  const handleConfirm = () => {
    if (rows.length === 0) return;
    onConfirmImport(rows, { mode: importMode });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-tx-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E5EAE8] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="import-tx-modal-title"
                className="text-base font-bold text-gray-900"
              >
                นำเข้ารายรับ-รายจ่ายจากไฟล์ Excel / CSV
              </h2>
              <p className="text-xs text-gray-500">
                รองรับทั้งไฟล์ที่แยกคอลัมน์รายรับ/รายจ่าย, คอลัมน์จำนวนเงินเดี่ยว และไฟล์ที่ Export จากเว็บนี้
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Template Download Banner */}
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-emerald-950">
              <p className="font-semibold">คอลัมน์ที่รองรับในไฟล์ Excel</p>
              <p className="mt-0.5 text-emerald-800">
                วันที่, รายการ, หมวดหมู่, ประเภท (รายรับ/รายจ่าย), รายรับ (บาท), รายจ่าย
                (บาท) หรือ จำนวนเงิน, หมายเหตุ
              </p>
            </div>
            <button
              type="button"
              onClick={downloadTransactionsTemplate}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-2xs transition-colors hover:bg-emerald-50"
            >
              <Download className="h-3.5 w-3.5" />
              ดาวน์โหลดไฟล์ตัวอย่าง (.xlsx)
            </button>
          </div>

          {/* Drag & Drop Upload Zone */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? "border-emerald-500 bg-emerald-50/70"
                : "border-gray-200 bg-[#FAFBFB] hover:border-emerald-400 hover:bg-emerald-50/30"
            }`}
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs">
              <Upload className="h-5 w-5" />
            </div>

            {selectedFile ? (
              <div className="mt-3">
                <p className="text-sm font-semibold text-gray-900">
                  {selectedFile.name}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB • คลิกหรือลากไฟล์ใหม่มาวางเพื่อเปลี่ยนไฟล์
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-sm font-semibold text-gray-800">
                  คลิกเพื่อเลือกไฟล์ Excel หรือลากไฟล์มาวางที่นี่
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  รองรับไฟล์ .xlsx, .xls, .csv (ข้ามแถวสรุปยอดรวมท้ายตารางให้อัตโนมัติ)
                </p>
              </div>
            )}
          </div>

          {isLoading && (
            <p className="text-center text-xs font-medium text-emerald-700">
              กำลังอ่านรายการจากไฟล์...
            </p>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Sheet Selector + Summary + Preview Table */}
          {parsed && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    พร้อมนำเข้า {rows.length} รายการ
                  </span>
                  {rows.length > 0 && (
                    <>
                      <span className="inline-flex items-center rounded-full bg-emerald-50/70 px-2.5 py-1 font-semibold text-emerald-700">
                        รายรับ +{formatBaht(summary.income)}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-600">
                        รายจ่าย -{formatBaht(summary.expense)}
                      </span>
                    </>
                  )}
                </div>

                {parsed.sheetNames.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <label
                      htmlFor="tx-excel-sheet-select"
                      className="font-semibold text-gray-600"
                    >
                      เลือกชีต:
                    </label>
                    <select
                      id="tx-excel-sheet-select"
                      value={parsed.activeSheet}
                      onChange={(e) => handleSheetChange(e.target.value)}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-800 focus:border-emerald-500 focus:outline-none"
                    >
                      {parsed.sheetNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {existingCount > 0 && rows.length > 0 && (
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-100 bg-[#FAFBFB] p-3.5 text-xs font-medium text-gray-700">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      name="txImportMode"
                      value="append"
                      checked={importMode === "append"}
                      onChange={() => setImportMode("append")}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    เพิ่มต่อท้ายรายการเดิม ({existingCount} รายการ)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      name="txImportMode"
                      value="replace"
                      checked={importMode === "replace"}
                      onChange={() => setImportMode("replace")}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    แทนที่รายการเดิมทั้งหมดด้วยไฟล์นี้
                  </label>
                </div>
              )}

              {rows.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-gray-200">
                  <div className="max-h-64 overflow-auto">
                    <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-gray-50 text-gray-500">
                        <tr className="border-b border-gray-200">
                          <th className="px-3 py-2.5 font-semibold">วันที่</th>
                          <th className="px-3 py-2.5 font-semibold">รายการ</th>
                          <th className="px-3 py-2.5 font-semibold">หมวดหมู่</th>
                          <th className="px-3 py-2.5 font-semibold">ประเภท</th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            จำนวนเงิน
                          </th>
                          <th className="px-3 py-2.5 font-semibold">หมายเหตุ</th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            ลบ
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {rows.map((tx) => (
                          <tr key={tx.id} className="hover:bg-gray-50/70">
                            <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                              {tx.date}
                            </td>
                            <td className="px-3 py-2 font-medium text-gray-900">
                              {tx.title}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                              {tx.category}
                            </td>
                            <td className="whitespace-nowrap px-3 py-1.5">
                              <select
                                value={tx.type}
                                onChange={(e) =>
                                  handleChangeType(
                                    tx.id,
                                    e.target.value as TransactionType
                                  )
                                }
                                aria-label={`ประเภทของ ${tx.title}`}
                                className={`rounded-lg border px-2 py-1 text-xs font-semibold focus:outline-none ${
                                  tx.type === "income"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border-rose-200 bg-rose-50 text-rose-600"
                                }`}
                              >
                                <option value="income">รายรับ</option>
                                <option value="expense">รายจ่าย</option>
                              </select>
                            </td>
                            <td
                              className={`whitespace-nowrap px-3 py-2 text-right font-semibold ${
                                tx.type === "income"
                                  ? "text-emerald-600"
                                  : "text-rose-500"
                              }`}
                            >
                              {formatSignedBaht(tx.amount, tx.type)}
                            </td>
                            <td className="max-w-[160px] truncate px-3 py-2 text-gray-500">
                              {tx.note || "-"}
                            </td>
                            <td className="whitespace-nowrap px-3 py-1.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(tx.id)}
                                className="rounded-lg p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600"
                                title="นำแถวนี้ออก"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 bg-gray-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Upload className="h-4 w-4" />
            ยืนยันนำเข้า ({rows.length} รายการ)
          </button>
        </div>
      </div>
    </div>
  );
}
