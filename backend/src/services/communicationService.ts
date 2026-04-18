/**
 * Service layer abstraction for communication features
 * Used by cron jobs and internal systems
 */

import { twilioService } from "../lib/twilio";

// Called by scheduled job
export async function sendSMSReminders() {
  const twoHoursFromNow = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const cutoff = new Date(Date.now() + 2 * 60 * 60 * 1000 + 5 * 60 * 1000); // 5 min window

  const { data: shifts, error } = await supabase
    .from("app_8d14_shifts")
    .select("id, staff:app_8d14_staff(id, name, phone, language)")
    .gte("start_time", twoHoursFromNow.toISOString())
    .lt("start_time", cutoff.toISOString())
    .eq("status", "scheduled");

  if (error) {
    console.error("Failed to fetch shifts for SMS:", error);
    return;
  }

  const recipients = shifts
    .map(s => ({
      phone: s.staff?.phone,
      name: s.staff?.name,
      language: (s.staff?.language as 'en' | 'es') || 'en'
    }))
    .filter(r => r.phone && r.name) as { phone: string; name: string; language: 'en' | 'es' }[];

  if (recipients.length === 0) return;

  // Group by country code for better deliverability
  const grouped = recipients.reduce((acc, r) => {
    const cc = r.phone.startsWith("+1") ? "us" : "intl";
    acc[cc] = acc[cc] || [];
    acc[cc].push(r);
    return acc;
  }, {} as Record<string, typeof recipients>);

  // Send in batches with delays
  for (const [region, batch] of Object.entries(grouped)) {
    await Promise.all(
      batch.map(async (r) => {
        try {
          await twilioService.sendShiftReminder(r.phone, r.name, r.language);
        } catch (error) {
          console.error(`Failed to send SMS to ${r.phone}:`, error);
        }
      })
    );

    // Avoid hitting rate limits
    if (region === "us") {
      await new Promise(resolve => setTimeout(resolve, 500)); // 500ms between batches
    } else {
      await new Promise(resolve => setTimeout(resolve, 2000)); // 2s for intl
    }
  }
}

export async function sendShiftAssignedEmail(
  staffEmail: string,
  staffName: string,
  shiftDetails: {
    date: string;
    start: string;
    end: string;
    role: string;
    location: string;
  },
  language: 'en' | 'es' = 'en'
) {
  return await resendService.sendShiftAssignedEmail(
    staffEmail,
    staffName,
    shiftDetails,
    language
  );
}