import { supabase, deleteSlipFromStorage } from "@/lib/supabase";
import type {
  Campaign,
  CampaignPayment,
  CampaignStatus,
  Member,
  MemberGender,
  PaymentStatus,
  Transaction,
  TransactionType,
} from "@/types/database";

interface MemberRow {
  id: string;
  order_no: number;
  student_id: string;
  full_name: string;
  nickname: string;
  gender: MemberGender;
  created_at: string;
}

interface TransactionRow {
  id: string;
  date: string;
  iso_date: string;
  title: string;
  category: string;
  type: TransactionType;
  amount: number | string;
  slip_label: string | null;
  slip_url: string | null;
  slip_file_name: string | null;
  note: string | null;
  created_at: string;
}

interface CampaignRow {
  id: string;
  title: string;
  short_title: string;
  amount_per_person: number | string;
  status: CampaignStatus;
  created_at: string;
  google_form_url?: string | null;
}

interface CampaignPaymentRow {
  campaign_id: string;
  member_id: string;
  status: PaymentStatus;
  paid_at: string | null;
  slip_ref: string | null;
  slip_url?: string | null;
}

function mapMemberFromRow(row: MemberRow): Member {
  return {
    id: row.id,
    orderNo: Number(row.order_no),
    studentId: row.student_id,
    fullName: row.full_name,
    nickname: row.nickname || "-",
    gender: row.gender === "female" ? "female" : "male",
    createdAt: row.created_at?.slice(0, 10) ?? "",
  };
}

function mapMemberToRow(member: Member): Omit<MemberRow, "created_at"> {
  return {
    id: member.id,
    order_no: member.orderNo,
    student_id: member.studentId,
    full_name: member.fullName,
    nickname: member.nickname || "-",
    gender: member.gender,
  };
}

function mapTransactionFromRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    date: row.date,
    isoDate: row.iso_date,
    title: row.title,
    category: row.category,
    type: row.type === "income" ? "income" : "expense",
    amount: Number(row.amount),
    slipLabel: row.slip_label ?? undefined,
    slipUrl: row.slip_url ?? undefined,
    slipFileName: row.slip_file_name ?? undefined,
    note: row.note ?? undefined,
  };
}

function mapTransactionToRow(tx: Transaction): Omit<TransactionRow, "created_at"> {
  return {
    id: tx.id,
    date: tx.date,
    iso_date: tx.isoDate,
    title: tx.title,
    category: tx.category,
    type: tx.type,
    amount: tx.amount,
    slip_label: tx.slipLabel ?? null,
    slip_url: tx.slipUrl ?? null,
    slip_file_name: tx.slipFileName ?? null,
    note: tx.note ?? null,
  };
}

interface LoadedCashflowData {
  members: Member[];
  transactions: Transaction[];
  campaigns: Campaign[];
}

export async function dbFetchAllData(): Promise<LoadedCashflowData> {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const [membersRes, txRes, campRes, payRes] = await Promise.all([
    supabase.from("members").select("*").order("order_no", { ascending: true }),
    supabase
      .from("transactions")
      .select("*")
      .order("iso_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("campaigns")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("campaign_payments").select("*"),
  ]);

  const firstError =
    membersRes.error || txRes.error || campRes.error || payRes.error;
  if (firstError) {
    throw new Error(firstError.message);
  }

  const members = ((membersRes.data ?? []) as MemberRow[]).map(mapMemberFromRow);
  const transactions = ((txRes.data ?? []) as TransactionRow[]).map(
    mapTransactionFromRow
  );

  const paymentsByCampaign = new Map<string, Record<string, CampaignPayment>>();
  ((payRes.data ?? []) as CampaignPaymentRow[]).forEach((row) => {
    const map = paymentsByCampaign.get(row.campaign_id) ?? {};
    map[row.member_id] = {
      memberId: row.member_id,
      status: row.status === "paid" ? "paid" : "unpaid",
      paidAt: row.paid_at ?? undefined,
      slipRef: row.slip_ref ?? undefined,
      slipUrl: row.slip_url ?? undefined,
    };
    paymentsByCampaign.set(row.campaign_id, map);
  });

  const campaigns: Campaign[] = ((campRes.data ?? []) as CampaignRow[]).map(
    (row) => ({
      id: row.id,
      title: row.title,
      shortTitle: row.short_title,
      amountPerPerson: Number(row.amount_per_person),
      status: row.status === "completed" ? "completed" : "active",
      createdAt: row.created_at?.slice(0, 10) ?? "",
      googleFormUrl: row.google_form_url ?? undefined,
      payments: paymentsByCampaign.get(row.id) ?? {},
    })
  );

  return { members, transactions, campaigns };
}

export async function dbInsertTransaction(tx: Transaction): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from("transactions")
    .insert(mapTransactionToRow(tx));
  if (error) throw new Error(error.message);
}

export async function dbUpdateTransaction(tx: Transaction): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from("transactions")
    .update(mapTransactionToRow(tx))
    .eq("id", tx.id);
  if (error) throw new Error(error.message);
}

export async function dbDeleteTransaction(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function dbImportTransactions(
  transactionsToInsert: Transaction[],
  mode: "append" | "replace",
  existingTransactions: Transaction[]
): Promise<void> {
  if (!supabase) return;

  if (mode === "replace") {
    await Promise.allSettled(
      existingTransactions
        .filter((tx) => tx.slipUrl)
        .map((tx) => deleteSlipFromStorage(tx.slipUrl))
    );
    const { error: delErr } = await supabase
      .from("transactions")
      .delete()
      .neq("id", "");
    if (delErr) throw new Error(delErr.message);
  }

  if (transactionsToInsert.length > 0) {
    // Give each imported row a distinct created_at (row 0 = oldest, last row = newest)
    // so newest rows from the bottom of an Excel sheet appear first when sorted DESC.
    const baseMs = Date.now() - transactionsToInsert.length * 1000;
    const rowsWithTimestamp = transactionsToInsert.map((tx, idx) => ({
      ...mapTransactionToRow(tx),
      created_at: new Date(baseMs + idx * 1000).toISOString(),
    }));
    const { error: insErr } = await supabase
      .from("transactions")
      .insert(rowsWithTimestamp);
    if (insErr) throw new Error(insErr.message);
  }
}

export async function dbInsertCampaign(
  campaign: Campaign,
  memberIds: string[]
): Promise<void> {
  if (!supabase) return;
  const rowPayload: Record<string, unknown> = {
    id: campaign.id,
    title: campaign.title,
    short_title: campaign.shortTitle,
    amount_per_person: campaign.amountPerPerson,
    status: campaign.status,
  };
  if (campaign.googleFormUrl) {
    rowPayload.google_form_url = campaign.googleFormUrl;
  }

  let { error: campErr } = await supabase.from("campaigns").insert(rowPayload);
  if (campErr && rowPayload.google_form_url && campErr.message.includes("google_form_url")) {
    delete rowPayload.google_form_url;
    const retry = await supabase.from("campaigns").insert(rowPayload);
    campErr = retry.error;
  }
  if (campErr) throw new Error(campErr.message);

  if (memberIds.length > 0) {
    const paymentRows = memberIds.map((memberId) => ({
      campaign_id: campaign.id,
      member_id: memberId,
      status: "unpaid" as const,
      paid_at: null,
      slip_ref: null,
    }));
    const { error: payErr } = await supabase
      .from("campaign_payments")
      .insert(paymentRows);
    if (payErr) throw new Error(payErr.message);
  }
}

export async function dbUpdateCampaign(
  id: string,
  fields: {
    title: string;
    shortTitle: string;
    amountPerPerson: number;
    googleFormUrl?: string;
  }
): Promise<void> {
  if (!supabase) return;
  const updatePayload: Record<string, unknown> = {
    title: fields.title,
    short_title: fields.shortTitle,
    amount_per_person: fields.amountPerPerson,
    google_form_url: fields.googleFormUrl ?? null,
  };

  let { error } = await supabase
    .from("campaigns")
    .update(updatePayload)
    .eq("id", id);

  if (error && error.message.includes("google_form_url")) {
    delete updatePayload.google_form_url;
    const retry = await supabase
      .from("campaigns")
      .update(updatePayload)
      .eq("id", id);
    error = retry.error;
  }
  if (error) throw new Error(error.message);
}

export async function dbDeleteCampaign(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from("campaigns").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function dbToggleMemberPayment(
  campaignId: string,
  payment: CampaignPayment,
  nextCampaignStatus: CampaignStatus
): Promise<void> {
  if (!supabase) return;
  const { error: payErr } = await supabase.from("campaign_payments").upsert(
    {
      campaign_id: campaignId,
      member_id: payment.memberId,
      status: payment.status,
      paid_at: payment.paidAt ?? null,
      slip_ref: payment.slipRef ?? null,
    },
    { onConflict: "campaign_id,member_id" }
  );
  if (payErr) throw new Error(payErr.message);

  const { error: campErr } = await supabase
    .from("campaigns")
    .update({ status: nextCampaignStatus })
    .eq("id", campaignId);
  if (campErr) throw new Error(campErr.message);
}

export async function dbInsertMember(
  member: Member,
  campaigns: Campaign[]
): Promise<void> {
  if (!supabase) return;
  const { error: memErr } = await supabase
    .from("members")
    .insert(mapMemberToRow(member));
  if (memErr) throw new Error(memErr.message);

  if (campaigns.length > 0) {
    const paymentRows = campaigns.map((c) => ({
      campaign_id: c.id,
      member_id: member.id,
      status: (c.status === "completed" ? "paid" : "unpaid") as PaymentStatus,
      paid_at: null,
      slip_ref: null,
    }));
    const { error: payErr } = await supabase
      .from("campaign_payments")
      .upsert(paymentRows, { onConflict: "campaign_id,member_id" });
    if (payErr) throw new Error(payErr.message);
  }
}

export async function dbUpdateMember(member: Member): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from("members")
    .update(mapMemberToRow(member))
    .eq("id", member.id);
  if (error) throw new Error(error.message);
}

export async function dbDeleteMember(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from("members").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function dbImportMembers(
  membersToInsert: Member[],
  campaigns: Campaign[],
  mode: "append" | "replace"
): Promise<void> {
  if (!supabase) return;

  if (mode === "replace") {
    const { error: delPayErr } = await supabase
      .from("campaign_payments")
      .delete()
      .neq("campaign_id", "");
    if (delPayErr) throw new Error(delPayErr.message);

    const { error: delMemErr } = await supabase
      .from("members")
      .delete()
      .neq("id", "");
    if (delMemErr) throw new Error(delMemErr.message);
  }

  if (membersToInsert.length > 0) {
    const { error: insErr } = await supabase
      .from("members")
      .insert(membersToInsert.map(mapMemberToRow));
    if (insErr) throw new Error(insErr.message);

    if (campaigns.length > 0) {
      const paymentRows: Array<{
        campaign_id: string;
        member_id: string;
        status: PaymentStatus;
        paid_at: string | null;
        slip_ref: string | null;
      }> = [];
      campaigns.forEach((c) => {
        membersToInsert.forEach((m) => {
          paymentRows.push({
            campaign_id: c.id,
            member_id: m.id,
            status: c.status === "completed" ? "paid" : "unpaid",
            paid_at: null,
            slip_ref: null,
          });
        });
      });

      const { error: payErr } = await supabase
        .from("campaign_payments")
        .upsert(paymentRows, { onConflict: "campaign_id,member_id" });
      if (payErr) throw new Error(payErr.message);
    }
  }
}

export async function dbResetAllData(existingTransactions: Transaction[]): Promise<void> {
  if (!supabase) return;

  // Delete slips in storage (best-effort)
  await Promise.allSettled(
    existingTransactions
      .filter((tx) => tx.slipUrl)
      .map((tx) => deleteSlipFromStorage(tx.slipUrl))
  );

  const { error: pErr } = await supabase
    .from("campaign_payments")
    .delete()
    .neq("campaign_id", "");
  if (pErr) throw new Error(pErr.message);

  const { error: cErr } = await supabase
    .from("campaigns")
    .delete()
    .neq("id", "");
  if (cErr) throw new Error(cErr.message);

  const { error: tErr } = await supabase
    .from("transactions")
    .delete()
    .neq("id", "");
  if (tErr) throw new Error(tErr.message);

  const { error: mErr } = await supabase.from("members").delete().neq("id", "");
  if (mErr) throw new Error(mErr.message);
}
