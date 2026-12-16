"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useCashflow } from "@/context/CashflowContext";
import { formatBaht } from "@/lib/format";

export default function StudentSearchBox() {
  const { members, campaigns, toggleMemberPayment, showToast } = useCashflow();
  const [query, setQuery] = useState("");

  const matchedStudent = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Default preview: first unpaid member in active campaign (e.g. No. 02 จิรพัฒน์ ต้นไม้)
      const firstUnpaid = members.find((m) =>
        campaigns.some((c) => c.payments[m.id]?.status !== "paid")
      );
      return firstUnpaid ?? members[0] ?? null;
    }

    return (
      members.find(
        (m) =>
          String(m.orderNo) === q ||
          String(m.orderNo).padStart(2, "0") === q ||
          m.studentId.toLowerCase().includes(q) ||
          m.fullName.toLowerCase().includes(q) ||
          m.nickname.toLowerCase().includes(q)
      ) ?? null
    );
  }, [members, campaigns, query]);

  const unpaidCampaigns = useMemo(() => {
    if (!matchedStudent) return [];
    return campaigns.filter(
      (c) => c.payments[matchedStudent.id]?.status !== "paid"
    );
  }, [campaigns, matchedStudent]);

  const totalOwed = unpaidCampaigns.reduce((sum, c) => sum + c.amountPerPerson, 0);

  const handleNotifyOrPay = () => {
    if (!matchedStudent || unpaidCampaigns.length === 0) return;
    const firstCampaign = unpaidCampaigns[0];
    const formSuffix = firstCampaign.googleFormUrl
      ? `\nส่งสลิปได้ที่: ${firstCampaign.googleFormUrl}`
      : "";
    const message = `แจ้งชำระเงิน ${firstCampaign.title} ของเลขที่ ${String(
      matchedStudent.orderNo
    ).padStart(2, "0")} ${matchedStudent.fullName} (${
      matchedStudent.nickname
    }) ยอด ${formatBaht(totalOwed, false)}${formSuffix}`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(message).catch(() => {});
    }
    showToast(`คัดลอกข้อความแจ้งชำระของ "${matchedStudent.nickname}" แล้ว`);
  };

  return (
    <div className="rounded-2xl border border-[#E5EAE8] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
      <h2 className="text-[16px] font-bold text-gray-900">ค้นหาสถานะรายบุคคล</h2>

      <div className="mt-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="กรอกเลขที่, รหัสนักศึกษา หรือชื่อเล่น เพื่อเช็กยอดค้าง"
          className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
        />
        <p className="mt-1.5 text-xs text-gray-400">
          ค้นหาด้วยเลขที่ รหัสนักศึกษา ชื่อ หรือชื่อเล่น
        </p>
      </div>

      {matchedStudent ? (
        <div className="mt-4 rounded-xl border border-gray-100 bg-[#F8FAF9] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-gray-900">
                เลขที่ {String(matchedStudent.orderNo).padStart(2, "0")} -{" "}
                {matchedStudent.fullName.split(" ")[0]} ({matchedStudent.nickname})
              </p>
              <p className="text-[11px] text-gray-400">
                รหัส {matchedStudent.studentId}
              </p>

              {unpaidCampaigns.length > 0 ? (
                <>
                  <p className="mt-2 text-xs font-medium text-gray-600">
                    ยอดค้าง:{" "}
                    <span className="font-bold text-amber-600">
                      {formatBaht(totalOwed)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    ค้าง: {unpaidCampaigns.map((c) => c.shortTitle).join(", ")}
                  </p>
                </>
              ) : (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  ไม่มียอดค้างชำระ
                </div>
              )}
            </div>

            {unpaidCampaigns.length > 0 && (
              <div className="flex shrink-0 flex-col gap-1.5">
                <button
                  type="button"
                  onClick={handleNotifyOrPay}
                  className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                >
                  แจ้งชำระ
                </button>
                <button
                  type="button"
                  onClick={() =>
                    toggleMemberPayment(
                      unpaidCampaigns[0].id,
                      matchedStudent.id,
                      true
                    )
                  }
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  ติ๊กจ่ายแล้ว
                </button>
              </div>
            )}
          </div>
        </div>
      ) : members.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-gray-200 p-4 text-center text-xs text-gray-400">
          ยังไม่มีข้อมูลสมาชิกในระบบ
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-gray-200 p-4 text-center text-xs text-gray-500">
          ไม่พบนักศึกษาที่ตรงกับคำค้นหา &ldquo;{query}&rdquo;
        </div>
      )}
    </div>
  );
}
