import cron from "node-cron";
import { dataExportService } from "../services/dataExportService";
import { sendSMSReminder } from "../services/communicationService";

// Run every day at 8 AM UTC = 12 AM PST
cron.schedule("0 8 * * *", async () => {
  console.log("Running daily SMS shift reminders");
  await sendSMSReminders();
});

// Weekly payroll digest — Sunday at 6 AM UTC = Saturday 10 PM PST
cron.schedule("0 6 * * 0", async () => {
  console.log("Running weekly payroll digest");
  // Triggered via Supabase pg_cron → Resend → Email
});

async function sendSMSReminders() {
  const twoHoursFromNow = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const cutoff = new Date(Date.now() + 2 * 60 * 60 * 1000 + 5 * 60 * 1000); // 5 min window

  const { data: shifts, error } = await supabase
    .from("app_8d14_shifts")
    .select("id, staff:app_8d14_staff(id, name, phone)")
    .gte("start_time", twoHoursFromNow.toISOString())
    .lt("start_time", cutoff.toISOString())
    .eq("status", "scheduled");

  if (error) {
    console.error("Failed to fetch shifts for SMS:", error);
    return;
  }

  for (const shift of shifts) {
    if (shift.staff?.phone) {
      await sendSMSReminder(
        shift.staff.phone,
        `Hi ${shift.staff.name}, your shift starts in 2 hours. See you soon!`
      );
    }
  }
}

// Setup pg_cron job (idempotent)
export async function setupScheduledJobs() {
  const { error } = await supabase.rpc("pg_cron_enable");
  if (error && !error.message.includes("already exists")) {
    console.error("Failed to enable pg_cron:", error);
  }

  // Weekly payroll digest
  await supabase.rpc("cron_schedule", {
    schedule_name: "weekly-payroll-digest",
    schedule: "0 6 * * 0", // Sunday 6 AM UTC
    command: "select net.http_post('https://[YOUR_PROJECT_REF].functions.supabase.co/scheduled-payroll-digest', '{}', headers := '{\"Authorization: Bearer [ANON_KEY]\"}');"
  }).catch(() => {});

  // Daily SMS reminder
  await supabase.rpc("cron_schedule", {
    schedule_name: "daily-sms-reminder",
    schedule: "0 8 * * *", // Every day 8 AM UTC
    command: "select net.http_post('https://[YOUR_PROJECT_REF].functions.supabase.co/daily-sms-reminder', '{}', headers := '{\"Authorization: Bearer [ANON_KEY]\"}');"
  }).catch(() => {});
}