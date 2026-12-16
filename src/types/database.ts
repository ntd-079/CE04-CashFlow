export type MemberGender = "male" | "female";
export type TransactionType = "income" | "expense";
export type PaymentStatus = "paid" | "unpaid";
export type CampaignStatus = "active" | "completed";

export interface Member {
  id: string;
  orderNo: number;
  studentId: string;
  fullName: string;
  nickname: string;
  gender: MemberGender;
  createdAt: string;
}

export interface Transaction {
  id: string;
  date: string; // Display date e.g. "15 ธ.ค."
  isoDate: string; // YYYY-MM-DD for sorting/export
  title: string;
  category: string;
  type: TransactionType;
  amount: number;
  slipLabel?: string; // e.g. "ดูสลิป"
  slipUrl?: string; // public URL or base64 image data URL
  slipFileName?: string;
  note?: string;
}

export interface CampaignPayment {
  memberId: string;
  status: PaymentStatus;
  paidAt?: string; // e.g. "14 ธ.ค. 15:30"
  slipRef?: string;
  slipUrl?: string;
}

export interface Campaign {
  id: string;
  title: string;
  shortTitle: string;
  amountPerPerson: number;
  status: CampaignStatus;
  createdAt: string;
  googleFormUrl?: string;
  payments: Record<string, CampaignPayment>;
}
