export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type QuoteStatus =
  | "New"
  | "Consultation Scheduled"
  | "Proposal Sent"
  | "Won"
  | "Lost";

export type QuoteService =
  | "AI Training"
  | "AI Strategy"
  | "Process Automation"
  | "Copilot Studio Development"
  | "Research & Evaluation"
  | "Other";

export type AIExperience = "Beginner" | "Intermediate" | "Advanced";
export type BudgetRange = "Under £500" | "£500–£2,000" | "£2,000–£5,000" | "£5,000+";

export interface QuoteRequest extends Record<string, unknown> {
  id: string;
  created_at: string;
  full_name: string;
  email: string;
  organisation: string | null;
  job_title: string | null;
  service_required: QuoteService | null;
  team_size: number | null;
  ai_experience: AIExperience | null;
  preferred_date: string | null;
  preferred_time: string | null;
  budget_range: BudgetRange | null;
  additional_information: string | null;
  status: QuoteStatus;
}

export interface QuoteRequestSubmission extends Record<string, unknown> {
  full_name: string;
  email: string;
  organisation: string | null;
  job_title: string | null;
  service_required: QuoteService | null;
  team_size: number | null;
  ai_experience: AIExperience | null;
  preferred_date: string | null;
  preferred_time: string | null;
  budget_range: BudgetRange | null;
  additional_information: string | null;
}

export interface Database {
  public: {
    Tables: {
      member_profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          organization: string;
          bio: string;
          website: string;
          subscription_status: "inactive" | "active" | "past_due" | "cancelled";
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          subscription_plan: string | null;
          current_period_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string;
          organization?: string;
          bio?: string;
          website?: string;
          subscription_status?: "inactive" | "active" | "past_due" | "cancelled";
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          subscription_plan?: string | null;
          current_period_end?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          organization?: string;
          bio?: string;
          website?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      quote_requests: {
        Row: QuoteRequest;
        Insert: QuoteRequestSubmission & {
          id?: string;
          created_at?: string;
          status?: QuoteStatus;
        };
        Update: Partial<QuoteRequestSubmission> & {
          id?: string;
          created_at?: string;
          status?: QuoteStatus;
        };
        Relationships: [];
      };
      quote_admins: {
        Row: { user_id: string; created_at: string };
        Insert: { user_id: string; created_at?: string };
        Update: { user_id?: string; created_at?: string };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_quote_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
