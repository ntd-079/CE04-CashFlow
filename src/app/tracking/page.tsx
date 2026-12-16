"use client";

import React, { useMemo, useState } from "react";
import {
  ClipboardList,
  Copy,
  Download,
  FileText,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
} from "lucide-react";
import { useCashflow } from "@/context/CashflowContext";
import GoogleFormModal from "@/components/GoogleFormModal";
import { exportCampaignToExcel } from "@/lib/excel";
import {
  buildLineReminderMessage,
  formatBaht,
  formatOrderNo,
} from "@/lib/format";

type StatusFilter = "all" | "paid" | "unpaid";

export default function TrackingPage() {
  const {
    members,
    campaigns,
    selectedCampaignId,
    setSelectedCampaignId,
    toggleMemberPayment,
    openCampaignModal,
    openEditCampaignModal,
    updateCampaign,
    deleteCampaign,
    openSlipPreview,
    showToast,
  } = useCashflow();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [googleFormModalOpen, setGoogleFormModalOpen] = useState(false);

  const currentCampaign = useMemo(
    () =>
      campaigns.find((c) => c.id === selectedCampaignId) ?? campaigns[0],
    [campaigns, selectedCampaignId]
  );

  const stats = useMemo(() => {
    if (!currentCampaign) {
      return {
        paidMembers: [],
        unpaidMembers: [],
        percent: 0,
        collectedAmount: 0,
        targetAmount: 0,
        unpaidAmount: 0,
      };
    }

    const paidMembers = members.filter(
      (m) => currentCampaign.payments[m.id]?.status === "paid"
    );
    const unpaidMembers = members.filter(
      (m) => currentCampaign.payments[m.id]?.status !== "paid"
    );
    const total = members.length || 1;
    const percent = Math.round((paidMembers.length / total) * 100);
    const collectedAmount = paidMembers.length * currentCampaign.amountPerPerson;
    const targetAmount = members.length * currentCampaign.amountPerPerson;
    const unpaidAmount = unpaidMembers.length * currentCampaign.amountPerPerson;

    return {
      paidMembers,
      unpaidMembers,
      percent,
      collectedAmount,
      targetAmount,
      unpaidAmount,
    };
  }, [currentCampaign, members]);

  const filteredMembers = useMemo(() => {
    if (!currentCampaign) return [];
    const q = searchQuery.trim().toLowerCase();

    return members.filter((member) => {
      const isPaid = currentCampaign.payments[member.id]?.status === "paid";
      if (statusFilter === "paid" && !isPaid) return false;
      if (statusFilter === "unpaid" && isPaid) return false;

      if (!q) return true;
      return (
        String(member.orderNo).includes(q) ||
        formatOrderNo(member.orderNo).toLowerCase().includes(q) ||
        member.studentId.toLowerCase().includes(q) ||
        member.fullName.toLowerCase().includes(q) ||
        member.nickname.toLowerCase().includes(q)
      );
    });
  }, [currentCampaign, members, searchQuery, statusFilter]);

  const handleCopyOverdue = () => {
    if (!currentCampaign) return;
    const text = buildLineReminderMessage(currentCampaign, stats.unpaidMembers);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(
      stats.unpaidMembers.length > 0
        ? `คัดลอกรายชื่อคนค้างจ่าย (${stats.unpaidMembers.length} คน) สำหรับส่งใน Line แล้ว`
        : "คัดลอกข้อความแจ้งเก็บเงินครบแล้ว"
    );
  };

  const handleExportCampaign = () => {
    if (!currentCampaign) return;
    exportCampaignToExcel(currentCampaign, members);
    showToast(`ดาวน์โหลดไฟล์ Excel รอบ "${currentCampaign.shortTitle}" เรียบร้อยแล้ว`);
  };

  const handleDeleteCurrentCampaign = () => {
    if (!currentCampaign) return;
    const confirmed = window.confirm(
      `ยืนยันการลบรอบเก็บเงิน "${currentCampaign.title}" ใช่หรือไม่? ข้อมูลการเช็กยอดในรอบนี้จะถูกลบทั้งหมด`
    );
    if (confirmed) {
      deleteCampaign(currentCampaign.id);
    }
  };

  if (!currentCampaign) {
    return (
      <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[26px] font-bold tracking-tight text-gray-900">
              เช็กยอดเก็บเงินรายคน
            </h1>
            <p className="mt-0.5 text-sm text-gray-500">
              บันทึกและตรวจสอบการจ่ายเงินของเพื่อนในกองกลางรุ่น CE04
            </p>
          </div>

          <button
            type="button"
            onClick={openCampaignModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            สร้างรอบเก็บเงินใหม่
          </button>
        </div>

        <section className="mt-6 rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-gray-900">
            ยังไม่มีรอบเก็บเงินในระบบ
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            เริ่มต้นด้วยการสร้างรอบเก็บเงินใหม่เพื่อติดตามสถานะการชำระเงินรายบุคคล
          </p>
          <button
            type="button"
            onClick={openCampaignModal}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            สร้างรอบเก็บเงินแรก
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-gray-900">
            เช็กยอดเก็บเงินรายคน
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            บันทึกและตรวจสอบการจ่ายเงินของเพื่อนในกองกลางรุ่น CE04 | รอบการเก็บเงินปัจจุบัน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCampaignModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            สร้างรอบเก็บเงินใหม่
          </button>

          <button
            type="button"
            onClick={() => setGoogleFormModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm font-semibold text-emerald-700 shadow-xs transition-colors hover:bg-emerald-100/70"
          >
            <FileText className="h-4 w-4" />
            เชื่อม Google Form
          </button>

          <button
            type="button"
            onClick={handleCopyOverdue}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50"
          >
            <Copy className="h-4 w-4 text-gray-500" />
            คัดลอกรายชื่อคนค้างจ่าย
          </button>

          <button
            type="button"
            onClick={handleExportCampaign}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Campaign Tabs + Manage Active Campaign */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-0">
        <div className="flex flex-wrap items-center gap-2">
          {campaigns.map((camp) => {
            const isSelected = camp.id === currentCampaign.id;
            const unpaidCount = members.filter(
              (m) => camp.payments[m.id]?.status !== "paid"
            ).length;
            const isCompleted = unpaidCount === 0 && members.length > 0;

            return (
              <button
                key={camp.id}
                type="button"
                onClick={() => setSelectedCampaignId(camp.id)}
                className={`-mb-px inline-flex items-center gap-2 rounded-t-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                  isSelected
                    ? "border-gray-200 border-b-white bg-white font-semibold text-gray-900"
                    : "border-transparent bg-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                <span>
                  {camp.title}{" "}
                  <span className="text-xs font-normal text-gray-400">
                    ({isCompleted ? "ครบแล้ว" : "กำลังจัดเก็บ"})
                  </span>
                </span>
                {isSelected && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isCompleted
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {isCompleted ? "เก็บครบแล้ว" : "กำลังเก็บเงิน"}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mb-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEditCampaignModal(currentCampaign)}
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            แก้ไขรอบนี้
          </button>
          <button
            type="button"
            onClick={handleDeleteCurrentCampaign}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            ลบรอบนี้
          </button>
        </div>
      </div>

      {/* Campaign Summary Card */}
      <section className="mt-4 grid grid-cols-1 overflow-hidden rounded-2xl border border-[#E5EAE8] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] md:grid-cols-12">
        {/* Left: Amount per person */}
        <div className="flex flex-col justify-center border-b border-gray-100 p-5 md:col-span-3 md:border-r md:border-b-0">
          <span className="text-xs font-medium text-gray-500">ยอดที่ต้องจ่าย:</span>
          <span className="mt-1 text-xl font-bold text-gray-900">
            คนละ {formatBaht(currentCampaign.amountPerPerson, false)}
          </span>
        </div>

        {/* Center: Progress bar */}
        <div className="flex flex-col justify-center border-b border-gray-100 p-5 md:col-span-6 md:border-b-0">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-gray-600">
              จ่ายแล้ว:{" "}
              <strong className="font-bold text-gray-900">
                {stats.paidMembers.length} / {members.length} คน (
                {formatBaht(stats.collectedAmount, false)} /{" "}
                {formatBaht(stats.targetAmount, false)})
              </strong>
            </span>
            <span className="font-bold text-emerald-600">{stats.percent}%</span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
        </div>

        {/* Right: Overdue highlight box */}
        <div className="flex flex-col justify-center border-t border-amber-200/70 bg-[#FFFBEB] p-5 md:col-span-3 md:border-t-0 md:border-l">
          <span className="text-xs font-medium text-amber-800">ค้างจ่าย:</span>
          <span className="mt-1 text-lg font-bold text-amber-700">
            {stats.unpaidMembers.length} คน (
            {formatBaht(stats.unpaidAmount, false)})
          </span>
        </div>
      </section>

      {/* Filter & Actions Toolbar */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาเลขที่, รหัสนักศึกษา, ชื่อ หรือชื่อเล่น..."
              className="w-full rounded-xl border border-gray-200 bg-white py-2 pr-3 pl-9 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
            />
          </div>

          {/* Status Segmented Tabs */}
          <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 text-xs font-medium shadow-2xs">
            {(
              [
                { key: "all", label: `ทั้งหมด (${members.length})` },
                { key: "paid", label: `จ่ายแล้ว (${stats.paidMembers.length})` },
                { key: "unpaid", label: `ค้างจ่าย (${stats.unpaidMembers.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  statusFilter === tab.key
                    ? "bg-gray-100 font-semibold text-gray-900"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyOverdue}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <Copy className="h-4 w-4 text-gray-500" />
            คัดลอกรายชื่อคนค้างจ่ายส่งใน Line
          </button>
        </div>
      </div>

      {/* Student Payment Table */}
      <section className="mt-4 overflow-hidden rounded-2xl border border-[#E5EAE8] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-[#FAFBFB] text-xs font-semibold text-gray-500">
                <th className="px-5 py-3.5">เลขที่</th>
                <th className="px-4 py-3.5">รหัสนักศึกษา</th>
                <th className="px-4 py-3.5">ชื่อ-นามสกุล</th>
                <th className="px-4 py-3.5">ชื่อเล่น</th>
                <th className="px-4 py-3.5">ยอดเงิน</th>
                <th className="px-4 py-3.5">สถานะ</th>
                <th className="px-4 py-3.5">สลิปโอนเงิน</th>
                <th className="px-4 py-3.5">วันที่จ่าย</th>
                <th className="px-5 py-3.5 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredMembers.length > 0 ? (
                filteredMembers.map((member) => {
                  const payment = currentCampaign.payments[member.id];
                  const isPaid = payment?.status === "paid";

                  return (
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
                      <td className="whitespace-nowrap px-4 py-3.5 font-medium text-gray-800">
                        {formatBaht(currentCampaign.amountPerPerson, false)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {isPaid ? (
                          <span className="inline-flex rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold text-white">
                            จ่ายแล้ว
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white">
                            ค้างจ่าย
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {isPaid ? (
                          <button
                            type="button"
                            onClick={() =>
                              openSlipPreview({
                                title: currentCampaign.title,
                                subtitle: `${formatOrderNo(member.orderNo)} ${member.fullName} (${member.nickname})`,
                                amount: currentCampaign.amountPerPerson,
                                date: payment.paidAt ?? "14 ธ.ค. 15:30",
                                reference:
                                  payment.slipRef ?? `SLIP-${member.studentId}`,
                                imageUrl: payment.slipUrl,
                                note: `รหัสนักศึกษา ${member.studentId}`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <QrCode className="h-3.5 w-3.5 text-gray-500" />
                            ดูสลิป
                          </button>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-gray-600">
                        {isPaid ? payment.paidAt ?? "-" : "-"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        {isPaid ? (
                          <button
                            type="button"
                            onClick={() =>
                              toggleMemberPayment(
                                currentCampaign.id,
                                member.id,
                                false
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                            title="คลิกเพื่อเปลี่ยนกลับเป็นค้างจ่าย"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            แก้ไข
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              toggleMemberPayment(
                                currentCampaign.id,
                                member.id,
                                true
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            ยืนยันการจ่าย
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-10 text-center text-sm text-gray-400"
                  >
                    {members.length === 0
                      ? "ยังไม่มีรายชื่อสมาชิกในระบบ กรุณาเพิ่มสมาชิกที่หน้าจัดการสมาชิก"
                      : "ไม่พบรายชื่อนักศึกษาที่ตรงกับเงื่อนไขการค้นหา"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Overdue Summary Bar */}
      <section className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#E5EAE8] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div className="text-sm text-gray-800">
            {members.length === 0 ? (
              <p className="text-gray-500">
                ยังไม่มีรายชื่อสมาชิกในระบบสำหรับติดตามยอดเก็บเงิน
              </p>
            ) : stats.unpaidMembers.length > 0 ? (
              <p>
                <strong className="font-bold text-gray-900">
                  รายชื่อคนค้างจ่าย{currentCampaign.shortTitle} (
                  {stats.unpaidMembers.length} คน):
                </strong>{" "}
                เลขที่{" "}
                {stats.unpaidMembers.map((m) => m.orderNo).join(", ")}
              </p>
            ) : (
              <p className="font-semibold text-emerald-700">
                สมาชิกกองกลางรุ่น CE04 ชำระเงินรอบ {currentCampaign.shortTitle} ครบทุกคนแล้ว!
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyOverdue}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
        >
          <Copy className="h-3.5 w-3.5 text-gray-500" />
          คัดลอกข้อความไปทวงใน Line
        </button>
      </section>

      {googleFormModalOpen && (
        <GoogleFormModal
          key={currentCampaign.id}
          campaign={currentCampaign}
          onSaveFormUrl={(url) =>
            updateCampaign(currentCampaign.id, {
              title: currentCampaign.title,
              shortTitle: currentCampaign.shortTitle,
              amountPerPerson: currentCampaign.amountPerPerson,
              googleFormUrl: url || undefined,
            })
          }
          onClose={() => setGoogleFormModalOpen(false)}
          onCopied={(msg) => showToast(msg)}
        />
      )}
    </main>
  );
}
