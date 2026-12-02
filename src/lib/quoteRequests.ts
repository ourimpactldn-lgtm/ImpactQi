import type { QuoteRequest, QuoteRequestSubmission, QuoteStatus } from "../types/database.types";
import { supabase } from "./supabase";

function requireSupabase() {
  if (!supabase) {
    throw new Error("Quote requests are temporarily unavailable because the service is not configured.");
  }
  return supabase;
}

export async function submitQuoteRequest(request: QuoteRequestSubmission): Promise<void> {
  const { error } = await requireSupabase().from("quote_requests").insert(request);
  if (error) throw new Error(`We could not submit your request. ${error.message}`);
}

export async function getQuoteRequests(): Promise<QuoteRequest[]> {
  const { data, error } = await requireSupabase()
    .from("quote_requests")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Unable to load quote requests. ${error.message}`);
  return data ?? [];
}

export async function updateQuoteRequestStatus(id: string, status: QuoteStatus): Promise<void> {
  const { error } = await requireSupabase()
    .from("quote_requests")
    .update({ status })
    .eq("id", id);
  if (error) throw new Error(`Unable to update this enquiry. ${error.message}`);
}

export async function deleteQuoteRequest(id: string): Promise<void> {
  const { error } = await requireSupabase().from("quote_requests").delete().eq("id", id);
  if (error) throw new Error(`Unable to delete this enquiry. ${error.message}`);
}

export async function isQuoteAdmin(userId: string): Promise<boolean> {
  const { data, error } = await requireSupabase()
    .from("quote_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Unable to verify dashboard access. ${error.message}`);
  return Boolean(data);
}
