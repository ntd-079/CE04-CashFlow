"use client";

import React from "react";
import { CheckCircle2, ExternalLink, QrCode, X } from "lucide-react";
import { useCashflow } from "@/context/CashflowContext";
import { formatBaht } from "@/lib/format";

function extractGoogleDriveFileId(url: string): string | null {
  const match =
    url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export default function SlipModal() {
  const { slipPreview, closeSlipPreview } = useCashflow();

  if (!slipPreview) return null;

  const rawImageUrl = slipPreview.imageUrl;
  const driveFileId = rawImageUrl ? extractGoogleDriveFileId(rawImageUrl) : null;
  const displayImgSrc = driveFileId
    ? `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000`
    : rawImageUrl;
  const externalDriveUrl = driveFileId
    ? `https://drive.google.com/file/d/${driveFileId}/view`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#E5EAE8] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <h3 className="text-base font-bold text-gray-900">หลักฐานสลิปโอนเงิน</h3>
          <button
            type="button"
            onClick={closeSlipPreview}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {displayImgSrc ? (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={displayImgSrc}
                  alt={`สลิป ${slipPreview.title}`}
                  className="mx-auto max-h-[380px] w-auto rounded-xl object-contain"
                />
                {externalDriveUrl && (
                  <div className="mt-2 text-center">
                    <a
                      href={externalDriveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-2xs ring-1 ring-gray-200 hover:bg-emerald-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      เปิดรูปสลิปต้นฉบับบน Google Drive
                    </a>
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-2xl border border-gray-100 bg-[#FAFBFB] p-4 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">รายการ</span>
                  <span className="text-right font-semibold text-gray-900">
                    {slipPreview.title}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">จำนวนเงิน</span>
                  <span className="text-right font-bold text-emerald-700">
                    {formatBaht(slipPreview.amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">วันที่</span>
                  <span className="text-right font-medium text-gray-700">
                    {slipPreview.date}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">หมวดหมู่ / ผู้ทำรายการ</span>
                  <span className="text-right font-medium text-gray-700">
                    {slipPreview.subtitle}
                  </span>
                </div>
                {slipPreview.note && (
                  <div className="border-t border-dashed border-gray-200 pt-2 text-gray-500">
                    <span className="block font-medium text-gray-700">หมายเหตุ:</span>
                    <span>{slipPreview.note}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-100 bg-gradient-to-b from-emerald-50/70 to-white p-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="mt-2.5 text-sm font-bold text-emerald-700">โอนเงินสำเร็จ</p>
              <p className="mt-1 text-xs text-gray-500">{slipPreview.date}</p>

              <p className="mt-4 text-3xl font-bold tracking-tight text-gray-900">
                {formatBaht(slipPreview.amount)}
              </p>

              <div className="mt-4 space-y-2 border-t border-dashed border-gray-200 pt-4 text-left text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">รายการ</span>
                  <span className="text-right font-semibold text-gray-800">
                    {slipPreview.title}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">ผู้ทำรายการ</span>
                  <span className="text-right font-medium text-gray-700">
                    {slipPreview.subtitle}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">รหัสอ้างอิง</span>
                  <span className="font-mono text-[11px] font-medium text-gray-700">
                    {slipPreview.reference}
                  </span>
                </div>
                {slipPreview.note && (
                  <div className="pt-1 text-gray-500">
                    <span className="block font-medium text-gray-700">หมายเหตุ:</span>
                    <span>{slipPreview.note}</span>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-gray-50 py-2.5 text-xs text-gray-500">
                <QrCode className="h-4 w-4 text-gray-400" />
                <span>ยืนยันหลักฐานโดยกองกลางรุ่น CE04</span>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 px-6 py-4">
          <button
            type="button"
            onClick={closeSlipPreview}
            className="w-full rounded-xl bg-gray-900 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
