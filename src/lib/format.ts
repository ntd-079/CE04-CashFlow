import type { Campaign, Member } from "@/types/database";

export function formatBaht(amount: number, showDecimals = true): string {
  const formatted = Math.abs(amount).toLocaleString("th-TH", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  const sign = amount < 0 ? "-" : "";
  return `${sign}฿${formatted}`;
}

export function formatSignedBaht(amount: number, type: "income" | "expense"): string {
  const prefix = type === "income" ? "+" : "-";
  return `${prefix}${formatBaht(amount, true)}`;
}

export function formatOrderNo(orderNo: number): string {
  return `No. ${String(orderNo).padStart(2, "0")}`;
}

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

export function formatThaiShortDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = THAI_MONTHS_SHORT[date.getMonth()];
  return `${day} ${month}`;
}

export function formatThaiDateTime(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = THAI_MONTHS_SHORT[date.getMonth()];
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${hours}:${minutes}`;
}

export function buildLineReminderMessage(
  campaign: Campaign,
  unpaidMembers: Member[]
): string {
  const header = `📢 แจ้งเตือนชำระเงิน: ${campaign.title} (คนละ ${formatBaht(campaign.amountPerPerson, false)})`;
  if (unpaidMembers.length === 0) {
    return `${header}\n✅ ชำระครบทุกคนแล้ว ขอบคุณเพื่อนๆ รุ่น CE04 ทุกคนครับ!`;
  }

  const lines = unpaidMembers.map(
    (m) => `- เลขที่ ${String(m.orderNo).padStart(2, "0")} ${m.fullName} (${m.nickname})`
  );

  const footer = campaign.googleFormUrl
    ? [
        `รบกวนโอนเข้าบัญชีกองกลางรุ่น CE04 และส่งสลิปผ่านลิงก์ด้านล่างได้เลยครับ 🙏`,
        `👉 ${campaign.googleFormUrl}`,
      ]
    : [`รบกวนโอนเข้าบัญชีกองกลางรุ่น CE04 และส่งสลิปในกลุ่มด้วยนะครับ 🙏`];

  return [
    header,
    `รายชื่อเพื่อนที่ยังไม่ชำระ (${unpaidMembers.length} คน):`,
    ...lines,
    ...footer,
  ].join("\n");
}
