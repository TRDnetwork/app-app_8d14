// Mock for Jest testing
const mockSendSMS = vi.fn().mockResolvedValue({ success: true });

export const TwilioService = vi.fn().mockImplementation(() => ({
  sendSMS: mockSendSMS,
  sendShiftReminder: mockSendSMS,
}));

export const twilioService = new (TwilioService as any)();