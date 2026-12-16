"use client";

import React, { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useCashflow } from "@/context/CashflowContext";
import MemberModal from "@/components/MemberModal";
import ImportMembersModal from "@/components/ImportMembersModal";
import type { Member } from "@/types/database";
import { formatOrderNo } from "@/lib/format";
import { exportMembersToExcel } from "@/lib/excel";

type GenderFilter = "all" | "male" | "female";
const PAGE_SIZE = 10;

export default function MembersPage() {
  const {
    members,
    lastUpdatedLabel,
    addMember,
    updateMember,
    deleteMember,
    importMembers,
    resetAllData,
    showToast,
  } = useCashflow();

  const [searchQuery, setSearchQuery] = useState("");
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);

  // Member add/edit & Excel import modals
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const stats = useMemo(() => {
    const maleCount = members.filter((m) => m.gender === "male").length;
    const femaleCount = members.filter((m) => m.gender === "female").length;

    return {
      maleCount,
      femaleCount,
    };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (genderFilter !== "all" && m.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        String(m.orderNo).includes(q) ||
        formatOrderNo(m.orderNo).toLowerCase().includes(q) ||
        m.studentId.toLowerCase().includes(q) ||
        m.fullName.toLowerCase().includes(q) ||
        m.nickname.toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, genderFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMembers = filteredMembers.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const nextOrderNo = useMemo(
    () => members.reduce((max, m) => Math.max(max, m.orderNo), 0) + 1,
    [members]
  );

  const handleOpenAddModal = () => {
    setEditingMember(null);
    setMemberModalOpen(true);
  };

  const handleOpenEditModal = (member: Member) => {
    setEditingMember(member);
    setMemberModalOpen(true);
  };

  const handleSaveMember = (
    data: Omit<Member, "id" | "createdAt">,
    editingId?: string
  ) => {
    if (editingId && editingMember) {
      updateMember({
        ...editingMember,
        ...data,
      });
    } else {
      addMember(data);
    }
  };

  const handleDeleteMember = (member: Member) => {
    const confirmed = window.confirm(
      `ยืนยันการลบ "${member.fullName} (${member.nickname})" ออกจากรายชื่อสมาชิกกองกลางรุ่น CE04?`
    );
    if (confirmed) {
      deleteMember(member.id);
    }
  };

  const handleExportMembers = () => {
    if (members.length === 0) {
      showToast("ยังไม่มีข้อมูลสมาชิกสำหรับสำรองข้อมูล");
      return;
    }
    exportMembersToExcel(members);
    showToast("สำรองข้อมูลสมาชิกกองกลางรุ่น CE04 เป็นไฟล์ .xlsx เรียบร้อยแล้ว");
  };

  const handleResetData = () => {
    const confirmed = window.confirm(
      "ต้องการล้างข้อมูลทั้งหมดและกลับไปเป็นค่าเริ่มต้น (ไม่มีข้อมูล) ใช่หรือไม่?"
    );
    if (confirmed) {
      resetAllData();
    }
  };

  const startIndex =
    filteredMembers.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safePage * PAGE_SIZE, filteredMembers.length);

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-gray-900">
            จัดการสมาชิก กองกลางรุ่น CE04
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            รายชื่อสมาชิกทั้งหมด {members.length} คน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            เพิ่มสมาชิกใหม่
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50"
          >
            <Upload className="h-4 w-4 text-gray-500" />
            นำเข้าจาก Excel / CSV
          </button>

          <button
            type="button"
            onClick={handleExportMembers}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            สำรองข้อมูล (.xlsx)
          </button>

          <button
            type="button"
            onClick={handleResetData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 shadow-xs transition-colors hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" />
            ล้างข้อมูลเริ่มต้นใหม่
          </button>
        </div>
      </div>

      {/* Full-Width Content: 2 Mini KPI Cards + Members Table */}
      <div className="mt-6 flex flex-col gap-6">
          {/* 2 Mini KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
              <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
                <Users className="h-4 w-4 text-emerald-500" />
                <span>จำนวนสมาชิกทั้งหมด</span>
              </div>
              <p className="mt-2.5 text-2xl font-bold text-gray-900">
                {members.length} คน
              </p>
              <p className="mt-1.5 text-xs text-gray-500">
                ชาย {stats.maleCount} คน • หญิง {stats.femaleCount} คน
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
              <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
                <RefreshCw className="h-4 w-4 text-emerald-500" />
                <span>อัปเดตข้อมูลล่าสุด</span>
              </div>
              <p className="mt-2.5 text-2xl font-bold text-gray-900">
                {lastUpdatedLabel}
              </p>
              <p className="mt-1.5 text-xs text-gray-500">
                {members.length > 0
                  ? `ซิงก์กับฐานข้อมูลแล้ว (${members.length} คน)`
                  : "ยังไม่มีข้อมูล"}
              </p>
            </div>
          </div>

          {/* Members Table Card */}
          <section className="overflow-hidden rounded-2xl border border-[#E5EAE8] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="ค้นหาชื่อ, เลขที่ หรือรหัสนักศึกษา..."
                  className="w-full rounded-xl border border-gray-200 bg-white py-2 pr-3 pl-9 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 text-xs font-medium">
                {(
                  [
                    { key: "all", label: `ทั้งหมด (${members.length})` },
                    { key: "male", label: `ชาย (${stats.maleCount})` },
                    { key: "female", label: `หญิง (${stats.femaleCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setGenderFilter(tab.key);
                      setCurrentPage(1);
                    }}
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
                      genderFilter === tab.key
                        ? "bg-white font-semibold text-gray-900 shadow-xs"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-[#FAFBFB] text-xs font-semibold text-gray-500">
                    <th className="px-5 py-3.5">เลขที่</th>
                    <th className="px-4 py-3.5">รหัสนักศึกษา</th>
                    <th className="px-4 py-3.5">ชื่อ-นามสกุล</th>
                    <th className="px-4 py-3.5">ชื่อเล่น</th>
                    <th className="px-4 py-3.5">เพศ</th>
                    <th className="px-5 py-3.5 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedMembers.length > 0 ? (
                    paginatedMembers.map((member) => (
                      <tr
                        key={member.id}
                        className="transition-colors hover:bg-gray-50/70"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-gray-700">
                          {formatOrderNo(member.orderNo)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[13px] text-gray-600">
                          {member.studentId}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-gray-900">
                          {member.fullName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-gray-600">
                          {member.nickname}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          {member.gender === "male" ? (
                            <span className="inline-flex rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                              ชาย
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-pink-50 px-3 py-1 text-xs font-semibold text-pink-700">
                              หญิง
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(member)}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              แก้ไข
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteMember(member)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-10 text-center text-sm text-gray-400"
                      >
                        {members.length === 0
                          ? "ยังไม่มีข้อมูลสมาชิกในระบบ กดปุ่ม \"เพิ่มสมาชิกใหม่\" หรือนำเข้าจากไฟล์ Excel / CSV"
                          : "ไม่พบรายชื่อสมาชิกที่ตรงกับคำค้นหา"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-100 px-5 py-3.5 sm:flex-row">
              <p className="text-xs text-gray-500">
                แสดง {startIndex}-{endIndex} จาก {filteredMembers.length} คน
              </p>

              <div className="flex items-center gap-1 text-xs font-medium">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`h-8 min-w-8 rounded-lg px-2.5 transition-colors ${
                        safePage === page
                          ? "border border-emerald-200 bg-emerald-50 font-bold text-emerald-700"
                          : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="ml-1 rounded-lg px-2.5 py-1.5 text-gray-600 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ถัดไป
                </button>
              </div>
            </div>
          </section>
      </div>

      {/* Add / Edit Member Modal */}
      {memberModalOpen && (
        <MemberModal
          key={editingMember?.id ?? "new-member"}
          editingMember={editingMember}
          nextOrderNo={nextOrderNo}
          onClose={() => setMemberModalOpen(false)}
          onSave={handleSaveMember}
        />
      )}

      {/* Excel / CSV Import Modal */}
      {importModalOpen && (
        <ImportMembersModal
          existingMembers={members}
          nextOrderNo={nextOrderNo}
          onClose={() => setImportModalOpen(false)}
          onConfirmImport={(imported, options) => {
            importMembers(imported, options);
            setCurrentPage(1);
          }}
        />
      )}
    </main>
  );
}
