"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Menu,
  PiggyBank,
  Plus,
  UserCheck,
  X,
} from "lucide-react";
import { useCashflow } from "@/context/CashflowContext";
import { formatBaht } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/", label: "ภาพรวม" },
  { href: "/tracking", label: "เช็กยอดเก็บเงินรายคน" },
  { href: "/members", label: "จัดการสมาชิก" },
];

export default function Navbar() {
  const pathname = usePathname();
  const {
    members,
    activeUnpaidCount,
    totalUnpaidAmount,
    activeCampaign,
    openTransactionModal,
    openCampaignModal,
  } = useCashflow();

  const [showNotif, setShowNotif] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5EAE8] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-[68px] max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo */}
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <PiggyBank className="h-6 w-6 stroke-[2.2]" />
          </div>
          <span className="text-[16px] font-bold leading-tight text-gray-900">
            กองกลางรุ่น CE04
          </span>
        </Link>

        {/* Center: Navigation Links */}
        <nav className="hidden h-full items-center gap-1 md:flex" aria-label="เมนูหลัก">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex h-full items-center px-4 text-[14px] font-medium transition-colors ${
                  isActive
                    ? "font-semibold text-emerald-600"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-2 bottom-0 left-2 h-[3px] rounded-t-full bg-emerald-500" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Action Buttons, Notifications */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={openTransactionModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            บันทึกรายรับ-รายจ่าย
          </button>

          <button
            type="button"
            onClick={openCampaignModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <Plus className="h-4 w-4" />
            สร้างรอบเก็บเงิน
          </button>

          {/* Notification Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotif((prev) => !prev)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
              aria-label="การแจ้งเตือน"
            >
              <Bell className="h-[18px] w-[18px]" />
              {activeUnpaidCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                  {activeUnpaidCount}
                </span>
              )}
            </button>

            {showNotif && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E5EAE8] bg-white p-4 shadow-lg">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <span className="text-sm font-semibold text-gray-900">
                    การแจ้งเตือนกองกลางรุ่น CE04
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNotif(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 space-y-2.5 text-xs">
                  {activeUnpaidCount > 0 ? (
                    <div className="rounded-xl bg-amber-50 p-3 text-amber-900">
                      <p className="font-semibold">
                        มียอดค้างชำระ {activeUnpaidCount} คน ({formatBaht(totalUnpaidAmount, false)})
                      </p>
                      <p className="mt-1 text-amber-700">
                        รอบ: {activeCampaign?.title ?? "รอบเก็บเงินปัจจุบัน"}
                      </p>
                      <Link
                        href="/tracking"
                        onClick={() => setShowNotif(false)}
                        className="mt-2 inline-block font-semibold text-amber-800 underline"
                      >
                        ไปหน้าเช็กยอดรายคน →
                      </Link>
                    </div>
                  ) : activeCampaign && members.length > 0 ? (
                    <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-emerald-800">
                      <UserCheck className="h-4 w-4 shrink-0" />
                      <span>เก็บเงินครบทุกคนในรอบปัจจุบันแล้ว!</span>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-gray-50 p-3 text-center text-gray-500">
                      ยังไม่มีการแจ้งเตือนในขณะนี้
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-gray-700 lg:hidden"
          aria-label="เปิดเมนู"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-gray-100 bg-white px-4 py-4 shadow-sm lg:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    isActive
                      ? "bg-emerald-50 font-semibold text-emerald-700"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 border-t border-gray-100 pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openTransactionModal();
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              บันทึกรายรับ-รายจ่าย
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openCampaignModal();
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700"
            >
              <Plus className="h-4 w-4" />
              สร้างรอบเก็บเงิน
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
