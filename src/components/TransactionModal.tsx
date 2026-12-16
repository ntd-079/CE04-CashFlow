"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ImagePlus,
  ReceiptText,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCashflow, type TransactionInput } from "@/context/CashflowContext";
import type { Transaction, TransactionType } from "@/types/database";

const INCOME_CATEGORIES = ["เงินกองกลาง", "เงินสนับสนุน", "ค่าเสื้อ/กิจกรรม", "อื่นๆ"];
const EXPENSE_CATEGORIES = ["กิจกรรม", "สวัสดิการ", "อุปกรณ์", "ค่าเอกสาร/ปริ้น", "อื่นๆ"];

async function compressSlipImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_error"));
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) {
        reject(new Error("empty_data"));
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxDim = 1000;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        try {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.78);
          resolve(compressed);
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function TransactionModal() {
  const {
    isTransactionModalOpen,
    editingTransaction,
    closeTransactionModal,
    addTransaction,
    updateTransaction,
  } = useCashflow();

  if (!isTransactionModalOpen) return null;

  return (
    <TransactionModalForm
      key={editingTransaction?.id ?? "new-transaction"}
      editingTransaction={editingTransaction}
      closeTransactionModal={closeTransactionModal}
      onSave={(input, editingId) => {
        if (editingId) {
          updateTransaction(editingId, input);
        } else {
          addTransaction(input);
        }
      }}
    />
  );
}

function TransactionModalForm({
  editingTransaction,
  closeTransactionModal,
  onSave,
}: {
  editingTransaction: Transaction | null;
  closeTransactionModal: () => void;
  onSave: (input: TransactionInput, editingId?: string) => void;
}) {
  const slipInputRef = useRef<HTMLInputElement | null>(null);

  const initialType: TransactionType = editingTransaction?.type ?? "expense";
  const initialCategories =
    initialType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const [type, setType] = useState<TransactionType>(initialType);
  const [title, setTitle] = useState(editingTransaction?.title ?? "");
  const [amount, setAmount] = useState(
    editingTransaction ? String(editingTransaction.amount) : ""
  );
  const [category, setCategory] = useState(
    editingTransaction?.category ?? initialCategories[0]
  );
  const [isoDate, setIsoDate] = useState(
    () => editingTransaction?.isoDate ?? new Date().toISOString().slice(0, 10)
  );
  const [hasSlip, setHasSlip] = useState(
    editingTransaction
      ? Boolean(editingTransaction.slipUrl || editingTransaction.slipLabel)
      : true
  );
  const [slipUrl, setSlipUrl] = useState<string>(
    editingTransaction?.slipUrl ?? ""
  );
  const [slipFileName, setSlipFileName] = useState<string>(
    editingTransaction?.slipFileName ?? ""
  );
  const [slipError, setSlipError] = useState<string | null>(null);
  const [isDraggingSlip, setIsDraggingSlip] = useState(false);
  const [note, setNote] = useState(editingTransaction?.note ?? "");

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const availableCategories = categories.includes(category)
    ? categories
    : [category, ...categories];

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextList =
      nextType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!nextList.includes(category)) {
      setCategory(nextList[0]);
    }
  };

  const handleSlipFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setSlipError("กรุณาเลือกไฟล์รูปภาพสลิป (.jpg, .png, .webp) เท่านั้น");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSlipError("ไฟล์รูปภาพต้องมีขนาดไม่เกิน 10 MB");
      return;
    }

    try {
      setSlipError(null);
      const compressedDataUrl = await compressSlipImage(file);
      setSlipUrl(compressedDataUrl);
      setSlipFileName(file.name);
    } catch {
      setSlipError("ไม่สามารถอ่านไฟล์รูปภาพได้ กรุณาลองใหม่อีกครั้ง");
    }
  };

  const handleSlipInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleSlipFile(file);
    }
    e.target.value = "";
  };

  const handleSlipDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingSlip(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleSlipFile(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !numericAmount || numericAmount <= 0) return;

    if (hasSlip && !slipUrl) {
      setSlipError(
        "กรุณาอัปโหลดรูปสลิปการโอน หรือนำเครื่องหมายถูกออกหากไม่ต้องการแนบสลิป"
      );
      return;
    }

    onSave(
      {
        title,
        category,
        type,
        amount: numericAmount,
        isoDate,
        slipLabel: hasSlip ? "ดูสลิป" : undefined,
        slipUrl: hasSlip ? slipUrl : undefined,
        slipFileName: hasSlip ? slipFileName : undefined,
        note,
      },
      editingTransaction?.id
    );

    closeTransactionModal();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transaction-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E5EAE8] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ReceiptText className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="transaction-modal-title"
                className="text-base font-bold text-gray-900"
              >
                {editingTransaction
                  ? "แก้ไขรายการรายรับ-รายจ่าย"
                  : "บันทึกรายรับ-รายจ่าย"}
              </h2>
              <p className="text-xs text-gray-500">
                บันทึกความเคลื่อนไหวเงินกองกลางรุ่น CE04
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeTransactionModal}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        >
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => handleTypeChange("income")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-all ${
                type === "income"
                  ? "bg-white text-emerald-600 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <ArrowDownLeft className="h-4 w-4" />
              รายรับ (+)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("expense")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-all ${
                type === "expense"
                  ? "bg-white text-rose-600 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <ArrowUpRight className="h-4 w-4" />
              รายจ่าย (-)
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              ชื่อรายการ *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "income"
                  ? "เช่น เก็บเงินกองกลางรุ่น CE04 รอบพิเศษ"
                  : "เช่น ค่าอุปกรณ์ทำโปรเจกต์ส่วนกลาง"
              }
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                จำนวนเงิน (บาท) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                หมวดหมู่
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              วันที่ทำรายการ
            </label>
            <input
              type="date"
              value={isoDate}
              onChange={(e) => setIsoDate(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          {/* Slip Attachment Section */}
          <div className="rounded-xl border border-gray-200 bg-[#FAFBFB] p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-gray-800">
                <input
                  type="checkbox"
                  checked={hasSlip}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasSlip(checked);
                    if (!checked) {
                      setSlipError(null);
                    }
                  }}
                  className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                แนบหลักฐานสลิปการโอน
              </span>
              <span className="text-[11px] font-medium text-gray-400">
                {hasSlip ? "ต้องแนบรูปสลิป" : "ไม่แนบสลิป"}
              </span>
            </label>

            {hasSlip && (
              <div className="mt-3">
                <input
                  ref={slipInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSlipInputChange}
                  className="hidden"
                />

                {slipUrl ? (
                  <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slipUrl}
                      alt="ตัวอย่างสลิปการโอน"
                      className="h-20 w-16 shrink-0 rounded-lg border border-gray-100 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-gray-800">
                        {slipFileName || "รูปสลิปที่แนบไว้"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-emerald-600">
                        แนบหลักฐานสลิปเรียบร้อยแล้ว
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => slipInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50"
                        >
                          <Upload className="h-3 w-3" />
                          เปลี่ยนรูป
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSlipUrl("");
                            setSlipFileName("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          ลบรูป
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingSlip(true);
                    }}
                    onDragLeave={() => setIsDraggingSlip(false)}
                    onDrop={handleSlipDrop}
                    onClick={() => slipInputRef.current?.click()}
                    className={`cursor-pointer rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
                      isDraggingSlip
                        ? "border-emerald-500 bg-emerald-50/70"
                        : "border-gray-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/30"
                    }`}
                  >
                    <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                    <p className="mt-2 text-xs font-semibold text-gray-700">
                      คลิกเพื่อเลือกรูปสลิป หรือลากรูปมาวางที่นี่
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-400">
                      รองรับไฟล์รูปภาพ JPG, PNG, WebP (ไม่เกิน 10 MB)
                    </p>
                  </div>
                )}

                {slipError && (
                  <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{slipError}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              หมายเหตุเพิ่มเติม (ถ้ามี)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="รายละเอียดร้านค้า หรือชื่อผู้เบิกจ่าย..."
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={closeTransactionModal}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-600"
            >
              {editingTransaction ? "บันทึกการแก้ไข" : "บันทึกรายการ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
