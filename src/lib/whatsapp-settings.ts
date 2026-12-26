import { getWorkspace, saveWorkspace } from "./store";
import { isSupabaseAdminConfigured, supabaseAdminFetch } from "./supabase-server";

export interface AuthoritativeAutoReplySetting {
  organizationId: string;
  autoReplyEnabled: boolean;
  updatedBy: string;
  updatedAt: string;
  settingVersion: number;
}

interface SupabaseWhatsAppSettingRow {
  organization_id: string;
  auto_reply_enabled: boolean;
  updated_by: string;
  updated_at: string;
  setting_version: number;
}

export async function getAuthoritativeAutoReplySetting(
  organizationId: string
): Promise<AuthoritativeAutoReplySetting> {
  if (isSupabaseAdminConfigured()) {
    const { data, error } = await supabaseAdminFetch<SupabaseWhatsAppSettingRow[]>(
      `whatsapp_settings?organization_id=eq.${encodeURIComponent(
        organizationId
      )}&select=organization_id,auto_reply_enabled,updated_by,updated_at,setting_version&limit=1`
    );

    if (!error && data && data.length > 0) {
      const row = data[0];
      return {
        organizationId: row.organization_id,
        autoReplyEnabled: Boolean(row.auto_reply_enabled),
        updatedBy: row.updated_by,
        updatedAt: row.updated_at,
        settingVersion: Number(row.setting_version) || 1,
      };
    }

    if (!error && data && data.length === 0) {
      const now = new Date().toISOString();
      const ws = getWorkspace(organizationId);
      const initialEnabled = ws.whatsappGlobalAutoReply === true ? true : false;
      const { data: inserted } = await supabaseAdminFetch<
        SupabaseWhatsAppSettingRow[]
      >("whatsapp_settings", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          organization_id: organizationId,
          auto_reply_enabled: initialEnabled,
          updated_by: "system-init",
          updated_at: now,
          setting_version: 1,
        }),
      });
      if (inserted && inserted.length > 0) {
        return {
          organizationId: inserted[0].organization_id,
          autoReplyEnabled: Boolean(inserted[0].auto_reply_enabled),
          updatedBy: inserted[0].updated_by,
          updatedAt: inserted[0].updated_at,
          settingVersion: Number(inserted[0].setting_version) || 1,
        };
      }
    }
  }

  const ws = getWorkspace(organizationId);
  return {
    organizationId,
    autoReplyEnabled: ws.whatsappGlobalAutoReply ?? false,
    updatedBy: "local-store",
    updatedAt: new Date().toISOString(),
    settingVersion: 1,
  };
}

export async function setAuthoritativeAutoReplySetting({
  organizationId,
  enabled,
  updatedBy,
}: {
  organizationId: string;
  enabled: boolean;
  updatedBy: string;
}): Promise<AuthoritativeAutoReplySetting> {
  const current = await getAuthoritativeAutoReplySetting(organizationId);
  const nextVersion = current.settingVersion + 1;
  const now = new Date().toISOString();

  if (isSupabaseAdminConfigured()) {
    const { data, error } = await supabaseAdminFetch<SupabaseWhatsAppSettingRow[]>(
      "whatsapp_settings?on_conflict=organization_id",
      {
        method: "POST",
        headers: {
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify({
          organization_id: organizationId,
          auto_reply_enabled: enabled,
          updated_by: updatedBy,
          updated_at: now,
          setting_version: nextVersion,
        }),
      }
    );

    if (error || !data || data.length === 0) {
      throw new Error(error || "Failed to persist Auto Reply setting in Supabase.");
    }

    // Record audit log
    await supabaseAdminFetch("whatsapp_settings_audit", {
      method: "POST",
      body: JSON.stringify({
        organization_id: organizationId,
        previous_value: current.autoReplyEnabled,
        new_value: enabled,
        updated_by: updatedBy,
        setting_version: nextVersion,
        created_at: now,
      }),
    });
  }

  const ws = getWorkspace(organizationId);
  ws.whatsappGlobalAutoReply = enabled;
  saveWorkspace(organizationId, ws);

  return {
    organizationId,
    autoReplyEnabled: enabled,
    updatedBy,
    updatedAt: now,
    settingVersion: nextVersion,
  };
}
