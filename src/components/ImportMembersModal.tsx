"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";
import type { Member, MemberGender } from "@/types/database";
import {
  downloadMembersTemplate,
  parseMembersFromFile,
  type ParsedMemberRow,
  type ParsedMembersResult,
} from "@/lib/excel";

interface ImportMembersModalProps {
  existingMembers: Member[];
  nextOrderNo: number;
  onClose: () => void;
  onConfirmImport: (
    members: Member[],
    options: { mode: "append" | "replace"; skipDuplicates: boolean }
  ) => void;
}

export default function ImportMembersModal({
  existingMembers,
  nextOrderNo,
  onClose,
  onConfirmImport,
}: ImportMembersModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedMembersResult | null>(null);
  const [rows, setRows] = useState<ParsedMemberRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"append" | "replace">("append");
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const existingStudentIds = useMemo(
    () => new Set(existingMembers.map((m) => m.studentId.trim().toLowerCase())),
    [existingMembers]
  );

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
      const startNo = importMode === "replace" ? 1 : nextOrderNo;
      const result = await parseMembersFromFile(file, startNo, sheetName);
      setParsed(result);
      setRows(result.rows);
      if (result.rows.length === 0) {
        setErrorMessage(
          "ไม่พบรายชื่อนักศึกษาในไฟล์นี้ กรุณาตรวจสอบว่ามีคอลัมน์ชื่อ-นามสกุล หรือดาวน์โหลดไฟล์ตัวอย่างเพื่อดูรูปแบบ"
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

  const handleUpdateRow = (
    memberId: string,
    patch: Partial<Pick<Member, "gender">>
  ) => {
    setRows((prev) =>
      prev.map((item) =>
        item.member.id === memberId
          ? { ...item, member: { ...item.member, ...patch } }
          : item
      )
    );
  };

  const duplicateIdsInPreview = useMemo(() => {
    const dupSet = new Set<string>();
    const seenInFile = new Set<string>();

    rows.forEach(({ member }) => {
      const key = member.studentId.trim().toLowerCase();
      if (!key) return;
      if (importMode === "append" && existingStudentIds.has(key)) {
        dupSet.add(member.id);
      } else if (seenInFile.has(key)) {
        dupSet.add(member.id);
      } else {
        seenInFile.add(key);
      }
    });
    return dupSet;
  }, [rows, importMode, existingStudentIds]);

  const effectiveImportCount = useMemo(() => {
    if (!skipDuplicates) return rows.length;
    return rows.length - duplicateIdsInPreview.size;
  }, [rows, skipDuplicates, duplicateIdsInPreview]);

  const handleConfirm = () => {
    if (rows.length === 0) return;
    onConfirmImport(
      rows.map((r) => r.member),
      {
        mode: importMode,
        skipDuplicates,
      }
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-members-modal-title"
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
                id="import-members-modal-title"
                className="text-base font-bold text-gray-900"
              >
                นำเข้ารายชื่อสมาชิกจากไฟล์ Excel / CSV
              </h2>
              <p className="text-xs text-gray-500">
                แสดงคอลัมน์ตามไฟล์ที่อัปโหลด พร้อมเลือกกำหนดเพศก่อนนำเข้า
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

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Template Download Banner */}
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-emerald-950">
              <p className="font-semibold">
                รองรับไฟล์รายชื่อจาก Excel (.xlsx, .xls) และ .csv
              </p>
              <p className="mt-0.5 text-emerald-800">
                ตารางพรีวิวจะแสดงคอลัมน์ตามในไฟล์ และเพิ่มคอลัมน์ &ldquo;เพศ&rdquo;
                ให้เลือกปรับได้ทันทีก่อนยืนยัน
              </p>
            </div>
            <button
              type="button"
              onClick={downloadMembersTemplate}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-2xs transition-colors hover:bg-emerald-50"
            >
              <Download className="h-3.5 w-3.5" />
              ดาวน์โหลดไฟล์ตัวอย่าง (.xlsx)
            </button>
          </div>

          {/* Upload / Drag & Drop Zone */}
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
                  รองรับไฟล์ .xlsx, .xls, .csv (เช่น ไฟล์รายชื่อนักศึกษาจาก Excel)
                </p>
              </div>
            )}
          </div>

          {isLoading && (
            <p className="text-center text-xs font-medium text-emerald-700">
              กำลังอ่านข้อมูลจากไฟล์...
            </p>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Parsed Result & Preview Table */}
          {parsed && rows.length > 0 && (
            <div className="space-y-4">
              {/* Sheet selector + summary */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    พบรายชื่อทั้งหมด {rows.length} คน
                  </span>
                  {duplicateIdsInPreview.size > 0 && (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">
                      รหัสซ้ำ {duplicateIdsInPreview.size} รายการ
                    </span>
                  )}
                  {parsed.skippedRows > 0 && (
                    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-600">
                      ข้ามแถวที่ไม่มีชื่อ {parsed.skippedRows} แถว
                    </span>
                  )}
                </div>

                {parsed.sheetNames.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <label
                      htmlFor="excel-sheet-select"
                      className="font-semibold text-gray-600"
                    >
                      เลือกชีต:
                    </label>
                    <select
                      id="excel-sheet-select"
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

              {/* Import Mode Options */}
              {existingMembers.length > 0 && (
                <div className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-[#FAFBFB] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-gray-700">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name="importMode"
                        value="append"
                        checked={importMode === "append"}
                        onChange={() => setImportMode("append")}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      เพิ่มต่อท้ายรายชื่อเดิม ({existingMembers.length} คน)
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name="importMode"
                        value="replace"
                        checked={importMode === "replace"}
                        onChange={() => setImportMode("replace")}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      แทนที่รายชื่อทั้งหมดด้วยไฟล์นี้
                    </label>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    ข้ามรหัสนักศึกษาที่ซ้ำ
                  </label>
                </div>
              )}

              {/* Dynamic Preview Table: File Columns + Gender */}
              <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="max-h-64 overflow-auto">
                  <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-gray-50 text-gray-500">
                      <tr className="border-b border-gray-200">
                        {parsed.fileColumns.map((colName, idx) => (
                          <th
                            key={`${colName}-${idx}`}
                            className="whitespace-nowrap px-3 py-2.5 font-semibold"
                          >
                            {colName}
                          </th>
                        ))}
                        <th className="whitespace-nowrap bg-emerald-50/70 px-3 py-2.5 font-semibold text-emerald-800">
                          เพศ
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {rows.map(({ member, fileValues }) => {
                        const isDup = duplicateIdsInPreview.has(member.id);
                        return (
                          <tr
                            key={member.id}
                            className={
                              isDup && skipDuplicates
                                ? "bg-amber-50/50 text-gray-400"
                                : "hover:bg-gray-50/70"
                            }
                          >
                            {fileValues.map((val, colIdx) => (
                              <td
                                key={colIdx}
                                className="whitespace-nowrap px-3 py-2 text-gray-800"
                              >
                                <span>{val || "-"}</span>
                                {colIdx === 0 && isDup && (
                                  <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                    รหัสซ้ำ
                                  </span>
                                )}
                              </td>
                            ))}
                            <td className="whitespace-nowrap px-3 py-1.5">
                              <select
                                value={member.gender}
                                onChange={(e) =>
                                  handleUpdateRow(member.id, {
                                    gender: e.target.value as MemberGender,
                                  })
                                }
                                aria-label={`เพศของ ${member.fullName}`}
                                className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-800 focus:border-emerald-500 focus:outline-none"
                              >
                                <option value="male">ชาย</option>
                                <option value="female">หญิง</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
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
            disabled={rows.length === 0 || effectiveImportCount === 0}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Upload className="h-4 w-4" />
            ยืนยันนำเข้า ({effectiveImportCount} คน)
          </button>
        </div>
      </div>
    </div>
  );
}
