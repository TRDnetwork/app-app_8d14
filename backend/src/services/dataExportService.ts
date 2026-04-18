import { supabase } from "../config/supabase";
import { createClient } from "@supabase/supabase-js";
import { Readable } from "stream";
import { format } from "date-fns";

interface ExportFilters {
  tenant_id: string;
  start_date?: string;
  end_date?: string;
  status?: string[];
  role?: string;
}

class DataExportService {
  private supabaseAdmin = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  async exportToCSV(
    table: "shifts" | "staff",
    filters: ExportFilters
  ): Promise<Readable> {
    let query = this.supabaseAdmin
      .from(table === "shifts" ? "app_8d14_shifts" : "app_8d14_staff")
      .select("*", { count: "exact" })
      .eq("tenant_id", filters.tenant_id);

    if (filters.start_date) {
      query = query.gte("start_time", filters.start_date);
    }
    if (filters.end_date) {
      query = query.lte("start_time", filters.end_date);
    }
    if (filters.status && filters.status.length > 0) {
      query = query.in("status", filters.status);
    }
    if (filters.role) {
      query = query.eq("role", filters.role);
    }

    const { data, error, count } = await query;
    if (error) throw error;

    const csvRows = [Object.keys(data[0]).join(",")];
    data.forEach((row) => {
      const values = Object.values(row).map((v) =>
        typeof v === "string" ? `"${v.replace(/"/g, '""')}"` : v
      );
      csvRows.push(values.join(","));
    });

    const csvContent = csvRows.join("\n");
    return Readable.from([csvContent]);
  }

  async exportToJSON(
    table: "shifts" | "staff",
    filters: ExportFilters
  ): Promise<string> {
    let query = this.supabaseAdmin
      .from(table === "shifts" ? "app_8d14_shifts" : "app_8d14_staff")
      .select("*")
      .eq("tenant_id", filters.tenant_id);

    if (filters.start_date) {
      query = query.gte("start_time", filters.start_date);
    }
    if (filters.end_date) {
      query = query.lte("start_time", filters.end_date);
    }

    const { data, error } = await query;
    if (error) throw error;

    return JSON.stringify(data, null, 2);
  }

  async generatePayrollCSV(tenant_id: string, start_date: string, end_date: string): Promise<Readable> {
    const { data, error } = await this.supabaseAdmin.rpc("calculate_payroll_hours", {
      p_tenant_id: tenant_id,
      p_start_date: start_date,
      p_end_date: end_date,
    });

    if (error) throw error;

    const headers = ["Staff Name", "Role", "Total Hours", "Hourly Rate", "Gross Pay"];
    const rows = [
      headers.join(","),
      ...data.map((r: any) =>
        [r.name, r.role, r.hours, r.hourly_rate, r.gross_pay]
          .map((v) => `"${v}"`)
          .join(",")
      ),
    ];

    const content = rows.join("\n");
    return Readable.from([content]);
  }
}

export const dataExportService = new DataExportService();