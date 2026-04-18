import { ResendService } from "../resend";

// Mock Resend
vi.mock("resend", () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: vi.fn().mockResolvedValue({ id: "email_123" })
    }
  }))
}));

describe("ResendService", () => {
  let service: ResendService;

  beforeEach(() => {
    service = new ResendService();
    vi.clearAllMocks();
    global.rateLimitStore = {};
  });

  it("should send email successfully", async () => {
    const result = await service.sendEmail({
      to: "staff@example.com",
      from: "ShiftPilot <notifications@shiftpilot.com>",
      subject: "Test",
      text: "Hello"
    });

    expect(result.success).toBe(true);
  });

  it("should validate email input", async () => {
    const result = await service.sendEmail({
      // @ts-expect-error - invalid email
      to: "invalid",
      from: "from@example.com",
      subject: "Test",
      text: "Hello"
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("Validation error");
  });

  it("should enforce rate limiting per recipient", async () => {
    // Send 10 emails
    for (let i = 0; i < 10; i++) {
      await service.sendEmail({
        to: "test@example.com",
        from: "from@example.com",
        subject: `Test ${i}`,
        text: "Hello"
      });
    }

    // 11th should fail
    const result = await service.sendEmail({
      to: "test@example.com",
      from: "from@example.com",
      subject: "Blocked",
      text: "Hello"
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe("Rate limit exceeded");
  });

  it("should send shift assigned email in Spanish", async () => {
    const spy = vi.spyOn(service, "sendEmail");
    
    await service.sendShiftAssignedEmail(
      "ana@example.com",
      "Ana",
      {
        date: "15/04/2025",
        start: "18:00",
        end: "22:00",
        role: "Server",
        location: "Downtown Cafe"
      },
      "es"
    );

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      to: "ana@example.com",
      subject: "Nuevo turno asignado",
      html: expect.stringContaining("Se te ha asignado un nuevo turno")
    }));
  });
});