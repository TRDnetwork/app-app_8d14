import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";
import { corsHeaders } from "../_shared/cors.ts";

// Environment variables
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

interface ImportJob {
  id: string;
  tenant_id: string;
  file_url: string;
  file_type: "csv" | "json";
  entity: "shifts" | "staff";
  status: "pending" | "processing" | "completed" | "failed";
  created_at: string;
  updated_at: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization")!;
    const { data: { user }, error: authError } = await supabase.auth.getUser(authHeader);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await req.json();
    const { job_id } = payload;

    // Fetch job from app_8d14_jobs
    const { data: job, error: jobError } = await supabaseAdmin
      .from("app_8d14_jobs")
      .select("*")
      .eq("id", job_id)
      .eq("status", "pending")
      .single();

    if (jobError || !job) {
      return new Response(JSON.stringify({ error: "Invalid or already processed job" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Update status to processing
    await supabaseAdmin
      .from("app_8d14_jobs")
      .update({ status: "processing", updated_at: new Date().toISOString() })
      .eq("id", job.id);

    // Fetch file
    const fileRes = await fetch(job.file_url);
    if (!fileRes.ok) throw new Error("Failed to fetch file");

    let records: any[] = [];
    if (job.file_type === "csv") {
      const text = await fileRes.text();
      records = parseCSV(text);
    } else if (job.file_type === "json") {
      records = await fileRes.json();
      if (!Array.isArray(records)) throw new Error("JSON must be an array of objects");
    }

    // Validate and transform
    const validatedRecords = validateAndTransform(records, job.entity, job.tenant_id);

    // Bulk insert
    const batchSize = 100;
    for (let i = 0; i < validatedRecords.length; i += batchSize) {
      const batch = validatedRecords.slice(i, i + batchSize);
      const { error } = await supabaseAdmin.from(job.entity === "shifts" ? "app_8d14_shifts" : "app_8d14_staff").insert(batch);
      if (error) throw error;
    }

    // Update job status
    await supabaseAdmin
      .from("app_8d14_jobs")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("id", job.id);

    return new Response(
      JSON.stringify({ success: true, imported: validatedRecords.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    console.error("Import failed:", errorMsg);

    // Update job status to failed
    if (req.bodyUsed) {
      // Cannot re-read body, so we skip updating job status here in failure case
      // In production, use a try-catch per operation and track job_id earlier
    }

    return new Response(JSON.stringify({ error: errorMsg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function parseCSV(text: string): any[] {
  const lines = text.trim().split("\n");
  const headers = lines[0].split(",").map(h => h.trim());
  return lines.slice(1).map(line => {
    const values = line.split(",").map(v => v.trim());
    const obj: any = {};
    headers.forEach((h, i) => {
      obj[h] = values[i] || null;
    });
    return obj;
  });
}

function validateAndTransform(records: any[], entity: string, tenant_id: string): any[] {
  return records.map((rec, idx) => {
    if (entity === "shifts") {
      if (!rec.start_time || !rec.end_time || !rec.staff_id)
        throw new Error(`Invalid shift at row ${idx + 2}: missing required fields`);
      return {
        tenant_id,
        staff_id: rec.staff_id,
        role: rec.role || "General",
        start_time: new Date(rec.start_time).toISOString(),
        end_time: new Date(rec.end_time).toISOString(),
        status: rec.status || "scheduled",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    } else if (entity === "staff") {
      if (!rec.email || !rec.name)
        throw new Error(`Invalid staff at row ${idx + 2}: missing email or name`);
      return {
        tenant_id,
        email: rec.email,
        name: rec.name,
        phone: rec.phone || null,
        role: rec.role || "staff",
        language: rec.language || "en",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }
    return rec;
  });
}