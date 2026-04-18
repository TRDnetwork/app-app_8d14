# Security Scan Report

## Critical Issues
- [supabase/functions/scheduled-payroll-digest/index.ts, line 14] **Exposed API Keys**: `RESEND_API_KEY` is used directly without validation. If missing, the error could expose internal logic.  
  **Fix**: Validate presence of `RESEND_API_KEY` and use generic error messages.

- [backend/src/jobs/scheduledJobs.ts, line 38] **Exposed API Keys**: Hardcoded `[ANON_KEY]` and `[YOUR_PROJECT_REF]` in cron command string.  
  **Fix**: Replace with environment variables and sanitize inputs.

- [supabase/functions/data-importer/index.ts, line 53] **Path Traversal / Unsafe File Fetch**: `file_url` from DB is fetched without validation. Could allow SSRF.  
  **Fix**: Validate `file_url` is from trusted domains and use allowlist.

- [supabase/sql/rpc/calculate_payroll_hours.sql, line 10] **SQL Injection via Function Args**: While Postgres functions are generally safe, `p_tenant_id` is used directly in JOINs. Should validate tenant access.  
  **Fix**: Add tenant membership check to prevent cross-tenant data access even if RLS fails.

## Warnings
- [supabase/functions/scheduled-payroll-digest/index.ts, line 57] **XSS Risk in Email HTML**: Payroll data inserted directly into HTML email without escaping.  
  **Fix**: Escape dynamic values in email templates.

- [backend/src/services/dataExportService.ts, line 32] **Data Exposure in CSV**: Full object dump without field filtering. Could leak internal fields.  
  **Fix**: Explicitly select only safe fields for export.

- [backend/src/jobs/scheduledJobs.ts, line 10] **Missing Rate Limiting**: No protection on cron-triggered SMS job. Could lead to spam if misconfigured.  
  **Fix**: Add rate limiting or validation on SMS sends.

- [supabase/functions/data-importer/index.ts, line 83] **Insecure Error Handling**: Detailed error messages returned to client (e.g., row numbers).  
  **Fix**: Use generic error messages in production.

## Passed Checks
- RLS policies correctly implemented for `app_8d14_jobs`, `app_8d14_audit_logs`
- No raw SQL string concatenation in JS/TS files (except safe Supabase client usage)
- JWT usage pattern follows best practices (implied by architecture)
- CORS headers properly set in Deno functions
- No hardcoded secrets in most files (except one instance)
- Realtime subscriptions use tenant/user filters
- Input validation in data importer (basic)
- No use of `innerHTML` or DOM manipulation in provided code
- No `console.log` with sensitive data (except error logs, which are acceptable)