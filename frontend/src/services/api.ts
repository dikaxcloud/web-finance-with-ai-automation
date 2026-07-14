import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { toast } from "@/components/ui/toast";

// ─── Types ──────────────────────────────
export interface Transaction {
  id: string;
  type: "income" | "expense" | "saving";
  amount: number;
  description: string;
  category_name: string | null;
  transaction_date: string;
  created_at: string;
}

export interface Summary {
  balance: number;
  income: number;
  expense: number;
  month: number;
  year: number;
}

export interface Insights {
  savings_rate: number;
  total_income: number;
  total_expense: number;
  health_score: number;
  tips: string[];
}

// ─── Summary ───────────────────────────
export function useSummary() {
  return useQuery<Summary>({
    queryKey: ["summary"],
    queryFn: () => api.get("/transactions/summary").then((r) => r.data),
    staleTime: 15_000,
  });
}

// ─── Income ────────────────────────────
export interface IncomeItem {
  id: string;
  type: string;
  amount: number;
  description: string;
  category_name: string;
  source: string;
  transaction_date: string;
  created_at: string;
}

export interface IncomeResponse {
  items: IncomeItem[];
  total: number;
  page: number;
  limit: number;
  monthly_total: number;
  today_total: number;
  all_time_total: number;
  categories: { name: string; count: number; total: number }[];
  sources: Record<string, { count: number; total: number }>;
  telegram_recent: { id: string; amount: number; description: string; category_name: string; created_at: string }[];
  summary: { monthly: number; today: number; sources: Record<string, { count: number; total: number }> };
}

export function useIncome(params?: { page?: number; limit?: number; search?: string }) {
  return useQuery<IncomeResponse>({
    queryKey: ["income", params],
    queryFn: () =>
      api.get("/transactions/income", { params }).then((r) => r.data),
    staleTime: 30_000,
  });
}

// ─── Transactions ──────────────────────
export function useTransactions(type?: string) {
  return useQuery<Transaction[]>({
    queryKey: ["transactions", type],
    queryFn: () =>
      api
        .get("/transactions/", { params: { limit: 50, type } })
        .then((r) => r.data),
    staleTime: 15_000,
  });
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Transaction>) => api.post("/transactions/", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      toast("Transaksi berhasil dicatat", "success");
    },
    onError: () => toast("Gagal mencatat transaksi", "error"),
  });
}

// ─── Insights ──────────────────────────
export function useInsights() {
  return useQuery<Insights>({
    queryKey: ["insights"],
    queryFn: () => api.get("/ai/insights").then((r) => r.data),
    staleTime: 60_000,
  });
}

// ─── AI Ask ────────────────────────────
export function useAskAI() {
  return useMutation({
    mutationFn: (question: string) =>
      api.post("/ai/ask", null, { params: { question } }).then((r) => r.data.answer),
  });
}

// ─── Budgets ───────────────────────────
export interface Budget {
  id: string;
  category_name: string;
  amount: number;
  spent?: number;
  colors: string;
}

export function useBudgets() {
  return useQuery<Budget[]>({
    queryKey: ["budgets"],
    queryFn: () => api.get("/budgets/").then((r) => r.data),
  });
}

export function useCreateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Budget>) => api.post("/budgets/", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets"] });
      toast("Budget berhasil dibuat", "success");
    },
    onError: () => toast("Gagal membuat budget", "error"),
  });
}

// ─── Saving Goals ────────────────────────
export interface SavingGoal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  category: string;
  icon: string;
  color: string;
  deadline: string | null;
  notes: string | null;
  is_completed: boolean;
  created_at: string;
}

export function useGoals() {
  return useQuery<SavingGoal[]>({
    queryKey: ["goals"],
    queryFn: () => api.get("/goals/").then((r) => r.data),
  });
}

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<SavingGoal>) => api.post("/goals/", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      toast("Goal tabungan berhasil dibuat", "success");
    },
    onError: () => toast("Gagal membuat goal", "error"),
  });
}

export function useUpdateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<SavingGoal> & { id: string }) =>
      api.put(`/goals/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      toast("Goal berhasil diupdate", "success");
    },
    onError: () => toast("Gagal mengupdate goal", "error"),
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/goals/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      toast("Goal berhasil dihapus", "success");
    },
    onError: () => toast("Gagal menghapus goal", "error"),
  });
}

// ─── Bills ──────────────────────────────
export interface Bill {
  id: string;
  name: string;
  amount: number;
  category: string;
  due_date: number;
  is_paid: boolean;
  is_recurring: boolean;
}

export function useBills() {
  return useQuery<Bill[]>({
    queryKey: ["bills"],
    queryFn: () => api.get("/bills/").then((r) => r.data),
    staleTime: 15_000,
  });
}

export function usePayBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/bills/${id}/pay`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bills"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      toast("Tagihan sudah dibayar ✅", "success");
    },
    onError: () => toast("Gagal membayar tagihan", "error"),
  });
}

export function useDeleteBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/bills/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bills"] });
      toast("Tagihan berhasil dihapus", "success");
    },
    onError: () => toast("Gagal menghapus tagihan", "error"),
  });
}

// ─── Calendar Events ─────────────────────
export interface CalendarEvent {
  id: string;
  type: "bill" | "reminder" | "goal" | "transaction";
  title: string;
  amount: number;
  category: string;
  day: number;
  is_paid: boolean;
  icon: string;
}

export function useCalendarEvents(month?: number, year?: number) {
  const today = new Date();
  return useQuery<CalendarEvent[]>({
    queryKey: ["calendar-events", month || today.getMonth() + 1, year || today.getFullYear()],
    queryFn: () =>
      api.get("/calendar/events", { params: { month: month || today.getMonth() + 1, year: year || today.getFullYear() } }).then((r) => r.data),
    staleTime: 15_000,
  });
}

// ─── Weekly Chart ──────────────────────
export interface WeeklyDay {
  label: string;
  date: string;
  income: number;
  expense: number;
}

export function useWeeklyChart() {
  return useQuery<WeeklyDay[]>({
    queryKey: ["weekly-chart"],
    queryFn: () => api.get("/transactions/weekly").then((r) => r.data),
    staleTime: 30_000,
  });
}

export function useContributeToGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, amount, description }: { id: string; amount: number; description?: string }) =>
      api.post(`/goals/${id}/contribute`, { amount, description }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      toast("Tabungan berhasil ditambahkan!", "success");
    },
    onError: () => toast("Gagal menambah tabungan", "error"),
  });
}

// ─── User Profile / Settings ─────────────
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  locale: string;
  currency: string;
  preferences: Record<string, any>;
}

export function useProfile() {
  return useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: () => api.get("/users/profile").then((r) => r.data),
    staleTime: 30_000,
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<UserProfile>) => api.put("/users/profile", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast("Profil berhasil disimpan", "success");
    },
    onError: () => toast("Gagal menyimpan profil", "error"),
  });
}
