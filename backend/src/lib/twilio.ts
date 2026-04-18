import { Twilio } from "twilio";
import { z } from "zod";

// Environment variable validation
if (!process.env.TWILIO_ACCOUNT_SID) {
  throw new Error("TWILIO_ACCOUNT_SID is missing");
}
if (!process.env.TWILIO_AUTH_TOKEN) {
  throw new Error("TWILIO_AUTH_TOKEN is missing");
}
if (!process.env.TWILIO_PHONE_NUMBER) {
  throw new Error("TWILIO_PHONE_NUMBER is missing");
}

const client = new Twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const SendSmsSchema = z.object({
  to: z.string().regex(/^\+?[1-9]\d{1,14}$/), // E.164 format
  body: z.string().min(1).max(1600), // SMS length limits
});

type SendSmsInput = z.infer<typeof SendSmsSchema>;

export class TwilioService {
  private readonly MAX_RETRIES = 3;
  private readonly BASE_DELAY = 1000; // 1 second

  async sendSMS(input: SendSmsInput): Promise<{ success: boolean; error?: string }> {
    try {
      const parsed = SendSmsSchema.parse(input);

      // Apply rate limiting: max 1 request per second per number
      const key = `sms_rate_limit:${parsed.to}`;
      const now = Date.now();
      const windowMs = 1000;

      const lastSent = global.smsRateLimitStore?.[key] || 0;
      if (lastSent > now - windowMs) {
        return { success: false, error: "SMS rate limit exceeded (1 per second)" };
      }

      if (!global.smsRateLimitStore) global.smsRateLimitStore = {};
      global.smsRateLimitStore[key] = now;

      // Exponential backoff with jitter
      for (let i = 0; i < this.MAX_RETRIES; i++) {
        try {
          await client.messages.create({
            body: parsed.body,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: parsed.to,
          });

          return { success: true };
        } catch (error: any) {
          if (i === this.MAX_RETRIES - 1) {
            console.error("Twilio final send failed:", error);
            return { success: false, error: error.message || "SMS send failed after retries" };
          }

          const delay = this.BASE_DELAY * Math.pow(2, i) + Math.random() * 1000;
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }

      return { success: true };
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return { success: false, error: `Validation failed: ${error.message}` };
      }
      return { success: false, error: error.message };
    }
  }

  async sendShiftReminder(phone: string, name: string, language: 'en' | 'es' = 'en'): Promise<{ success: boolean; error?: string }> {
    const messages = {
      en: `Hi ${name}, your shift starts in 2 hours. See you soon!`,
      es: `Hola ${name}, tu turno comienza en 2 horas. ¡Nos vemos pronto!`
    };

    return this.sendSMS({
      to: phone,
      body: messages[language]
    });
  }
}

export const twilioService = new TwilioService();

// Mock for testing
export const mockTwilioService = {
  sendSMS: vi.fn().mockResolvedValue({ success: true }),
  sendShiftReminder: vi.fn().mockResolvedValue({ success: true }),
} as unknown as TwilioService;