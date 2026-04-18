import { Router } from "express";
import { z } from "zod";
import { resendService } from "../../lib/resend";
import { authMiddleware } from "../../middleware/auth";
import { logAuditEvent } from "../../utils/auditLog";

const router = Router();

const SendShiftEmailSchema = z.object({
  staff_email: z.string().email(),
  staff_name: z.string().min(1),
  shift_details: z.object({
    date: z.string(),
    start: z.string(),
    end: z.string(),
    role: z.string(),
    location: z.string(),
  }),
  language: z.enum(["en", "es"]).optional().default("en"),
});

/**
 * @route POST /api/communication/email/shift-assigned
 * @desc Send shift assignment email to staff
 * @access Owner, Manager
 */
router.post("/shift-assigned", authMiddleware(["owner", "manager"]), async (req, res) => {
  try {
    const result = SendShiftEmailSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: "Invalid request data", details: result.error.errors });
    }

    const { staff_email, staff_name, shift_details, language } = result.data;

    const response = await resendService.sendShiftAssignedEmail(
      staff_email,
      staff_name,
      shift_details,
      language
    );

    if (!response.success) {
      return res.status(500).json({ error: "Failed to send email", details: response.error });
    }

    // Log audit
    await logAuditEvent(
      req.tenantId,
      req.userId,
      "EMAIL_SENT",
      "shift",
      "unknown", // entity_id not available here
      { type: "shift_assigned", to: staff_email, language }
    );

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Email send handler error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;