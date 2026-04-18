import { Resend } from "resend";
import { z } from "zod";

// Environment variable validation
if (!process.env.RESEND_API_KEY) {
  throw new Error("RESEND_API_KEY is missing");
}

const resend = new Resend(process.env.RESEND_API_KEY);

// Type-safe email sending
const SendEmailSchema = z.object({
  to: z.string().email(),
  from: z.string().email(),
  subject: z.string().min(1).max(200),
  text: z.string().optional(),
  html: z.string().optional(),
});

type SendEmailInput = z.infer<typeof SendEmailSchema>;

export class ResendService {
  async sendEmail(input: SendEmailInput): Promise<{ success: boolean; error?: string }> {
    try {
      // Validate input
      const parsed = SendEmailSchema.parse(input);

      // Prevent abuse with rate limiting (10 emails per 10 seconds per tenant)
      // In production, use Redis or Supabase KV for distributed rate limiting
      const key = `email_rate_limit:${parsed.to}`;
      const now = Date.now();
      const windowMs = 10 * 1000;
      const maxCount = 10;

      const lastSent = global.rateLimitStore?.[key] || [];
      const recent = lastSent.filter((t: number) => t > now - windowMs);

      if (recent.length >= maxCount) {
        return { success: false, error: "Rate limit exceeded" };
      }

      recent.push(now);
      if (!global.rateLimitStore) global.rateLimitStore = {};
      global.rateLimitStore[key] = recent;

      const { data, error } = await resend.emails.send({
        ...parsed,
        // Ensure from address domain is verified in Resend
        from: parsed.from,
      });

      if (error) {
        console.error("Resend error:", error);
        return { success: false, error: error.message };
      }

      return { success: true, error: undefined };
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return { success: false, error: `Validation error: ${error.message}` };
      }
      return { success: false, error: error.message };
    }
  }

  async sendShiftAssignedEmail(staffEmail: string, staffName: string, shiftDetails: {
    date: string;
    start: string;
    end: string;
    role: string;
    location: string;
  }, language: 'en' | 'es' = 'en'): Promise<{ success: boolean; error?: string }> {
    const translations = {
      en: {
        subject: "New Shift Assigned",
        hello: "Hello",
        body: `You've been assigned a new shift at`,
        details: "Shift Details",
        date: "Date",
        start: "Start",
        end: "End",
        role: "Role",
        location: "Location",
        thanks: "See you there!",
        signature: "The ShiftPilot Team"
      },
      es: {
        subject: "Nuevo turno asignado",
        hello: "Hola",
        body: `Se te ha asignado un nuevo turno en`,
        details: "Detalles del turno",
        date: "Fecha",
        start: "Inicio",
        end: "Fin",
        role: "Rol",
        location: "Ubicación",
        thanks: "¡Nos vemos allí!",
        signature: "El equipo de ShiftPilot"
      }
    };

    const t = translations[language];

    const html = `
      <div style="font-family: sans-serif; line-height: 1.6; color: #1a1f36; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">${t.hello} ${staffName},</h2>
        <p>${t.body} <strong>${shiftDetails.location}</strong>!</p>

        <h3 style="color: #1a1f36; border-bottom: 2px solid #2563eb; padding-bottom: 4px;">${t.details}</h3>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>${t.date}:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${shiftDetails.date}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>${t.start}:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${shiftDetails.start}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>${t.end}:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${shiftDetails.end}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>${t.role}:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${shiftDetails.role}</td></tr>
          <tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><strong>${t.location}:</strong></td><td style="padding: 8px; border: 1px solid #e2e8f0;">${shiftDetails.location}</td></tr>
        </table>

        <p><em>${t.thanks}</em></p>
        <p style="color: #4e5579; font-size: 0.9rem;">— ${t.signature}</p>
      </div>
    `;

    return this.sendEmail({
      to: staffEmail,
      from: "ShiftPilot <notifications@shiftpilot.com>",
      subject: t.subject,
      html,
      text: `${t.hello} ${staffName}, you have a new shift at ${shiftDetails.location} on ${shiftDetails.date} from ${shiftDetails.start} to ${shiftDetails.end}. Role: ${shiftDetails.role}. ${t.thanks}`
    });
  }
}

export const resendService = new ResendService();

// Mock for testing
export const mockResendService = {
  sendEmail: vi.fn().mockResolvedValue({ success: true }),
  sendShiftAssignedEmail: vi.fn().mockResolvedValue({ success: true }),
} as unknown as ResendService;