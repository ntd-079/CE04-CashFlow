import * as XLSX from "xlsx";
import type {
  Campaign,
  Member,
  MemberGender,
  Transaction,
  TransactionType,
} from "@/types/database";
import { formatThaiDateTime, formatThaiShortDate } from "@/lib/format";

function getDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getThaiExportLabel(): string {
  const now = new Date();
  const thaiYear = now.getFullYear() + 543;
  const dt = formatThaiDateTime(now); // e.g. "16 ธ.ค. 00:07"
  const parts = dt.split(" ");
  if (parts.length >= 3) {
    return `${parts[0]} ${parts[1]} ${thaiYear} เวลา ${parts[2]} น.`;
  }
  return `${dt} ${thaiYear}`;
}

function sanitizeFilenamePart(value: string): string {
  return value
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 40);
}

function autoFitColumns(
  rows: Array<Array<string | number>>,
  minWidths: number[] = []
): XLSX.ColInfo[] {
  const colCount = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const cols: XLSX.ColInfo[] = [];

  for (let c = 0; c < colCount; c++) {
    let maxLen = minWidths[c] ?? 10;
    for (const row of rows) {
      // Skip wide banner/title rows (single cell spanning row)
      if (row.length === 1) continue;
      const cell = row[c];
      if (cell === null || cell === undefined) continue;
      const str = typeof cell === "number" ? cell.toLocaleString("en-US", { minimumFractionDigits: 2 }) : String(cell);
      // Thai characters render slightly wider than ASCII in Excel
      const estimatedLen = Math.ceil(str.length * 1.15) + 3;
      if (estimatedLen > maxLen) {
        maxLen = estimatedLen;
      }
    }
    cols.push({ wch: Math.min(Math.max(maxLen, minWidths[c] ?? 10), 46) });
  }

  return cols;
}

function applyNumberFormat(
  ws: XLSX.WorkSheet,
  colIndices: number[],
  startRow: number,
  endRow: number,
  format = "#,##0.00"
): void {
  for (let r = startRow; r <= endRow; r++) {
    for (const c of colIndices) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (cell && typeof cell.v === "number") {
        cell.z = format;
      }
    }
  }
}

function forceTextColumn(
  ws: XLSX.WorkSheet,
  colIndex: number,
  startRow: number,
  endRow: number
): void {
  for (let r = startRow; r <= endRow; r++) {
    const addr = XLSX.utils.encode_cell({ r, c: colIndex });
    const cell = ws[addr];
    if (cell && cell.v !== undefined && cell.v !== "") {
      cell.t = "s";
      cell.v = String(cell.v);
      cell.z = "@";
    }
  }
}

export function exportCashflowReportToExcel(data: {
  transactions: Transaction[];
  campaigns: Campaign[];
  members: Member[];
}): void {
  const { transactions, campaigns, members } = data;
  const exportLabel = getThaiExportLabel();
  const workbook = XLSX.utils.book_new();

  // Compute totals
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);
  const currentBalance = totalIncome - totalExpense;
  const incomeCount = transactions.filter((t) => t.type === "income").length;
  const expenseCount = transactions.filter((t) => t.type === "expense").length;
  const maleCount = members.filter((m) => m.gender === "male").length;
  const femaleCount = members.filter((m) => m.gender === "female").length;

  let totalUnpaidAmount = 0;
  campaigns.forEach((c) => {
    members.forEach((m) => {
      if (c.payments[m.id]?.status !== "paid") {
        totalUnpaidAmount += c.amountPerPerson;
      }
    });
  });

  // ── Sheet 1: รายรับ-รายจ่าย (เปิดมาเห็นตารางตรงตามหน้าเว็บทันที) ──
  const txRows: Array<Array<string | number>> = [
    ["วันที่", "รายการ", "หมวดหมู่", "จำนวนเงิน", "สลิป"],
  ];

  transactions.forEach((tx) => {
    const thaiYear = tx.isoDate ? Number(tx.isoDate.slice(0, 4)) + 543 : "";
    const fullDate = thaiYear ? `${tx.date} ${thaiYear}` : tx.date;
    const signedAmount = tx.type === "income" ? tx.amount : -tx.amount;
    const slipValue = tx.slipUrl ? tx.slipUrl : tx.slipLabel ? "มีสลิป" : "-";

    txRows.push([fullDate, tx.title, tx.category, signedAmount, slipValue]);
  });

  const txTotalRowIdx = txRows.length;
  txRows.push(["", "รวมสุทธิ", "", currentBalance, ""]);

  const txSheet = XLSX.utils.aoa_to_sheet(txRows);
  txSheet["!cols"] = autoFitColumns(txRows, [16, 32, 16, 16, 16]);
  applyNumberFormat(txSheet, [3], 1, txTotalRowIdx, "+#,##0.00;-#,##0.00;0.00");
  XLSX.utils.book_append_sheet(workbook, txSheet, "รายรับ-รายจ่าย");

  // ── Sheet 2: สรุปภาพรวม ──────────────────────────────────────
  const summaryRows: Array<Array<string | number>> = [
    ["รายงานสรุปการเงิน กองกลางรุ่น CE04"],
    [`ส่งออกข้อมูลเมื่อ: ${exportLabel}`],
    [],
    ["รายการสรุป", "จำนวน / ยอดเงิน", "หน่วย / รายละเอียด"],
    ["ยอดเงินคงเหลือปัจจุบัน", currentBalance, "บาท"],
    ["รายรับรวมทั้งหมด", totalIncome, `บาท (${incomeCount} รายการ)`],
    ["รายจ่ายรวมทั้งหมด", totalExpense, `บาท (${expenseCount} รายการ)`],
    ["ยอดค้างชำระรวมทุกรอบ", totalUnpaidAmount, "บาท"],
    ["จำนวนสมาชิกทั้งหมด", members.length, `คน (ชาย ${maleCount} / หญิง ${femaleCount})`],
    ["จำนวนรอบเก็บเงินทั้งหมด", campaigns.length, "รอบ"],
  ];

  const campaignSummaryStartRow = summaryRows.length + 2;
  if (campaigns.length > 0) {
    summaryRows.push(
      [],
      ["สรุปรอบเก็บเงินทั้งหมด"],
      [
        "ชื่อรอบเก็บเงิน",
        "ยอดต่อคน (บาท)",
        "จ่ายแล้ว (คน)",
        "ค้างจ่าย (คน)",
        "ยอดที่เก็บได้ (บาท)",
        "ยอดค้างชำระ (บาท)",
        "ความคืบหน้า",
      ]
    );

    campaigns.forEach((camp) => {
      const paidCount = members.filter(
        (m) => camp.payments[m.id]?.status === "paid"
      ).length;
      const unpaidCount = members.length - paidCount;
      const collected = paidCount * camp.amountPerPerson;
      const unpaid = unpaidCount * camp.amountPerPerson;
      const percent =
        members.length > 0 ? Math.round((paidCount / members.length) * 100) : 0;

      summaryRows.push([
        camp.title,
        camp.amountPerPerson,
        paidCount,
        unpaidCount,
        collected,
        unpaid,
        `${percent}%`,
      ]);
    });
  }

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet["!cols"] = autoFitColumns(summaryRows, [28, 18, 26, 14, 18, 18, 14]);
  applyNumberFormat(summarySheet, [1], 4, 7);
  applyNumberFormat(summarySheet, [1], 8, 9, "#,##0");
  if (campaigns.length > 0) {
    const startIdx = campaignSummaryStartRow + 1;
    const endIdx = startIdx + campaigns.length - 1;
    applyNumberFormat(summarySheet, [1, 4, 5], startIdx, endIdx);
    applyNumberFormat(summarySheet, [2, 3], startIdx, endIdx, "#,##0");
  }
  XLSX.utils.book_append_sheet(workbook, summarySheet, "สรุปภาพรวม");

  // ── Sheet 3: เช็กยอดเก็บเงินรวม (Matrix) ──────────────────────
  if (campaigns.length > 0 && members.length > 0) {
    const matrixHeaders: Array<string | number> = [
      "เลขที่",
      "รหัสนักศึกษา",
      "ชื่อ-นามสกุล",
      "ชื่อเล่น",
      ...campaigns.map((c) => `${c.shortTitle} (฿${c.amountPerPerson})`),
      "ยอดค้างรวม (บาท)",
    ];

    const matrixRows: Array<Array<string | number>> = [
      ["ตารางสรุปสถานะการเก็บเงินรายบุคคล กองกลางรุ่น CE04"],
      [`ส่งออกข้อมูลเมื่อ: ${exportLabel}`],
      [],
      matrixHeaders,
    ];

    members.forEach((member) => {
      let memberOwed = 0;
      const statuses = campaigns.map((camp) => {
        const isPaid = camp.payments[member.id]?.status === "paid";
        if (!isPaid) {
          memberOwed += camp.amountPerPerson;
        }
        return isPaid ? "จ่ายแล้ว" : "ค้างจ่าย";
      });

      matrixRows.push([
        member.orderNo,
        member.studentId,
        member.fullName,
        member.nickname,
        ...statuses,
        memberOwed,
      ]);
    });

    const matrixTotalRowIdx = matrixRows.length;
    const paidCountsPerCamp = campaigns.map((camp) => {
      const paid = members.filter(
        (m) => camp.payments[m.id]?.status === "paid"
      ).length;
      return `จ่ายแล้ว ${paid}/${members.length} คน`;
    });

    matrixRows.push([
      "",
      "",
      "สรุปรวมทุกรอบ",
      "",
      ...paidCountsPerCamp,
      totalUnpaidAmount,
    ]);

    const matrixSheet = XLSX.utils.aoa_to_sheet(matrixRows);
    const owedColIdx = 4 + campaigns.length;
    matrixSheet["!cols"] = autoFitColumns(matrixRows, [8, 16, 26, 12]);
    forceTextColumn(matrixSheet, 1, 4, matrixTotalRowIdx - 1);
    applyNumberFormat(matrixSheet, [owedColIdx], 4, matrixTotalRowIdx);
    XLSX.utils.book_append_sheet(workbook, matrixSheet, "เช็กยอดเก็บเงิน");
  }

  // ── Sheet 4: รายชื่อสมาชิก ────────────────────────────────────
  if (members.length > 0) {
    const memberRows = buildMembersSheetRows(members, exportLabel);
    const memberSheet = XLSX.utils.aoa_to_sheet(memberRows);
    memberSheet["!cols"] = autoFitColumns(memberRows, [8, 16, 28, 12, 10]);
    forceTextColumn(memberSheet, 1, 4, 4 + members.length - 1);
    XLSX.utils.book_append_sheet(workbook, memberSheet, "รายชื่อสมาชิก");
  }

  XLSX.writeFile(
    workbook,
    `กองกลางรุ่น_CE04_รายงานการเงิน_${getDateStamp()}.xlsx`
  );
}

export function exportCampaignToExcel(
  campaign: Campaign,
  members: Member[]
): void {
  const exportLabel = getThaiExportLabel();
  const paidMembers = members.filter(
    (m) => campaign.payments[m.id]?.status === "paid"
  );
  const unpaidCount = members.length - paidMembers.length;
  const collectedAmount = paidMembers.length * campaign.amountPerPerson;
  const unpaidAmount = unpaidCount * campaign.amountPerPerson;
  const targetAmount = members.length * campaign.amountPerPerson;
  const percent =
    members.length > 0 ? Math.round((paidMembers.length / members.length) * 100) : 0;

  const rows: Array<Array<string | number>> = [
    [`รายงานเช็กยอดเก็บเงิน: ${campaign.title}`],
    [
      `ยอดเรียกเก็บคนละ ฿${campaign.amountPerPerson.toLocaleString("th-TH")} | จ่ายแล้ว ${paidMembers.length}/${members.length} คน (${percent}%) | ส่งออกเมื่อ: ${exportLabel}`,
    ],
    [],
    [
      "เลขที่",
      "รหัสนักศึกษา",
      "ชื่อ-นามสกุล",
      "ชื่อเล่น",
      "ยอดเงิน (บาท)",
      "สถานะ",
      "วันที่จ่าย",
      "รหัสอ้างอิงสลิป",
    ],
  ];

  members.forEach((member) => {
    const payment = campaign.payments[member.id];
    const isPaid = payment?.status === "paid";

    rows.push([
      member.orderNo,
      member.studentId,
      member.fullName,
      member.nickname,
      campaign.amountPerPerson,
      isPaid ? "จ่ายแล้ว" : "ค้างจ่าย",
      isPaid ? payment.paidAt ?? "-" : "-",
      isPaid ? payment.slipRef ?? "-" : "-",
    ]);
  });

  const summaryStart = rows.length + 1;
  rows.push(
    [],
    ["", "", "สรุปยอดจ่ายแล้ว", `${paidMembers.length} คน`, collectedAmount, "", "", ""],
    ["", "", "สรุปยอดค้างจ่าย", `${unpaidCount} คน`, unpaidAmount, "", "", ""],
    ["", "", "ยอดเป้าหมายรวมทั้งหมด", `${members.length} คน`, targetAmount, "", "", ""]
  );

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet["!cols"] = autoFitColumns(rows, [8, 16, 28, 12, 15, 12, 18, 22]);
  forceTextColumn(worksheet, 1, 4, 4 + members.length - 1);
  applyNumberFormat(worksheet, [4], 4, summaryStart + 2);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "เช็กยอดรายคน");
  const safeName = sanitizeFilenamePart(campaign.shortTitle || campaign.title);
  XLSX.writeFile(
    workbook,
    `กองกลางรุ่น_CE04_เช็กยอด_${safeName}_${getDateStamp()}.xlsx`
  );
}

function buildMembersSheetRows(
  members: Member[],
  exportLabel: string
): Array<Array<string | number>> {
  const maleCount = members.filter((m) => m.gender === "male").length;
  const femaleCount = members.filter((m) => m.gender === "female").length;

  const rows: Array<Array<string | number>> = [
    ["รายชื่อสมาชิก กองกลางรุ่น CE04"],
    [
      `ทั้งหมด ${members.length} คน (ชาย ${maleCount} คน / หญิง ${femaleCount} คน) | ส่งออกเมื่อ: ${exportLabel}`,
    ],
    [],
    ["เลขที่", "รหัสนักศึกษา", "ชื่อ-นามสกุล", "ชื่อเล่น", "เพศ"],
  ];

  members.forEach((member) => {
    rows.push([
      member.orderNo,
      member.studentId,
      member.fullName,
      member.nickname,
      member.gender === "male" ? "ชาย" : "หญิง",
    ]);
  });

  return rows;
}

export function exportMembersToExcel(members: Member[]): void {
  const exportLabel = getThaiExportLabel();
  const rows = buildMembersSheetRows(members, exportLabel);
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet["!cols"] = autoFitColumns(rows, [8, 16, 28, 12, 10]);
  forceTextColumn(worksheet, 1, 4, 4 + members.length - 1);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "รายชื่อสมาชิก");
  XLSX.writeFile(
    workbook,
    `กองกลางรุ่น_CE04_รายชื่อสมาชิก_${getDateStamp()}.xlsx`
  );
}

export function downloadMembersTemplate(): void {
  const sampleRows = [
    {
      เลขที่: 1,
      รหัสนักศึกษา: "66040001",
      "ชื่อ-นามสกุล": "นายสมชาย ใจดี",
      ชื่อเล่น: "ชาย",
    },
    {
      เลขที่: 2,
      รหัสนักศึกษา: "66040002",
      "ชื่อ-นามสกุล": "นางสาวสมหญิง รักเรียน",
      ชื่อเล่น: "หญิง",
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet["!cols"] = [
    { wch: 8 },
    { wch: 16 },
    { wch: 28 },
    { wch: 12 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "รายชื่อสมาชิก");
  XLSX.writeFile(workbook, "CE04_Members_Template.xlsx");
}

export interface ParsedMemberRow {
  member: Member;
  fileValues: string[];
}

export interface ParsedMembersResult {
  members: Member[];
  fileColumns: string[];
  rows: ParsedMemberRow[];
  sheetNames: string[];
  activeSheet: string;
  skippedRows: number;
}

type ColumnKey =
  | "orderNo"
  | "studentId"
  | "fullName"
  | "prefix"
  | "firstName"
  | "lastName"
  | "nickname"
  | "gender";

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s._\-/()]+/g, "");
}

function matchHeaderKey(rawHeader: unknown): ColumnKey | null {
  const h = normalizeHeader(rawHeader);
  if (!h) return null;

  if (
    ["เลขที่", "ลำดับ", "ลำดับที่", "ที่", "no", "order", "orderno", "index", "#"].includes(h)
  ) {
    return "orderNo";
  }

  if (
    [
      "รหัสนักศึกษา",
      "รหัสนิสิต",
      "รหัสประจำตัว",
      "รหัสประจำตัวนักศึกษา",
      "รหัสประจำตัวนิสิต",
      "รหัส",
      "studentid",
      "stdid",
      "id",
      "code",
    ].includes(h) ||
    h.includes("รหัสนักศึกษา") ||
    h.includes("รหัสนิสิต") ||
    h.includes("studentid")
  ) {
    return "studentId";
  }

  if (
    [
      "ชื่อนามสกุล",
      "ชื่อสกุล",
      "ชื่อนักศึกษา",
      "ชื่อนิสิต",
      "ชื่อผู้เรียน",
      "fullname",
      "studentname",
      "name",
    ].includes(h) ||
    (h.includes("ชื่อ") && h.includes("สกุล"))
  ) {
    return "fullName";
  }

  if (["คำนำหน้า", "คำนำหน้าชื่อ", "prefix", "title"].includes(h)) {
    return "prefix";
  }

  if (["ชื่อเล่น", "nickname", "nick"].includes(h) || h.includes("ชื่อเล่น")) {
    return "nickname";
  }

  if (["ชื่อ", "ชื่อจริง", "firstname", "fname"].includes(h)) {
    return "firstName";
  }

  if (["นามสกุล", "สกุล", "lastname", "surname", "lname"].includes(h)) {
    return "lastName";
  }

  if (["เพศ", "gender", "sex"].includes(h)) {
    return "gender";
  }

  return null;
}

function inferGender(rawGender: string, fullName: string, prefix: string): MemberGender {
  const g = rawGender.trim().toLowerCase();
  if (
    g.includes("หญิง") ||
    g === "f" ||
    g === "female" ||
    g === "ญ" ||
    g.includes("female")
  ) {
    return "female";
  }
  if (g.includes("ชาย") || g === "m" || g === "male" || g === "ช") {
    return "male";
  }

  const combined = `${prefix} ${fullName}`.trim();
  if (
    combined.startsWith("นางสาว") ||
    combined.startsWith("น.ส.") ||
    combined.startsWith("นาง") ||
    combined.startsWith("ด.ญ.") ||
    combined.toLowerCase().startsWith("ms.") ||
    combined.toLowerCase().startsWith("mrs.") ||
    combined.toLowerCase().startsWith("miss")
  ) {
    return "female";
  }
  return "male";
}

function cellText(row: unknown[], index: number | undefined): string {
  if (index === undefined || index < 0 || index >= row.length) return "";
  const val = row[index];
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function decodeCsvBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  // Check UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(bytes);
  }
  // Try strict UTF-8 first; fall back to Thai Windows-874 (TIS-620) if invalid UTF-8 bytes exist
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder("windows-874").decode(bytes);
    } catch {
      return new TextDecoder("utf-8").decode(bytes);
    }
  }
}

async function readWorkbookFromFile(file: File): Promise<XLSX.WorkBook> {
  const buffer = await file.arrayBuffer();
  const isCsv = file.name.toLowerCase().endsWith(".csv");
  if (isCsv) {
    const csvText = decodeCsvBuffer(buffer);
    return XLSX.read(csvText, { type: "string" });
  }
  return XLSX.read(buffer, { type: "array" });
}

export async function parseMembersFromFile(
  file: File,
  startOrderNo: number,
  preferredSheetName?: string
): Promise<ParsedMembersResult> {
  const workbook = await readWorkbookFromFile(file);
  const sheetNames = workbook.SheetNames;
  const activeSheet =
    preferredSheetName && sheetNames.includes(preferredSheetName)
      ? preferredSheetName
      : sheetNames[0];

  if (!activeSheet) {
    return {
      members: [],
      fileColumns: [],
      rows: [],
      sheetNames: [],
      activeSheet: "",
      skippedRows: 0,
    };
  }

  const sheet = workbook.Sheets[activeSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  // Scan top 15 rows to locate the best header row (supports files with title banners above table)
  let headerRowIndex = -1;
  let colMap: Partial<Record<ColumnKey, number>> = {};
  let bestScore = 0;

  const scanLimit = Math.min(matrix.length, 15);
  for (let r = 0; r < scanLimit; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const candidateMap: Partial<Record<ColumnKey, number>> = {};
    row.forEach((cell, colIdx) => {
      const key = matchHeaderKey(cell);
      if (key && candidateMap[key] === undefined) {
        candidateMap[key] = colIdx;
      }
    });

    const hasNameCol =
      candidateMap.fullName !== undefined || candidateMap.firstName !== undefined;
    const matchedCount = Object.keys(candidateMap).length;
    const score = matchedCount + (hasNameCol ? 3 : 0) + (candidateMap.studentId !== undefined ? 2 : 0);

    if (matchedCount >= 1 && hasNameCol && score > bestScore) {
      bestScore = score;
      headerRowIndex = r;
      colMap = candidateMap;
    }
  }

  // Fallback for headerless sheets: infer columns heuristically from data rows
  const dataStartRow = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;
  if (headerRowIndex === -1) {
    const sampleRow = matrix.find(
      (row) => Array.isArray(row) && row.some((c) => String(c ?? "").trim() !== "")
    );
    if (sampleRow) {
      sampleRow.forEach((cell, idx) => {
        const text = String(cell ?? "").trim();
        if (!text) return;
        if (colMap.orderNo === undefined && /^\d{1,3}$/.test(text)) {
          colMap.orderNo = idx;
        } else if (colMap.studentId === undefined && /^\d{6,14}$/.test(text.replace(/-/g, ""))) {
          colMap.studentId = idx;
        } else if (colMap.fullName === undefined && /[ก-๙a-zA-Z]{2,}/.test(text)) {
          colMap.fullName = idx;
        } else if (colMap.nickname === undefined && /[ก-๙a-zA-Z]+/.test(text)) {
          colMap.nickname = idx;
        }
      });
    }
  }

  // Determine visible columns from the uploaded file (excluding gender, which is added as a dedicated editable column)
  const maxCols = matrix.reduce(
    (max, row) => (Array.isArray(row) ? Math.max(max, row.length) : max),
    0
  );
  const displayColIndices: number[] = [];
  const fileColumns: string[] = [];

  for (let colIdx = 0; colIdx < maxCols; colIdx++) {
    if (colIdx === colMap.gender) continue;

    const headerText =
      headerRowIndex >= 0 && Array.isArray(matrix[headerRowIndex])
        ? cellText(matrix[headerRowIndex], colIdx)
        : "";
    const hasAnyValue =
      headerText !== "" ||
      matrix
        .slice(dataStartRow)
        .some((row) => Array.isArray(row) && cellText(row, colIdx) !== "");

    if (!hasAnyValue) continue;

    displayColIndices.push(colIdx);
    fileColumns.push(headerText || `คอลัมน์ ${displayColIndices.length}`);
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const imported: Member[] = [];
  const parsedRows: ParsedMemberRow[] = [];
  let skippedRows = 0;
  const timestamp = Date.now();

  for (let r = dataStartRow; r < matrix.length; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const isEmptyRow = row.every((c) => String(c ?? "").trim() === "");
    if (isEmptyRow) continue;

    const prefix = cellText(row, colMap.prefix);
    let fullName = cellText(row, colMap.fullName);
    if (!fullName) {
      const firstName = cellText(row, colMap.firstName);
      const lastName = cellText(row, colMap.lastName);
      fullName = [prefix, firstName, lastName].filter(Boolean).join(" ").trim();
    } else if (prefix && !fullName.startsWith(prefix)) {
      fullName = `${prefix}${prefix.endsWith(".") ? "" : " "}${fullName}`.trim();
    }

    if (!fullName) {
      skippedRows += 1;
      continue;
    }

    const seq = imported.length;
    const rawOrder = cellText(row, colMap.orderNo).replace(/[^\d]/g, "");
    const parsedOrder = rawOrder ? Number(rawOrder) : NaN;
    const orderNo =
      !Number.isNaN(parsedOrder) && parsedOrder > 0 ? parsedOrder : startOrderNo + seq;

    const rawStudentId = cellText(row, colMap.studentId);
    const studentId =
      rawStudentId || `66040${String(orderNo).padStart(3, "0")}`;

    const rawNickname = cellText(row, colMap.nickname);
    const nickname = rawNickname || "-";

    const rawGender = cellText(row, colMap.gender);
    const gender = inferGender(rawGender, fullName, prefix);

    const member: Member = {
      id: `imp-${timestamp}-${seq}`,
      orderNo,
      studentId,
      fullName,
      nickname,
      gender,
      createdAt: todayIso,
    };

    imported.push(member);
    parsedRows.push({
      member,
      fileValues: displayColIndices.map((colIdx) => cellText(row, colIdx)),
    });
  }

  return {
    members: imported,
    fileColumns,
    rows: parsedRows,
    sheetNames,
    activeSheet,
    skippedRows,
  };
}

// =========================================================================
// Transactions Excel Import & Template
// =========================================================================

export function downloadTransactionsTemplate(): void {
  const sampleRows = [
    {
      วันที่: "16 ธ.ค. 2569",
      รายการ: "เก็บเงินกองกลางรุ่น CE04",
      หมวดหมู่: "เงินกองกลาง",
      จำนวนเงิน: 1200,
      สลิป: "-",
    },
    {
      วันที่: "16 ธ.ค. 2569",
      รายการ: "ค่าอุปกรณ์ทำกิจกรรมรุ่น",
      หมวดหมู่: "กิจกรรม",
      จำนวนเงิน: -450,
      สลิป: "-",
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet["!cols"] = [
    { wch: 16 },
    { wch: 30 },
    { wch: 16 },
    { wch: 15 },
    { wch: 14 },
  ];
  applyNumberFormat(worksheet, [3], 1, 2, "+#,##0.00;-#,##0.00;0.00");
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "รายรับ-รายจ่าย");
  XLSX.writeFile(workbook, "CE04_Transactions_Template.xlsx");
}

export interface ParsedTransactionsResult {
  transactions: Transaction[];
  sheetNames: string[];
  activeSheet: string;
  skippedRows: number;
}

type TxColumnKey =
  | "date"
  | "title"
  | "category"
  | "type"
  | "income"
  | "expense"
  | "amount"
  | "note";

function matchTxHeaderKey(rawHeader: unknown): TxColumnKey | null {
  const h = normalizeHeader(rawHeader);
  if (!h) return null;

  if (["วันที่", "date", "วันเดือนปี", "วันเวลา", "วันที่ทำรายการ"].includes(h) || h.includes("วันที่")) {
    return "date";
  }
  if (
    ["รายการ", "ชื่อรายการ", "รายละเอียด", "title", "description", "detail", "item"].includes(h) ||
    h.includes("รายการ")
  ) {
    return "title";
  }
  if (["หมวดหมู่", "หมวด", "category", "cat"].includes(h) || h.includes("หมวด")) {
    return "category";
  }
  if (["ประเภท", "ชนิด", "type"].includes(h)) {
    return "type";
  }
  if (
    ["รายรับ", "รายรับบาท", "เงินเข้า", "รับ", "income", "credit", "in"].includes(h) ||
    (h.includes("รายรับ") && !h.includes("รายจ่าย"))
  ) {
    return "income";
  }
  if (
    ["รายจ่าย", "รายจ่ายบาท", "เงินออก", "จ่าย", "expense", "debit", "out"].includes(h) ||
    (h.includes("รายจ่าย") && !h.includes("รายรับ"))
  ) {
    return "expense";
  }
  if (
    ["จำนวนเงิน", "จำนวนเงินบาท", "ยอดเงิน", "ยอดเงินบาท", "จำนวน", "amount", "total", "price"].includes(h) ||
    h.includes("จำนวนเงิน") ||
    h.includes("ยอดเงิน")
  ) {
    return "amount";
  }
  if (["หมายเหตุ", "รายละเอียดเพิ่มเติม", "note", "notes", "remark", "memo"].includes(h) || h.includes("หมายเหตุ")) {
    return "note";
  }
  return null;
}

const THAI_MONTH_MAP: Record<string, number> = {
  "ม.ค.": 1,
  "มกราคม": 1,
  "ก.พ.": 2,
  "กุมภาพันธ์": 2,
  "มี.ค.": 3,
  "มีนาคม": 3,
  "เม.ย.": 4,
  "เมษายน": 4,
  "พ.ค.": 5,
  "พฤษภาคม": 5,
  "มิ.ย.": 6,
  "มิถุนายน": 6,
  "ก.ค.": 7,
  "กรกฎาคม": 7,
  "ส.ค.": 8,
  "สิงหาคม": 8,
  "ก.ย.": 9,
  "กันยายน": 9,
  "ต.ค.": 10,
  "ตุลาคม": 10,
  "พ.ย.": 11,
  "พฤศจิกายน": 11,
  "ธ.ค.": 12,
  "ธันวาคม": 12,
};

function parseExcelDateToIso(rawVal: unknown, fallbackIso: string): string {
  if (rawVal === null || rawVal === undefined) return fallbackIso;

  // Excel serial number (e.g. 46372)
  if (typeof rawVal === "number" && rawVal > 20000 && rawVal < 80000) {
    const parsed = XLSX.SSF.parse_date_code(rawVal);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const year = parsed.y > 2400 ? parsed.y - 543 : parsed.y;
      return `${year}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }

  const str = String(rawVal).trim();
  if (!str) return fallbackIso;

  // Numeric string Excel serial
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (num > 20000 && num < 80000) {
      const parsed = XLSX.SSF.parse_date_code(num);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        const year = parsed.y > 2400 ? parsed.y - 543 : parsed.y;
        return `${year}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
      }
    }
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD (also handles BE year like 2569-12-16)
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    let y = Number(isoMatch[1]);
    if (y > 2400) y -= 543;
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY (handles CE and BE)
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    if (y > 2400) y -= 543;
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // Thai date e.g. "16 ธ.ค. 2569" or "16 ธ.ค."
  const thaiMatch = str.match(/^(\d{1,2})\s+([^\s\d]+)(?:\s+(\d{2,4}))?/);
  if (thaiMatch) {
    const d = Number(thaiMatch[1]);
    const monthToken = thaiMatch[2];
    const m = THAI_MONTH_MAP[monthToken];
    if (m && d >= 1 && d <= 31) {
      let y = thaiMatch[3] ? Number(thaiMatch[3]) : Number(fallbackIso.slice(0, 4));
      if (y < 100) y += 2500;
      if (y > 2400) y -= 543;
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  return fallbackIso;
}

function parseMoneyNumber(raw: string): number {
  const cleaned = raw.replace(/[฿,\sบาท]/g, "").trim();
  if (!cleaned || cleaned === "-") return 0;
  const num = Number(cleaned);
  return Number.isNaN(num) ? 0 : num;
}

function isSummaryRowTitle(title: string): boolean {
  const t = title.trim().toLowerCase();
  return [
    "รวม",
    "รวมทั้งหมด",
    "รวมทั้งสิ้น",
    "รวมสุทธิ",
    "ยอดรวม",
    "ยอดคงเหลือ",
    "สุทธิ",
    "total",
    "grand total",
    "sum",
  ].includes(t);
}

export async function parseTransactionsFromFile(
  file: File,
  preferredSheetName?: string
): Promise<ParsedTransactionsResult> {
  const workbook = await readWorkbookFromFile(file);
  const sheetNames = workbook.SheetNames;

  // Auto-prefer "รายรับ-รายจ่าย" sheet if uploading our own multi-sheet exported Excel
  const autoPreferred =
    sheetNames.find((name) => name.includes("รายรับ") || name.toLowerCase().includes("transaction")) ??
    sheetNames[0];

  const activeSheet =
    preferredSheetName && sheetNames.includes(preferredSheetName)
      ? preferredSheetName
      : autoPreferred;

  if (!activeSheet) {
    return { transactions: [], sheetNames: [], activeSheet: "", skippedRows: 0 };
  }

  const sheet = workbook.Sheets[activeSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  // Scan top 15 rows to locate the best header row
  let headerRowIndex = -1;
  let colMap: Partial<Record<TxColumnKey, number>> = {};
  let bestScore = 0;

  const scanLimit = Math.min(matrix.length, 15);
  for (let r = 0; r < scanLimit; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const candidateMap: Partial<Record<TxColumnKey, number>> = {};
    row.forEach((cell, colIdx) => {
      const key = matchTxHeaderKey(cell);
      if (key && candidateMap[key] === undefined) {
        candidateMap[key] = colIdx;
      }
    });

    const hasAmountCol =
      candidateMap.amount !== undefined ||
      candidateMap.income !== undefined ||
      candidateMap.expense !== undefined;
    const hasTitleCol = candidateMap.title !== undefined;
    const matchedCount = Object.keys(candidateMap).length;
    const score = matchedCount + (hasTitleCol ? 3 : 0) + (hasAmountCol ? 3 : 0);

    if (matchedCount >= 2 && hasAmountCol && score > bestScore) {
      bestScore = score;
      headerRowIndex = r;
      colMap = candidateMap;
    }
  }

  const dataStartRow = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;
  const fallbackIso = new Date().toISOString().slice(0, 10);
  const transactions: Transaction[] = [];
  let skippedRows = 0;
  const timestamp = Date.now();

  for (let r = dataStartRow; r < matrix.length; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const isEmptyRow = row.every((c) => String(c ?? "").trim() === "");
    if (isEmptyRow) continue;

    const title = cellText(row, colMap.title);
    if (!title || isSummaryRowTitle(title)) {
      skippedRows += 1;
      continue;
    }

    const rawType = cellText(row, colMap.type).toLowerCase();
    const incomeVal = parseMoneyNumber(cellText(row, colMap.income));
    const expenseVal = parseMoneyNumber(cellText(row, colMap.expense));
    const singleAmountVal = parseMoneyNumber(cellText(row, colMap.amount));

    let type: TransactionType = "expense";
    let amount = 0;

    if (incomeVal > 0 && expenseVal === 0) {
      type = "income";
      amount = incomeVal;
    } else if (expenseVal > 0 && incomeVal === 0) {
      type = "expense";
      amount = expenseVal;
    } else if (incomeVal > 0 && expenseVal > 0) {
      if (rawType.includes("รับ") || rawType.includes("income")) {
        type = "income";
        amount = incomeVal;
      } else {
        type = "expense";
        amount = expenseVal;
      }
    } else if (singleAmountVal !== 0) {
      amount = Math.abs(singleAmountVal);
      if (rawType.includes("รับ") || rawType.includes("income") || rawType === "+") {
        type = "income";
      } else if (rawType.includes("จ่าย") || rawType.includes("expense") || rawType === "-") {
        type = "expense";
      } else {
        type = singleAmountVal > 0 ? "income" : "expense";
      }
    }

    if (amount <= 0) {
      skippedRows += 1;
      continue;
    }

    const rawDateCell =
      colMap.date !== undefined && colMap.date < row.length
        ? row[colMap.date]
        : "";
    const isoDate = parseExcelDateToIso(rawDateCell, fallbackIso);
    const parsedDateObj = new Date(`${isoDate}T12:00:00`);
    const displayDate = Number.isNaN(parsedDateObj.getTime())
      ? formatThaiShortDate(new Date())
      : formatThaiShortDate(parsedDateObj);

    const rawCategory = cellText(row, colMap.category);
    const category =
      rawCategory || (type === "income" ? "เงินกองกลาง" : "กิจกรรม");

    const rawNote = cellText(row, colMap.note);
    const note = rawNote && rawNote !== "-" ? rawNote : undefined;

    transactions.push({
      id: `tx-imp-${timestamp}-${transactions.length}`,
      date: displayDate,
      isoDate,
      title,
      category,
      type,
      amount,
      note,
    });
  }

  return {
    transactions,
    sheetNames,
    activeSheet,
    skippedRows,
  };
}
