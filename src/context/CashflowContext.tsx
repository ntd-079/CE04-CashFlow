"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  Campaign,
  CampaignPayment,
  CampaignStatus,
  Member,
  Transaction,
  TransactionType,
} from "@/types/database";
import { formatThaiDateTime, formatThaiShortDate } from "@/lib/format";
import {
  deleteSlipFromStorage,
  isSupabaseConfigured,
  uploadSlipToStorage,
} from "@/lib/supabase";
import {
  dbDeleteCampaign,
  dbDeleteMember,
  dbDeleteTransaction,
  dbFetchAllData,
  dbImportMembers,
  dbImportTransactions,
  dbInsertCampaign,
  dbInsertMember,
  dbInsertTransaction,
  dbResetAllData,
  dbToggleMemberPayment,
  dbUpdateCampaign,
  dbUpdateMember,
  dbUpdateTransaction,
} from "@/lib/db";

const LEGACY_STORAGE_KEY = "ce04_cashflow_state_v1";
const STORAGE_KEY = "ce04_cashflow_state_v2";

function formatIsoToThaiFullDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "-";
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "-";
  return `${formatThaiShortDate(parsed)} ${parsed.getFullYear() + 543}`;
}

export interface SlipPreviewData {
  title: string;
  subtitle: string;
  amount: number;
  date: string;
  reference: string;
  imageUrl?: string;
  note?: string;
}

export interface TransactionInput {
  title: string;
  category: string;
  type: TransactionType;
  amount: number;
  isoDate: string;
  slipLabel?: string;
  slipUrl?: string;
  slipFileName?: string;
  note?: string;
}

export interface CampaignInput {
  title: string;
  shortTitle: string;
  amountPerPerson: number;
  googleFormUrl?: string;
}

interface CashflowState {
  members: Member[];
  transactions: Transaction[];
  campaigns: Campaign[];
}

const DEFAULT_STATE: CashflowState = {
  members: [],
  transactions: [],
  campaigns: [],
};

function readLocalState(): CashflowState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<CashflowState>;
    return {
      members: Array.isArray(parsed.members)
        ? parsed.members
        : DEFAULT_STATE.members,
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : DEFAULT_STATE.transactions,
      campaigns: Array.isArray(parsed.campaigns)
        ? parsed.campaigns
        : DEFAULT_STATE.campaigns,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function writeLocalState(next: CashflowState): void {
  if (typeof window === "undefined" || isSupabaseConfigured) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

interface CashflowContextValue {
  members: Member[];
  transactions: Transaction[];
  campaigns: Campaign[];
  lastUpdatedLabel: string;
  selectedCampaignId: string;
  setSelectedCampaignId: (id: string) => void;

  // Database sync status
  isLoading: boolean;
  dbError: string | null;
  refreshData: () => Promise<void>;

  // Derived metrics
  totalIncome: number;
  totalExpense: number;
  currentBalance: number;
  incomeCount: number;
  expenseCount: number;
  totalUnpaidAmount: number;
  activeUnpaidCount: number;
  activeCampaign: Campaign | undefined;

  // Actions
  addTransaction: (input: TransactionInput) => void;
  updateTransaction: (id: string, input: TransactionInput) => void;
  deleteTransaction: (id: string) => void;
  importTransactions: (
    newTransactions: Transaction[],
    options?: { mode?: "append" | "replace" }
  ) => void;
  addCampaign: (input: CampaignInput) => void;
  updateCampaign: (id: string, input: CampaignInput) => void;
  deleteCampaign: (id: string) => void;
  toggleMemberPayment: (
    campaignId: string,
    memberId: string,
    markAsPaid: boolean
  ) => void;
  addMember: (input: Omit<Member, "id" | "createdAt">) => void;
  updateMember: (member: Member) => void;
  deleteMember: (memberId: string) => void;
  importMembers: (
    newMembers: Member[],
    options?: { mode?: "append" | "replace"; skipDuplicates?: boolean }
  ) => void;
  resetAllData: () => void;

  // Global modals & toast
  isTransactionModalOpen: boolean;
  editingTransaction: Transaction | null;
  openTransactionModal: () => void;
  openEditTransactionModal: (tx: Transaction) => void;
  closeTransactionModal: () => void;
  isCampaignModalOpen: boolean;
  editingCampaign: Campaign | null;
  openCampaignModal: () => void;
  openEditCampaignModal: (campaign: Campaign) => void;
  closeCampaignModal: () => void;
  slipPreview: SlipPreviewData | null;
  openSlipPreview: (data: SlipPreviewData) => void;
  closeSlipPreview: () => void;
  toastMessage: string | null;
  showToast: (message: string) => void;
}

const CashflowContext = createContext<CashflowContextValue | null>(null);

export function CashflowProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CashflowState>(DEFAULT_STATE);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [dbError, setDbError] = useState<string | null>(null);
  const inFlightMutationsRef = useRef(0);
  const lastMutationAtRef = useRef(0);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [slipPreview, setSlipPreview] = useState<SlipPreviewData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3500);
  }, []);

  const updateState = useCallback(
    (updater: (prev: CashflowState) => CashflowState) => {
      lastMutationAtRef.current = Date.now();
      setState((prev) => {
        const next = updater(prev);
        writeLocalState(next);
        return next;
      });
    },
    []
  );

  const runDbMutation = useCallback(
    (task: () => Promise<void>, errorPrefix: string) => {
      if (!isSupabaseConfigured) return;
      inFlightMutationsRef.current += 1;
      lastMutationAtRef.current = Date.now();
      void (async () => {
        try {
          await task();
        } catch (err) {
          const msg = err instanceof Error ? err.message : "ดำเนินการไม่สำเร็จ";
          showToast(`${errorPrefix}: ${msg}`);
          try {
            const loaded = await dbFetchAllData();
            setState(loaded);
          } catch {
            // Ignore secondary refresh error
          }
        } finally {
          inFlightMutationsRef.current = Math.max(
            0,
            inFlightMutationsRef.current - 1
          );
          lastMutationAtRef.current = Date.now();
        }
      })();
    },
    [showToast]
  );

  const applyLoadedData = useCallback((loaded: CashflowState) => {
    setState(loaded);
    setSelectedCampaignId((prev) => {
      if (prev && loaded.campaigns.some((c) => c.id === prev)) {
        return prev;
      }
      return loaded.campaigns[0]?.id ?? "";
    });
  }, []);

  const refreshData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      applyLoadedData(readLocalState());
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setDbError(null);
    try {
      const loaded = await dbFetchAllData();
      applyLoadedData(loaded);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "ไม่สามารถเชื่อมต่อฐานข้อมูลได้";
      setDbError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [applyLoadedData]);

  useEffect(() => {
    let cancelled = false;

    const loadInitial = async () => {
      if (!isSupabaseConfigured) {
        const local = readLocalState();
        if (!cancelled) {
          applyLoadedData(local);
          setIsLoading(false);
        }
        return;
      }

      if (typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      }

      try {
        const loaded = await dbFetchAllData();
        if (!cancelled) {
          applyLoadedData(loaded);
          setDbError(null);
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : "ไม่สามารถเชื่อมต่อฐานข้อมูลได้";
          setDbError(msg);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadInitial();

    const handleVisibilityChange = () => {
      if (!isSupabaseConfigured || document.visibilityState !== "visible") return;
      if (
        inFlightMutationsRef.current > 0 ||
        Date.now() - lastMutationAtRef.current < 2500
      ) {
        return;
      }

      const fetchStartedAt = Date.now();
      void dbFetchAllData()
        .then((loaded) => {
          if (
            cancelled ||
            inFlightMutationsRef.current > 0 ||
            lastMutationAtRef.current > fetchStartedAt
          ) {
            return;
          }
          applyLoadedData(loaded);
          setDbError(null);
        })
        .catch(() => {
          // Ignore transient background sync errors
        });
    };

    if (typeof document !== "undefined" && isSupabaseConfigured) {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      cancelled = true;
      if (typeof document !== "undefined" && isSupabaseConfigured) {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
    };
  }, [applyLoadedData]);

  const { members, transactions, campaigns } = state;

  const lastUpdatedLabel = useMemo(() => {
    const allIsoDates = [
      ...transactions.map((t) => t.isoDate),
      ...campaigns.map((c) => c.createdAt),
      ...members.map((m) => m.createdAt),
    ].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));

    if (allIsoDates.length === 0) return "-";
    allIsoDates.sort();
    const latest = allIsoDates[allIsoDates.length - 1];
    return formatIsoToThaiFullDate(latest);
  }, [members, transactions, campaigns]);

  const totalIncome = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "income")
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const totalExpense = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "expense")
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const incomeCount = useMemo(
    () => transactions.filter((t) => t.type === "income").length,
    [transactions]
  );

  const expenseCount = useMemo(
    () => transactions.filter((t) => t.type === "expense").length,
    [transactions]
  );

  const currentBalance = totalIncome - totalExpense;

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.status === "active") ?? campaigns[0],
    [campaigns]
  );

  const { totalUnpaidAmount, activeUnpaidCount } = useMemo(() => {
    let unpaidAmount = 0;
    let activeCount = 0;

    campaigns.forEach((campaign) => {
      members.forEach((member) => {
        const record = campaign.payments[member.id];
        if (!record || record.status === "unpaid") {
          unpaidAmount += campaign.amountPerPerson;
          if (activeCampaign && campaign.id === activeCampaign.id) {
            activeCount += 1;
          }
        }
      });
    });

    return { totalUnpaidAmount: unpaidAmount, activeUnpaidCount: activeCount };
  }, [campaigns, members, activeCampaign]);

  const addTransaction: CashflowContextValue["addTransaction"] = (input) => {
    const txId = `tx-${Date.now()}`;
    const parsedDate = input.isoDate
      ? new Date(`${input.isoDate}T12:00:00`)
      : new Date();

    const optimisticTx: Transaction = {
      id: txId,
      date: formatThaiShortDate(parsedDate),
      isoDate: input.isoDate,
      title: input.title.trim(),
      category: input.category,
      type: input.type,
      amount: Number(input.amount),
      slipLabel: input.slipLabel?.trim() || undefined,
      slipUrl: input.slipUrl || undefined,
      slipFileName: input.slipFileName?.trim() || undefined,
      note: input.note?.trim() || undefined,
    };

    updateState((prev) => ({
      ...prev,
      transactions: [optimisticTx, ...prev.transactions],
    }));
    showToast(`บันทึกรายการ "${optimisticTx.title}" เรียบร้อยแล้ว`);

    runDbMutation(async () => {
      let finalSlipUrl = optimisticTx.slipUrl;
      if (finalSlipUrl && finalSlipUrl.startsWith("data:")) {
        finalSlipUrl = await uploadSlipToStorage(finalSlipUrl, txId);
        updateState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === txId ? { ...t, slipUrl: finalSlipUrl } : t
          ),
        }));
      }

      await dbInsertTransaction({
        ...optimisticTx,
        slipUrl: finalSlipUrl,
      });
    }, "เกิดข้อผิดพลาดในการบันทึกข้อมูล");
  };

  const updateTransaction: CashflowContextValue["updateTransaction"] = (
    id,
    input
  ) => {
    const existing = transactions.find((tx) => tx.id === id);
    const parsedDate = input.isoDate
      ? new Date(`${input.isoDate}T12:00:00`)
      : new Date();
    const updatedTitle = input.title.trim();

    const optimisticTx: Transaction = {
      id,
      date: formatThaiShortDate(parsedDate),
      isoDate: input.isoDate,
      title: updatedTitle,
      category: input.category,
      type: input.type,
      amount: Number(input.amount),
      slipLabel: input.slipLabel?.trim() || undefined,
      slipUrl: input.slipUrl || undefined,
      slipFileName: input.slipFileName?.trim() || undefined,
      note: input.note?.trim() || undefined,
    };

    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.id === id ? optimisticTx : tx
      ),
    }));
    showToast(`แก้ไขรายการ "${updatedTitle}" เรียบร้อยแล้ว`);

    runDbMutation(async () => {
      let finalSlipUrl = optimisticTx.slipUrl;
      const oldSlipUrl = existing?.slipUrl;

      if (finalSlipUrl && finalSlipUrl.startsWith("data:")) {
        finalSlipUrl = await uploadSlipToStorage(finalSlipUrl, id);
        updateState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === id ? { ...t, slipUrl: finalSlipUrl } : t
          ),
        }));
      }

      if (oldSlipUrl && oldSlipUrl !== finalSlipUrl) {
        void deleteSlipFromStorage(oldSlipUrl);
      }

      await dbUpdateTransaction({
        ...optimisticTx,
        slipUrl: finalSlipUrl,
      });
    }, "เกิดข้อผิดพลาดในการแก้ไขข้อมูล");
  };

  const deleteTransaction: CashflowContextValue["deleteTransaction"] = (id) => {
    const target = transactions.find((tx) => tx.id === id);

    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
    if (target) {
      showToast(`ลบรายการ "${target.title}" ออกจากระบบแล้ว`);
    }

    runDbMutation(async () => {
      if (target?.slipUrl) {
        void deleteSlipFromStorage(target.slipUrl);
      }
      await dbDeleteTransaction(id);
    }, "เกิดข้อผิดพลาดในการลบรายการ");
  };

  const importTransactions: CashflowContextValue["importTransactions"] = (
    newTransactions,
    options
  ) => {
    if (newTransactions.length === 0) {
      showToast("ไม่พบรายการรายรับ-รายจ่ายที่ถูกต้องในไฟล์");
      return;
    }

    const mode = options?.mode ?? "append";
    const previousTransactions = transactions;

    // Excel sheets list chronological rows top-to-bottom (oldest -> newest).
    // Keep original chronological order for DB timestamping, and reverse for newest-first UI display.
    const chronoIncoming = [...newTransactions];
    const newestFirstIncoming = [...newTransactions]
      .reverse()
      .sort((a, b) => (b.isoDate || "").localeCompare(a.isoDate || ""));

    updateState((prev) => ({
      ...prev,
      transactions:
        mode === "replace"
          ? newestFirstIncoming
          : [...newestFirstIncoming, ...prev.transactions].sort((a, b) =>
              (b.isoDate || "").localeCompare(a.isoDate || "")
            ),
    }));

    showToast(
      mode === "replace"
        ? `แทนที่รายการรายรับ-รายจ่ายด้วยข้อมูลจากไฟล์จำนวน ${chronoIncoming.length} รายการเรียบร้อยแล้ว`
        : `นำเข้ารายการรายรับ-รายจ่ายจำนวน ${chronoIncoming.length} รายการเรียบร้อยแล้ว`
    );

    runDbMutation(
      () => dbImportTransactions(chronoIncoming, mode, previousTransactions),
      "เกิดข้อผิดพลาดในการนำเข้ารายการรายรับ-รายจ่าย"
    );
  };

  const addCampaign: CashflowContextValue["addCampaign"] = (input) => {
    const newCampaignId = `camp-${Date.now()}`;
    const trimmedTitle = input.title.trim();
    const trimmedShort = input.shortTitle.trim() || trimmedTitle;
    const payments: Campaign["payments"] = {};
    members.forEach((member) => {
      payments[member.id] = { memberId: member.id, status: "unpaid" };
    });

    const newCampaign: Campaign = {
      id: newCampaignId,
      title: trimmedTitle,
      shortTitle: trimmedShort,
      amountPerPerson: Number(input.amountPerPerson),
      status: "active",
      createdAt: new Date().toISOString().slice(0, 10),
      googleFormUrl: input.googleFormUrl?.trim() || undefined,
      payments,
    };

    updateState((prev) => ({
      ...prev,
      campaigns: [newCampaign, ...prev.campaigns],
    }));
    setSelectedCampaignId(newCampaignId);
    showToast(`สร้างรอบเก็บเงิน "${trimmedTitle}" เรียบร้อยแล้ว`);

    const memberIds = members.map((m) => m.id);
    runDbMutation(
      () => dbInsertCampaign(newCampaign, memberIds),
      "เกิดข้อผิดพลาดในการสร้างรอบเก็บเงิน"
    );
  };

  const updateCampaign: CashflowContextValue["updateCampaign"] = (id, input) => {
    const trimmedTitle = input.title.trim();
    const trimmedShort = input.shortTitle.trim() || trimmedTitle;
    const amountPerPerson = Number(input.amountPerPerson);
    const trimmedFormUrl = input.googleFormUrl?.trim() || undefined;

    updateState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((camp) =>
        camp.id === id
          ? {
              ...camp,
              title: trimmedTitle,
              shortTitle: trimmedShort,
              amountPerPerson,
              googleFormUrl: trimmedFormUrl,
            }
          : camp
      ),
    }));
    showToast(`แก้ไขรอบเก็บเงิน "${trimmedTitle}" เรียบร้อยแล้ว`);

    runDbMutation(
      () =>
        dbUpdateCampaign(id, {
          title: trimmedTitle,
          shortTitle: trimmedShort,
          amountPerPerson,
          googleFormUrl: trimmedFormUrl,
        }),
      "เกิดข้อผิดพลาดในการแก้ไขรอบเก็บเงิน"
    );
  };

  const deleteCampaign: CashflowContextValue["deleteCampaign"] = (id) => {
    const target = campaigns.find((c) => c.id === id);
    const remaining = campaigns.filter((c) => c.id !== id);

    updateState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.filter((c) => c.id !== id),
    }));

    if (selectedCampaignId === id) {
      setSelectedCampaignId(remaining[0]?.id ?? "");
    }
    if (target) {
      showToast(`ลบรอบเก็บเงิน "${target.title}" ออกจากระบบแล้ว`);
    }

    runDbMutation(
      () => dbDeleteCampaign(id),
      "เกิดข้อผิดพลาดในการลบรอบเก็บเงิน"
    );
  };

  const toggleMemberPayment = (
    campaignId: string,
    memberId: string,
    markAsPaid: boolean
  ) => {
    const member = members.find((m) => m.id === memberId);
    const campaign = campaigns.find((c) => c.id === campaignId);
    if (!campaign) return;

    const nowLabel = formatThaiDateTime(new Date());
    const nextPayment: CampaignPayment = markAsPaid
      ? {
          memberId,
          status: "paid",
          paidAt: nowLabel,
          slipRef: `SLIP-${member?.studentId ?? memberId}-${Date.now().toString().slice(-4)}`,
        }
      : {
          memberId,
          status: "unpaid",
        };

    const nextPayments = {
      ...campaign.payments,
      [memberId]: nextPayment,
    };
    const allPaid =
      members.length > 0 &&
      members.every((m) => nextPayments[m.id]?.status === "paid");
    const nextStatus: CampaignStatus = allPaid ? "completed" : "active";

    updateState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) =>
        c.id === campaignId
          ? { ...c, status: nextStatus, payments: nextPayments }
          : c
      ),
    }));

    if (member) {
      showToast(
        markAsPaid
          ? `ยืนยันการชำระเงินของ ${member.fullName} (${member.nickname}) แล้ว`
          : `เปลี่ยนสถานะของ ${member.fullName} เป็นค้างจ่ายแล้ว`
      );
    }

    runDbMutation(
      () => dbToggleMemberPayment(campaignId, nextPayment, nextStatus),
      "เกิดข้อผิดพลาดในการอัปเดตสถานะการจ่าย"
    );
  };

  const addMember: CashflowContextValue["addMember"] = (input) => {
    const newMember: Member = {
      ...input,
      id: `mem-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    updateState((prev) => ({
      ...prev,
      members: [...prev.members, newMember].sort((a, b) => a.orderNo - b.orderNo),
      campaigns: prev.campaigns.map((c) => ({
        ...c,
        payments: {
          ...c.payments,
          [newMember.id]: {
            memberId: newMember.id,
            status: c.status === "completed" ? "paid" : "unpaid",
          },
        },
      })),
    }));
    showToast(`เพิ่มสมาชิก ${newMember.fullName} เรียบร้อยแล้ว`);

    runDbMutation(
      () => dbInsertMember(newMember, campaigns),
      "เกิดข้อผิดพลาดในการเพิ่มสมาชิก"
    );
  };

  const updateMember = (updated: Member) => {
    updateState((prev) => ({
      ...prev,
      members: prev.members
        .map((m) => (m.id === updated.id ? updated : m))
        .sort((a, b) => a.orderNo - b.orderNo),
    }));
    showToast(`อัปเดตข้อมูลของ ${updated.fullName} เรียบร้อยแล้ว`);

    runDbMutation(
      () => dbUpdateMember(updated),
      "เกิดข้อผิดพลาดในการแก้ไขสมาชิก"
    );
  };

  const deleteMember = (memberId: string) => {
    const target = members.find((m) => m.id === memberId);
    updateState((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
    if (target) {
      showToast(`ลบสมาชิก ${target.fullName} ออกจากรายชื่อแล้ว`);
    }

    runDbMutation(
      () => dbDeleteMember(memberId),
      "เกิดข้อผิดพลาดในการลบสมาชิก"
    );
  };

  const importMembers: CashflowContextValue["importMembers"] = (
    newMembers,
    options
  ) => {
    if (newMembers.length === 0) {
      showToast("ไม่พบข้อมูลสมาชิกที่ถูกต้องในไฟล์");
      return;
    }

    const mode = options?.mode ?? "append";
    const skipDuplicates = options?.skipDuplicates ?? true;

    let toInsert: Member[] = [];
    let skippedCount = 0;

    if (mode === "replace") {
      const seenIds = new Set<string>();
      newMembers.forEach((m) => {
        const key = m.studentId.trim().toLowerCase();
        if (skipDuplicates && key && seenIds.has(key)) {
          skippedCount += 1;
          return;
        }
        if (key) seenIds.add(key);
        toInsert.push(m);
      });
      toInsert = toInsert.sort((a, b) => a.orderNo - b.orderNo);

      updateState((prev) => ({
        ...prev,
        members: toInsert,
        campaigns: prev.campaigns.map((c) => {
          const nextPayments: Campaign["payments"] = {};
          toInsert.forEach((m) => {
            nextPayments[m.id] = {
              memberId: m.id,
              status: c.status === "completed" ? "paid" : "unpaid",
            };
          });
          return { ...c, payments: nextPayments };
        }),
      }));
    } else {
      const existingIds = new Set(
        members.map((m) => m.studentId.trim().toLowerCase())
      );
      newMembers.forEach((m) => {
        const key = m.studentId.trim().toLowerCase();
        if (skipDuplicates && key && existingIds.has(key)) {
          skippedCount += 1;
          return;
        }
        if (key) existingIds.add(key);
        toInsert.push(m);
      });

      if (toInsert.length === 0) {
        showToast("รายชื่อทั้งหมดมีอยู่ในระบบแล้ว (ข้ามรายการซ้ำทั้งหมด)");
        return;
      }

      updateState((prev) => ({
        ...prev,
        members: [...prev.members, ...toInsert].sort(
          (a, b) => a.orderNo - b.orderNo
        ),
        campaigns: prev.campaigns.map((c) => {
          const updatedPayments = { ...c.payments };
          toInsert.forEach((m) => {
            updatedPayments[m.id] = {
              memberId: m.id,
              status: c.status === "completed" ? "paid" : "unpaid",
            };
          });
          return { ...c, payments: updatedPayments };
        }),
      }));
    }

    const suffix = skippedCount > 0 ? ` (ข้ามซ้ำ ${skippedCount} คน)` : "";
    showToast(
      mode === "replace"
        ? `แทนที่รายชื่อสมาชิกด้วยข้อมูลจากไฟล์จำนวน ${toInsert.length} คนเรียบร้อยแล้ว${suffix}`
        : `นำเข้าสมาชิกใหม่จำนวน ${toInsert.length} คนเรียบร้อยแล้ว${suffix}`
    );

    runDbMutation(
      () => dbImportMembers(toInsert, campaigns, mode),
      "เกิดข้อผิดพลาดในการนำเข้าสมาชิก"
    );
  };

  const resetAllData = () => {
    const oldTransactions = transactions;
    setState(DEFAULT_STATE);
    setSelectedCampaignId("");
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    showToast("ล้างข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้นแล้ว");

    runDbMutation(
      () => dbResetAllData(oldTransactions),
      "เกิดข้อผิดพลาดในการล้างข้อมูลบนฐานข้อมูล"
    );
  };

  return (
    <CashflowContext.Provider
      value={{
        members,
        transactions,
        campaigns,
        lastUpdatedLabel,
        selectedCampaignId,
        setSelectedCampaignId,
        isLoading,
        dbError,
        refreshData,
        totalIncome,
        totalExpense,
        currentBalance,
        incomeCount,
        expenseCount,
        totalUnpaidAmount,
        activeUnpaidCount,
        activeCampaign,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        importTransactions,
        addCampaign,
        updateCampaign,
        deleteCampaign,
        toggleMemberPayment,
        addMember,
        updateMember,
        deleteMember,
        importMembers,
        resetAllData,
        isTransactionModalOpen,
        editingTransaction,
        openTransactionModal: () => {
          setEditingTransaction(null);
          setIsTransactionModalOpen(true);
        },
        openEditTransactionModal: (tx) => {
          setEditingTransaction(tx);
          setIsTransactionModalOpen(true);
        },
        closeTransactionModal: () => {
          setIsTransactionModalOpen(false);
          setEditingTransaction(null);
        },
        isCampaignModalOpen,
        editingCampaign,
        openCampaignModal: () => {
          setEditingCampaign(null);
          setIsCampaignModalOpen(true);
        },
        openEditCampaignModal: (campaign) => {
          setEditingCampaign(campaign);
          setIsCampaignModalOpen(true);
        },
        closeCampaignModal: () => {
          setIsCampaignModalOpen(false);
          setEditingCampaign(null);
        },
        slipPreview,
        openSlipPreview: (data) => setSlipPreview(data),
        closeSlipPreview: () => setSlipPreview(null),
        toastMessage,
        showToast,
      }}
    >
      {children}
    </CashflowContext.Provider>
  );
}

export function useCashflow(): CashflowContextValue {
  const ctx = useContext(CashflowContext);
  if (!ctx) {
    throw new Error("useCashflow must be used within CashflowProvider");
  }
  return ctx;
}
