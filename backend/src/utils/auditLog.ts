import { supabase } from "../config/supabase";

export async function logAuditEvent(
  tenant_id: string,
  user_id: string,
  action: string,
  entity: string,
  entity_id: string,
  details: Record<string, any> = {}
) {
  await supabase.from("app_8d14_audit_logs").insert({
    tenant_id,
    user_id,
    action,
    entity,
    entity_id,
    details,
    created_at: new Date().toISOString(),
  });
}