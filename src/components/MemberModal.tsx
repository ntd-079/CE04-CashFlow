"use client";

import React, { useState } from "react";
import { UserPlus, X } from "lucide-react";
import type { Member, MemberGender } from "@/types/database";

interface MemberModalProps {
  editingMember: Member | null;
  nextOrderNo: number;
  onClose: () => void;
  onSave: (data: Omit<Member, "id" | "createdAt">, editingId?: string) => void;
}

export default function MemberModal({
  editingMember,
  nextOrderNo,
  onClose,
  onSave,
}: MemberModalProps) {
  const [orderNo, setOrderNo] = useState(
    String(editingMember?.orderNo ?? nextOrderNo)
  );
  const [studentId, setStudentId] = useState(
    editingMember?.studentId ?? `66040${String(nextOrderNo).padStart(3, "0")}`
  );
  const [fullName, setFullName] = useState(editingMember?.fullName ?? "");
  const [nickname, setNickname] = useState(editingMember?.nickname ?? "");
  const [gender, setGender] = useState<MemberGender>(
    editingMember?.gender ?? "male"
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !studentId.trim()) return;

    onSave(
      {
        orderNo: Number(orderNo) || nextOrderNo,
        studentId: studentId.trim(),
        fullName: fullName.trim(),
        nickname: nickname.trim() || "-",
        gender,
      },
      editingMember?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5EAE8] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {editingMember ? "แก้ไขข้อมูลสมาชิก" : "เพิ่มสมาชิกใหม่ กองกลางรุ่น CE04"}
              </h2>
              <p className="text-xs text-gray-500">
                กรอกข้อมูลสมาชิกกองกลางรุ่น CE04
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                เลขที่ *
              </label>
              <input
                type="number"
                required
                min="1"
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                รหัสนักศึกษา *
              </label>
              <input
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="66040039"
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              ชื่อ-นามสกุล *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="เช่น ปฐมพงศ์ วงศ์เจริญ"
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                ชื่อเล่น
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="เช่น ปาล์ม"
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                เพศ
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as MemberGender)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              >
                <option value="male">ชาย</option>
                <option value="female">หญิง</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-600"
            >
              {editingMember ? "บันทึกการแก้ไข" : "เพิ่มสมาชิก"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
