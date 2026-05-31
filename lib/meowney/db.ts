import type { SupabaseClient } from "@supabase/supabase-js";

// Tipos compartilhados entre o app e o banco
export type TxType = "income" | "expense";
export type Tx = { id: string; type: TxType; category: string; amount: number; description: string; date: string };
export type Goal = { id: string; name: string; target: number; current: number; icon: string; color: string };

export type UserData = {
  xp: number;
  streak: number;
  transactions: Tx[];
  goals: Goal[];
  achievements: string[];
};

type TxRow = { id: string; type: TxType; category: string; amount: number | string; description: string | null; date: string };
type GoalRow = { id: string; name: string; target: number | string; current: number | string; icon: string | null; color: string | null };

const mapTx = (r: TxRow): Tx => ({
  id: r.id, type: r.type, category: r.category,
  amount: Number(r.amount), description: r.description ?? "", date: r.date,
});
const mapGoal = (r: GoalRow): Goal => ({
  id: r.id, name: r.name, target: Number(r.target), current: Number(r.current),
  icon: r.icon ?? "target", color: r.color ?? "#4ECBA0",
});

// ─── Carrega TODOS os dados do usuário de uma vez ───
export async function loadUserData(supabase: SupabaseClient, userId: string): Promise<UserData> {
  const [profileRes, txRes, goalRes, achRes] = await Promise.all([
    supabase.from("profiles").select("xp, streak").eq("id", userId).maybeSingle(),
    supabase.from("transactions").select("id, type, category, amount, description, date").eq("user_id", userId).order("date", { ascending: false }),
    supabase.from("goals").select("id, name, target, current, icon, color").eq("user_id", userId).order("created_at", { ascending: true }),
    supabase.from("user_achievements").select("achievement_id").eq("user_id", userId),
  ]);

  return {
    xp: profileRes.data?.xp ?? 0,
    streak: profileRes.data?.streak ?? 0,
    transactions: (txRes.data ?? []).map(mapTx),
    goals: (goalRes.data ?? []).map(mapGoal),
    achievements: (achRes.data ?? []).map((a: { achievement_id: string }) => a.achievement_id),
  };
}

// ─── Transações ───
export async function addTransaction(supabase: SupabaseClient, userId: string, tx: Omit<Tx, "id">): Promise<Tx> {
  const { data, error } = await supabase
    .from("transactions")
    .insert({ user_id: userId, type: tx.type, category: tx.category, amount: tx.amount, description: tx.description, date: tx.date })
    .select("id, type, category, amount, description, date")
    .single();
  if (error) throw error;
  return mapTx(data as TxRow);
}

export async function removeTransaction(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw error;
}

// ─── Metas ───
export async function addGoal(supabase: SupabaseClient, userId: string, goal: Omit<Goal, "id">): Promise<Goal> {
  const { data, error } = await supabase
    .from("goals")
    .insert({ user_id: userId, name: goal.name, target: goal.target, current: goal.current, icon: goal.icon, color: goal.color })
    .select("id, name, target, current, icon, color")
    .single();
  if (error) throw error;
  return mapGoal(data as GoalRow);
}

export async function setGoalCurrent(supabase: SupabaseClient, id: string, current: number): Promise<void> {
  const { error } = await supabase.from("goals").update({ current }).eq("id", id);
  if (error) throw error;
}

// ─── Gamificação ───
export async function addAchievement(supabase: SupabaseClient, userId: string, achievementId: string): Promise<void> {
  // ignora duplicatas (unique constraint) silenciosamente
  await supabase.from("user_achievements").upsert(
    { user_id: userId, achievement_id: achievementId },
    { onConflict: "user_id,achievement_id", ignoreDuplicates: true },
  );
}

export async function saveXp(supabase: SupabaseClient, userId: string, xp: number): Promise<void> {
  await supabase.from("profiles").update({ xp }).eq("id", userId);
}
