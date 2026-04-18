// Mock for Jest testing
const mockSendEmail = vi.fn().mockResolvedValue({ success: true });

export const ResendService = vi.fn().mockImplementation(() => ({
  sendEmail: mockSendEmail,
  sendShiftAssignedEmail: mockSendEmail,
}));

export const resendService = new (ResendService as any)();