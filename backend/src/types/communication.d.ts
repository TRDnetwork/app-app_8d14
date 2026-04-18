declare namespace global {
  var rateLimitStore: Record<string, number[]> | undefined;
  var smsRateLimitStore: Record<string, number> | undefined;
}

interface SendEmailInput {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

interface SendSmsInput {
  to: string;
  body: string;
}