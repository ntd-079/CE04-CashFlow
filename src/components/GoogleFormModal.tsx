"use client";

import React, { useMemo, useState } from "react";
import { Check, Code2, Copy, ExternalLink, FileText, Save, X } from "lucide-react";
import type { Campaign } from "@/types/database";
import { supabasePublicKey, supabasePublicUrl } from "@/lib/supabase";

interface GoogleFormModalProps {
  campaign: Campaign;
  onSaveFormUrl: (url: string) => void;
  onClose: () => void;
  onCopied: (message: string) => void;
}

const SQL_SETUP_COLUMNS = `alter table campaign_payments add column if not exists slip_url text;
alter table campaigns add column if not exists google_form_url text;`;

export default function GoogleFormModal({
  campaign,
  onSaveFormUrl,
  onClose,
  onCopied,
}: GoogleFormModalProps) {
  const [formUrlInput, setFormUrlInput] = useState(
    campaign.googleFormUrl ?? ""
  );
  const [copiedFormUrl, setCopiedFormUrl] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const trimmedFormUrl = formUrlInput.trim();
  const isUrlChanged = trimmedFormUrl !== (campaign.googleFormUrl ?? "");

  const generatedScript = useMemo(() => {
    const safeUrl = supabasePublicUrl || "https://YOUR_PROJECT.supabase.co";
    const safeKey = supabasePublicKey || "YOUR_SUPABASE_PUBLISHABLE_KEY";

    return `// ==========================================================
// Google Apps Script เชื่อม Google Form -> กองกลางรุ่น CE04 (Supabase)
// สำหรับรอบเก็บเงิน: ${campaign.title}
// จับคู่สมาชิกอัตโนมัติจากรหัสนักศึกษา / ชื่อ-นามสกุล / ชื่อเล่น / เลขที่
// และดึงไฟล์รูปสลิปจากคำถามแบบ File Upload อัตโนมัติ
// ==========================================================

const SUPABASE_URL = ${JSON.stringify(safeUrl)};
const SUPABASE_KEY = ${JSON.stringify(safeKey)};

// ล็อกเป้าหมายเฉพาะรอบเก็บเงินนี้เท่านั้น
const TARGET_CAMPAIGN_ID = ${JSON.stringify(campaign.id)};

function getSupabaseHeaders_(extra) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: "Bearer " + SUPABASE_KEY,
    "Content-Type": "application/json",
  };
  if (extra) {
    Object.keys(extra).forEach(function (k) {
      headers[k] = extra[k];
    });
  }
  return headers;
}

function formatThaiNow_() {
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const now = new Date();
  const d = String(now.getDate()).padStart(2, "0");
  const m = months[now.getMonth()];
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return {
    paidAt: d + " " + m + " " + hh + ":" + mm,
    dateLabel: d + " " + m + " " + (now.getFullYear() + 543),
  };
}

function extractDriveFileId_(rawValue) {
  if (!rawValue) return "";
  if (Array.isArray(rawValue)) {
    return rawValue.length > 0 ? extractDriveFileId_(rawValue[0]) : "";
  }
  const str = String(rawValue).trim();
  if (!str) return "";
  const match =
    str.match(/\\/file\\/d\\/([a-zA-Z0-9_-]+)/) ||
    str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(str)) return str;
  return "";
}

function buildPublicSlipUrl_(rawSlipValue) {
  const fileId = extractDriveFileId_(rawSlipValue);
  if (!fileId) return null;
  try {
    const file = DriveApp.getFileById(fileId);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    Logger.log("ไม่สามารถเปิดแชร์ไฟล์อัตโนมัติได้: " + err);
  }
  return "https://drive.google.com/file/d/" + fileId + "/view";
}

function isDriveFileValue_(val) {
  if (!val) return false;
  if (Array.isArray(val)) {
    return val.length > 0 && isDriveFileValue_(val[0]);
  }
  const s = String(val).trim();
  if (!s) return false;
  if (s.indexOf("drive.google.com") !== -1) return true;
  if (/^[a-zA-Z0-9_-]{25,}$/.test(s)) return true;
  return false;
}

function extractAnswers_(e) {
  const textAnswers = [];
  let rawSlip = null;

  let formResponse = e && e.response ? e.response : null;

  // หากกด Run onFormSubmit() ด้วยตัวเอง (ไม่มี e) ให้ดึงคำตอบล่าสุดจากฟอร์มมาทดสอบอัตโนมัติ
  if (!formResponse && (!e || (!e.namedValues && !e.values))) {
    try {
      const form = FormApp.getActiveForm();
      if (form) {
        const allResponses = form.getResponses();
        if (allResponses.length > 0) {
          formResponse = allResponses[allResponses.length - 1];
        }
      }
    } catch (err) {
      Logger.log("ไม่สามารถอ่านคำตอบล่าสุดจาก FormApp: " + err);
    }
  }

  // กรณีรัน Trigger จาก Google Form โดยตรง
  if (formResponse && typeof formResponse.getItemResponses === "function") {
    const items = formResponse.getItemResponses();
    Logger.log("จำนวนคำตอบที่ได้รับจาก Form: " + items.length);
    for (let i = 0; i < items.length; i++) {
      const item = items[i].getItem();
      const type = item.getType();
      const title = String(item.getTitle() || "").trim();
      const answer = items[i].getResponse();
      Logger.log("คำถาม[" + i + "] (" + type + ") " + title + " => " + JSON.stringify(answer));

      if (type === FormApp.ItemType.FILE_UPLOAD || isDriveFileValue_(answer)) {
        if (!rawSlip && answer) rawSlip = answer;
        continue;
      }

      if (Array.isArray(answer)) {
        answer.forEach(function (v) {
          const s = String(v || "").trim();
          if (s) textAnswers.push(s);
        });
      } else {
        const s = String(answer || "").trim();
        if (s) textAnswers.push(s);
      }
    }
  }
  // กรณีรัน Trigger จาก Google Sheet ที่ผูกกับ Form (namedValues)
  else if (e && e.namedValues) {
    const keys = Object.keys(e.namedValues);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k === "Timestamp" || k === "ประทับเวลา") continue;
      const val = e.namedValues[k] ? String(e.namedValues[k][0] || "").trim() : "";
      if (!val) continue;

      if (!rawSlip && isDriveFileValue_(val)) {
        rawSlip = val;
      } else {
        textAnswers.push(val);
      }
    }
  }
  // กรณี Google Sheet ส่งมาเป็น e.values
  else if (e && Array.isArray(e.values)) {
    for (let i = 1; i < e.values.length; i++) {
      const val = String(e.values[i] || "").trim();
      if (!val) continue;
      if (!rawSlip && isDriveFileValue_(val)) {
        rawSlip = val;
      } else {
        textAnswers.push(val);
      }
    }
  }

  return { textAnswers: textAnswers, rawSlip: rawSlip };
}

function normalizeThaiText_(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/^(นางสาว|น\\.ส\\.|นาง|นาย|ด\\.ช\\.|ด\\.ญ\\.)\\s*/i, "")
    .replace(/\\s+/g, "");
}

function findMatchingMember_(members, textAnswers) {
  // 1. จับคู่จากรหัสนักศึกษา (แม่นยำที่สุด)
  for (let a = 0; a < textAnswers.length; a++) {
    const q = textAnswers[a].trim().toLowerCase();
    const digitsOnly = q.replace(/[^\\d]/g, "");
    if (digitsOnly.length < 5) continue;

    for (let i = 0; i < members.length; i++) {
      const sid = String(members[i].student_id || "").trim().toLowerCase();
      const sidDigits = sid.replace(/[^\\d]/g, "");
      if (sid === q || (sidDigits && sidDigits === digitsOnly)) {
        return members[i];
      }
    }
  }

  // 2. จับคู่จากชื่อ-นามสกุล (รองรับมี/ไม่มีคำนำหน้า และเว้นวรรคไม่เท่ากัน)
  for (let a = 0; a < textAnswers.length; a++) {
    const q = normalizeThaiText_(textAnswers[a]);
    if (q.length < 2) continue;

    for (let i = 0; i < members.length; i++) {
      const name = normalizeThaiText_(members[i].full_name);
      if (name && (name === q || name.indexOf(q) !== -1 || q.indexOf(name) !== -1)) {
        return members[i];
      }
    }
  }

  // 3. จับคู่จากชื่อเล่น หรือ เลขที่
  for (let a = 0; a < textAnswers.length; a++) {
    const q = textAnswers[a].trim().toLowerCase();
    const orderDigits = q.replace(/[^\\d]/g, "");

    for (let i = 0; i < members.length; i++) {
      const nick = String(members[i].nickname || "").trim().toLowerCase();
      if (nick && nick !== "-" && nick === q) {
        return members[i];
      }
      if (orderDigits && String(members[i].order_no) === String(Number(orderDigits))) {
        return members[i];
      }
    }
  }

  return null;
}

function onFormSubmit(e) {
  const extracted = extractAnswers_(e);
  if (extracted.textAnswers.length === 0) {
    Logger.log("ไม่พบข้อมูลรหัสนักศึกษาหรือชื่อในคำตอบของฟอร์ม");
    return;
  }

  // 1. ดึงรายชื่อสมาชิกทั้งหมดจาก Supabase
  const memRes = UrlFetchApp.fetch(
    SUPABASE_URL + "/rest/v1/members?select=id,order_no,student_id,full_name,nickname",
    { method: "get", headers: getSupabaseHeaders_() }
  );
  const members = JSON.parse(memRes.getContentText());
  const matchedMember = findMatchingMember_(members, extracted.textAnswers);
  if (!matchedMember) {
    Logger.log("ไม่พบสมาชิกที่ตรงกับคำตอบ: " + JSON.stringify(extracted.textAnswers));
    return;
  }

  // 2. บันทึกสถานะเป็น "จ่ายแล้ว" (paid) เฉพาะรอบเก็บเงินนี้
  const thaiNow = formatThaiNow_();
  const slipUrl = buildPublicSlipUrl_(extracted.rawSlip);
  const slipRef = "GFORM-" + matchedMember.student_id + "-" + String(Date.now()).slice(-4);

  const payload = {
    campaign_id: TARGET_CAMPAIGN_ID,
    member_id: matchedMember.id,
    status: "paid",
    paid_at: thaiNow.paidAt,
    slip_ref: slipRef,
  };
  if (slipUrl) {
    payload.slip_url = slipUrl;
  }

  let upsertRes = UrlFetchApp.fetch(
    SUPABASE_URL + "/rest/v1/campaign_payments?on_conflict=campaign_id,member_id",
    {
      method: "post",
      headers: getSupabaseHeaders_({ Prefer: "resolution=merge-duplicates" }),
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    }
  );

  // หากยังไม่ได้เพิ่มคอลัมน์ slip_url ให้ลองบันทึกซ้ำโดยไม่ส่ง slip_url
  if (upsertRes.getResponseCode() >= 400 && payload.slip_url) {
    delete payload.slip_url;
    upsertRes = UrlFetchApp.fetch(
      SUPABASE_URL + "/rest/v1/campaign_payments?on_conflict=campaign_id,member_id",
      {
        method: "post",
        headers: getSupabaseHeaders_({ Prefer: "resolution=merge-duplicates" }),
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
      }
    );
  }

  if (upsertRes.getResponseCode() >= 400) {
    Logger.log("บันทึกไม่สำเร็จ: " + upsertRes.getContentText());
    return;
  }

  // 3. เช็กว่าจ่ายครบทุกคนแล้วหรือยัง เพื่ออัปเดตสถานะรอบเก็บเงิน
  const payRes = UrlFetchApp.fetch(
    SUPABASE_URL + "/rest/v1/campaign_payments?select=member_id,status&campaign_id=eq." + encodeURIComponent(TARGET_CAMPAIGN_ID),
    { method: "get", headers: getSupabaseHeaders_() }
  );
  const payments = JSON.parse(payRes.getContentText());
  const paidSet = {};
  payments.forEach(function (p) {
    if (p.status === "paid") paidSet[p.member_id] = true;
  });
  const allPaid = members.length > 0 && members.every(function (m) { return !!paidSet[m.id]; });

  if (allPaid) {
    UrlFetchApp.fetch(
      SUPABASE_URL + "/rest/v1/campaigns?id=eq." + encodeURIComponent(TARGET_CAMPAIGN_ID),
      {
        method: "patch",
        headers: getSupabaseHeaders_(),
        payload: JSON.stringify({ status: "completed" }),
      }
    );
  }

  Logger.log("อัปเดตจ่ายแล้วสำเร็จ: " + matchedMember.full_name);
}

// ใช้กด Run ทดสอบดึงคำตอบล่าสุดที่ส่งเข้ามาในฟอร์มได้เลยโดยไม่ต้องกรอกใหม่
function syncLatestResponse() {
  onFormSubmit(null);
}

// ใช้กด Run ทดสอบการเชื่อมต่อในหน้า Apps Script ได้ทันที
function testConnection() {
  const res = UrlFetchApp.fetch(
    SUPABASE_URL + "/rest/v1/members?select=id,student_id,full_name&limit=3",
    { method: "get", headers: getSupabaseHeaders_() }
  );
  Logger.log("Status: " + res.getResponseCode() + " | Data: " + res.getContentText());
}`;
  }, [campaign.id, campaign.title]);

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveFormUrl(trimmedFormUrl);
  };

  const handleCopyFormUrl = () => {
    if (!trimmedFormUrl) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(trimmedFormUrl).catch(() => {});
    }
    setCopiedFormUrl(true);
    onCopied(`คัดลอกลิงก์ Google Form ของรอบ "${campaign.shortTitle}" แล้ว`);
    window.setTimeout(() => setCopiedFormUrl(false), 2500);
  };

  const handleCopyScript = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(generatedScript).catch(() => {});
    }
    setCopiedScript(true);
    onCopied(`คัดลอกโค้ด Apps Script สำหรับรอบ "${campaign.shortTitle}" แล้ว`);
    window.setTimeout(() => setCopiedScript(false), 2500);
  };

  const handleCopySql = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(SQL_SETUP_COLUMNS).catch(() => {});
    }
    setCopiedSql(true);
    onCopied("คัดลอกคำสั่ง SQL แล้ว");
    window.setTimeout(() => setCopiedSql(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-form-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E5EAE8] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="google-form-modal-title"
                className="text-base font-bold text-gray-900"
              >
                เชื่อม Google Form เฉพาะรอบ: {campaign.title}
              </h2>
              <p className="text-xs text-gray-500">
                แต่ละรอบเก็บเงินสามารถผูก Google Form แยกกันได้ สคริปต์ด้านล่างจะอัปเดตเฉพาะรอบนี้เท่านั้น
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
          {/* Per-Campaign Google Form URL Input */}
          <form
            onSubmit={handleSaveUrl}
            className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4"
          >
            <label className="block text-xs font-bold text-emerald-950">
              1) ลิงก์ Google Form ของรอบ &ldquo;{campaign.shortTitle}&rdquo; (แนบอัตโนมัติเวลาคัดลอกข้อความทวงใน Line)
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={formUrlInput}
                onChange={(e) => setFormUrlInput(e.target.value)}
                placeholder="วางลิงก์ https://docs.google.com/forms/d/e/... ของรอบนี้"
                className="flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!isUrlChanged}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" />
                บันทึกลิงก์
              </button>
            </div>

            {trimmedFormUrl && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyFormUrl}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  {copiedFormUrl ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      คัดลอกลิงก์แล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      คัดลอกลิงก์ส่งให้เพื่อน
                    </>
                  )}
                </button>
                <a
                  href={trimmedFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  <ExternalLink className="h-3 w-3" />
                  เปิด Google Form
                </a>
              </div>
            )}
          </form>

          {/* One-time SQL setup */}
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-amber-950">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold">
                  2) เตรียมคอลัมน์ใน Supabase (รันครั้งเดียวทั้งระบบใน SQL Editor)
                </p>
                <p className="mt-0.5 text-amber-800">
                  เพิ่มคอลัมน์เก็บลิงก์สลิปและลิงก์ Google Form ประจำแต่ละรอบ
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/50"
              >
                {copiedSql ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    คัดลอก SQL
                  </>
                )}
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-white/90 px-3 py-2 font-mono text-[11px] text-gray-800 ring-1 ring-amber-200/60">
              {SQL_SETUP_COLUMNS}
            </pre>
          </div>

          {/* 3-Step Guide */}
          <div className="rounded-xl border border-gray-200 bg-white p-4 text-xs text-gray-700">
            <p className="font-bold text-gray-900">
              3) นำโค้ดด้านล่างไปวางใน Google Form ของรอบนี้ (รหัสรอบ:{" "}
              <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px]">
                {campaign.id}
              </code>
              )
            </p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4">
              <li>
                เปิดหน้าแก้ไข Google Form ของรอบนี้ → กดจุดสามจุดมุมขวาบน (<strong>⋮</strong>) →
                เลือก <strong>Apps Script</strong>
              </li>
              <li>
                ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดด้านล่างลงไป กด <strong>Save</strong> (ลองกด{" "}
                <strong>Run → testConnection</strong> เพื่อทดสอบการเชื่อมต่อ)
              </li>
              <li>
                คลิกเมนูซ้ายมือ <strong>Triggers</strong> (รูปนาฬิกา) → กด{" "}
                <strong>+ Add Trigger</strong> → เลือกฟังก์ชัน{" "}
                <code className="rounded bg-gray-100 px-1 font-mono">onFormSubmit</code> →
                Event type เป็น <strong>On form submit</strong> → กด Save
              </li>
            </ol>
          </div>

          {/* Generated Apps Script Code */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-800">
                <Code2 className="h-4 w-4 text-emerald-600" />
                โค้ด Google Apps Script เฉพาะรอบ &ldquo;{campaign.shortTitle}&rdquo;
              </span>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-600"
              >
                {copiedScript ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    คัดลอกโค้ดแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    คัดลอกโค้ดทั้งหมด
                  </>
                )}
              </button>
            </div>

            <pre className="max-h-60 overflow-auto rounded-xl border border-gray-200 bg-gray-900 p-4 font-mono text-[11px] leading-relaxed text-emerald-100">
              {generatedScript}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 bg-gray-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 bg-white px-5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
