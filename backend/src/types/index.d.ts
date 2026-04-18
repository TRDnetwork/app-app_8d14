declare namespace NodeJS {
  interface ProcessEnv {
    RESEND_API_KEY: string;
    TWILIO_ACCOUNT_SID: string;
    TWILIO_AUTH_TOKEN: string;
    TWILIO_PHONE_NUMBER: string;
    SUPABASE_URL: string;
    SUPABASE_ANON_KEY: string;
    SUPABASE_SERVICE_ROLE_KEY: string;
    POSTHOG_API_KEY: string;
    POSTHOG_HOST: string;
    STRIPE_SECRET_KEY: string;
    STRIPE_WEBHOOK_SECRET: string;
    APP_URL: string;
    NODE_ENV: "development" | "production" | "test";
    PORT: string;
  }
}