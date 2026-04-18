import { Router } from "express";
import { z } from "zod";
import { twilioService } from "../../lib/twilio";
import { authMiddleware } from "../../middleware/auth";
import { logAuditEvent } from "../../utils/auditLog";

const router = Router();

const SendSmsSchema = z.object({
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/),
  message: z.string().min(1).max(1600),
  language: z.enum(["en", "es"]).optional().default("en"),
});

/**
 * @route POST /api/communication/sms/send
 * @desc Send SMS to staff (e.g. shift reminder)
 * @access Owner, Manager, System
 */
router.post("/send", authMiddleware(["owner", "manager"]), async (req, res) => {
  try {
    const result = SendSmsSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: "Invalid request data", details: result.error.errors });
    }

    const { phone, message, language } = result.data;

    const response = await twilioService.sendSMS({ to: phone, body: message });

    if (!response.success) {
      return res.status(500).json({ error: "Failed to send SMS", details: response.error });
    }

    // Log audit
    await logAuditEvent(
      req.tenantId,
      req.userId,
      "SMS_SENT",
      "communication",
      "unknown",
      { to: phone, language }
    );

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("SMS send handler error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * @route POST /api/communication/sms/reminder
 * @desc Send standardized shift reminder SMS
 * @access System (cron job)
 */
router.post("/reminder", async (req, res) => {
  // This endpoint is called by internal cron job
  // No auth required but rate limited

  try {
    const result = z.array(z.object({
      phone: z.string().regex(/^\+?[1-9]\d{1,14}$/),
      name: z.string().min(1),
      language: z.enum(["en", "es"]).optional().default("en"),
    })).safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({ error: "Invalid request data", details: result.error.errors });
    }

    const responses = await Promise.all(
      result.data.map(async (item) => {
        const response = await twilioService.sendShiftReminder(item.phone, item.name, item.language);
        return { phone: item.phone, success: response.success, error: response.error };
      })
    );

    const failed = responses.filter(r => !r.success);
    if (failed.length > 0) {
      console.warn("Some SMS reminders failed:", failed);
    }

    return res.status(200).json({
      success: true,
      total: responses.length,
      failed: failed.length,
      details: responses
    });
  } catch (error) {
    console.error("SMS reminder handler error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;