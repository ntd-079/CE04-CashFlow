"use client";

import React, { useState } from "react";
import { CalendarPlus, X } from "lucide-react";
import { useCashflow, type CampaignInput } from "@/context/CashflowContext";
import type { Campaign } from "@/types/database";

export default function CampaignModal() {
  const {
    isCampaignModalOpen,
    editingCampaign,
    closeCampaignModal,
    addCampaign,
    updateCampaign,
    members,
  } = useCashflow();

  if (!isCampaignModalOpen) return null;

  return (
    <CampaignModalForm
      key={editingCampaign?.id ?? "new-campaign"}
      editingCampaign={editingCampaign}
      memberCount={members.length}
      closeCampaignModal={closeCampaignModal}
      onSave={(input, editingId) => {
        if (editingId) {
          updateCampaign(editingId, input);
        } else {
          addCampaign(input);
        }
      }}
    />
  );
}

function CampaignModalForm({
  editingCampaign,
  memberCount,
  closeCampaignModal,
  onSave,
}: {
  editingCampaign: Campaign | null;
  memberCount: number;
  closeCampaignModal: () => void;
  onSave: (input: CampaignInput, editingId?: string) => void;
}) {
  const [title, setTitle] = useState(editingCampaign?.title ?? "");
  const [shortTitle, setShortTitle] = useState(
    editingCampaign?.shortTitle ?? ""
  );
  const [amountPerPerson, setAmountPerPerson] = useState(
    editingCampaign ? String(editingCampaign.amountPerPerson) : "200"
  );
  const [googleFormUrl, setGoogleFormUrl] = useState(
    editingCampaign?.googleFormUrl ?? ""
  );

  const numericAmount = Number(amountPerPerson) || 0;
  const expectedTotal = numericAmount * memberCount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || numericAmount <= 0) return;

    onSave(
      {
        title,
        shortTitle: shortTitle.trim() || title.trim(),
        amountPerPerson: numericAmount,
        googleFormUrl: googleFormUrl.trim() || undefined,
      },
      editingCampaign?.id
    );

    closeCampaignModal();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5EAE8] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="campaign-modal-title"
                className="text-base font-bold text-gray-900"
              >
                {editingCampaign ? "แก้ไขรอบเก็บเงิน" : "สร้างรอบเก็บเงินใหม่"}
              </h2>
              <p className="text-xs text-gray-500">
                สร้างรายการติดตามยอดเก็บเงินสำหรับสมาชิกกองกลางรุ่น CE04 (
                {memberCount} คน)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCampaignModal}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              ชื่อรอบเก็บเงิน *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น ค่ากองกลางประจำเดือน ม.ค. 2570"
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              ชื่อย่อสำหรับแสดงในแท็ก
            </label>
            <input
              type="text"
              value={shortTitle}
              onChange={(e) => setShortTitle(e.target.value)}
              placeholder="เช่น ค่ากองกลาง ม.ค."
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              ยอดเรียกเก็บต่อคน (บาท) *
            </label>
            <input
              type="number"
              required
              min="1"
              value={amountPerPerson}
              onChange={(e) => setAmountPerPerson(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              ลิงก์ Google Form ของรอบนี้ (ถ้ามี)
            </label>
            <input
              type="url"
              value={googleFormUrl}
              onChange={(e) => setGoogleFormUrl(e.target.value)}
              placeholder="https://docs.google.com/forms/d/e/..."
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm placeholder:text-gray-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          <div className="rounded-xl bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
            ยอดรวมที่คาดว่าจะได้รับทั้งหมด:{" "}
            <span className="font-bold">
              ฿{expectedTotal.toLocaleString("th-TH")}
            </span>{" "}
            ({memberCount} คน × ฿{numericAmount.toLocaleString("th-TH")})
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={closeCampaignModal}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-600"
            >
              {editingCampaign ? "บันทึกการแก้ไข" : "สร้างรอบเก็บเงิน"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
