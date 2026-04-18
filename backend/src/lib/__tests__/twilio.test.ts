import { TwilioService } from "../twilio";

// Mock Twilio client
vi.mock("twilio", () => ({
  Twilio: vi.fn().mockImplementation(() => ({
    messages: {
      create: vi.fn().mockResolvedValue({ sid: "SM123" })
    }
  }))
}));

describe("TwilioService", () => {
  let service: TwilioService;

  beforeEach(() => {
    service = new TwilioService();
    vi.clearAllMocks();
    global.smsRateLimitStore = {};
  });

  it("should send SMS successfully", async () => {
    const result = await service.sendSMS({
      to: "+15555555555",
      body: "Test message"
    });

    expect(result.success).toBe(true);
  });

  it("should enforce rate limiting", async () => {
    // First request
    await service.sendSMS({ to: "+15555555555", body: "Msg 1" });

    // Second within window
    const result = await service.sendSMS({ to: "+15555555555", body: "Msg 2" });

    expect(result.success).toBe(false);
    expect(result.error).toContain("rate limit");
  });

  it("should retry on failure with exponential backoff", async () => {
    const mockCreate = vi.fn()
      .mockRejectedValueOnce(new Error("Network error"))
      .mockRejectedValueOnce(new Error("Timeout"))
      .mockResolvedValue({ sid: "SM123" });

    // Replace the mock implementation
    const twilio = require("twilio");
    twilio.Twilio.mockImplementation(() => ({
      messages: { create: mockCreate }
    }));

    const serviceWithRetry = new TwilioService();
    const result = await serviceWithRetry.sendSMS({
      to: "+15555555555",
      body: "Retry test"
    });

    expect(result.success).toBe(true);
    expect(mockCreate).toHaveBeenCalledTimes(3);
  });

  it("should send shift reminder with correct language", async () => {
    const spy = vi.spyOn(service, "sendSMS");
    await service.sendShiftReminder("+15555555555", "John", "es");
    
    expect(spy).toHaveBeenCalledWith({
      to: "+15555555555",
      body: "Hola John, tu turno comienza en 2 horas. ¡Nos vemos pronto!"
    });
  });
});