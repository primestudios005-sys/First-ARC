import type { SupabaseClient } from "@supabase/supabase-js";

export const cheerPresets = [
  "Keep going!", "Proud of you!", "You've got this!", "Great streak!", "Nice work this week!",
] as const;

export type CheerPreset = (typeof cheerPresets)[number];

export type PartnerProgress = {
  display_name: string;
  current_streak: number;
  done: number;
  partly_done: number;
  skipped: number;
  not_checked_in: number;
  last_check_in: string | null;
};

export type ReceivedCheer = {
  id: string;
  connection_id: string;
  preset: CheerPreset;
  sent_at: string;
};

export type PartnerDashboard = {
  invite: { code: string; expires_at: string } | null;
  partners: { id: string; progress: PartnerProgress }[];
  cheers: ReceivedCheer[];
};

export type RedeemResult = "connected" | "invalid" | "limited" | "self" | "duplicate" | "capacity";
export type CheerResult = "sent" | "limited" | "unavailable";

// Use the signed-in client's session. The functions derive ownership from auth.uid().
export async function loadPartners(client: SupabaseClient, signal?: AbortSignal): Promise<PartnerDashboard> {
  const request = client.rpc("get_first_arc_partners");
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw error;
  return data;
}

export async function createPartnerInvite(client: SupabaseClient) {
  const { error } = await client.rpc("create_partner_invite");
  if (error) throw error;
}

export async function cancelPartnerInvite(client: SupabaseClient) {
  const { error } = await client.rpc("cancel_partner_invite");
  if (error) throw error;
}

export async function redeemPartnerInvite(client: SupabaseClient, code: string): Promise<RedeemResult> {
  const { data, error } = await client.rpc("accept_partner_invite", { p_code: code });
  if (error) throw error;
  return data;
}

export async function removePartner(client: SupabaseClient, connectionId: string) {
  const { error } = await client.rpc("remove_partner", { p_connection_id: connectionId });
  if (error) throw error;
}

export async function sendPartnerCheer(client: SupabaseClient, connectionId: string, preset: CheerPreset): Promise<CheerResult> {
  const { data, error } = await client.rpc("send_partner_cheer", { p_connection_id: connectionId, p_preset: preset });
  if (error) throw error;
  return data;
}

export async function loadReceivedCheers(client: SupabaseClient): Promise<ReceivedCheer[]> {
  const { data, error } = await client.rpc("list_received_partner_cheers");
  if (error) throw error;
  return data;
}
