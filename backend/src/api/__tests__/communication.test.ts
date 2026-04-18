import request from "supertest";
import app from "../../server";
import { authMiddleware } from "../../middleware/auth";

// Mock dependencies
vi.mock("../../middleware/auth", () => ({
  authMiddleware: vi.fn().mockImplementation(() => (req, res, next) => {
    req.userId = "user_123";
    req.tenantId = "tenant_123";
    next();
  })
}));

vi.mock("../../lib/resend", () => ({
  resendService: {
    sendShiftAssignedEmail: vi.fn().mockResolvedValue({ success: true })
  }
}));

vi.mock("../../lib/twilio", () => ({
  twilioService: {
    sendSMS: vi.fn().mockResolvedValue({ success: true })
  }
}));

vi.mock("../../utils/auditLog", () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined)
}));

describe("Communication API Routes", () => {
  describe("POST /api/communication/email/shift-assigned", () => {
    it("should send shift assigned email", async () => {
      const response = await request(app)
        .post("/api/communication/email/shift-assigned")
        .send({
          staff_email: "staff@example.com",
          staff_name: "John Doe",
          shift_details: {
            date: "2025-04-15",
            start: "18:00",
            end: "22:00",
            role: "Server",
            location: "Main Restaurant"
          }
        });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true });
    });

    it("should validate required fields", async () => {
      const response = await request(app)
        .post("/api/communication/email/shift-assigned")
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid request data");
    });
  });

  describe("POST /api/communication/sms/send", () => {
    it("should send SMS", async () => {
      const response = await request(app)
        .post("/api/communication/sms/send")
        .send({
          phone: "+15555555555",
          message: "Test message"
        });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true });
    });
  });

  describe("POST /api/communication/sms/reminder", () => {
    it("should send batch SMS reminders", async () => {
      const response = await request(app)
        .post("/api/communication/sms/reminder")
        .send([
          {
            phone: "+15555555555",
            name: "John",
            language: "en"
          },
          {
            phone: "+15555555556",
            name: "Ana",
            language: "es"
          }
        ]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.total).toBe(2);
    });
  });
});