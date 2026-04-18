import posthog from "posthog-js";
import { z } from "zod";

// Environment validation
if (!process.env.POSTHOG_API_KEY) {
  throw new Error("POSTHOG_API_KEY is missing");
}

const POSTHOG_HOST = process.env.POSTHOG_HOST || "https://app.posthog.com";

// Initialize PostHog
posthog.init(process.env.POSTHOG_API_KEY, {
  api_host: POSTHOG_HOST,
  capture_pageview: false,
  autocapture: false,
  loaded: (ph) => {
    // In production, set user context after auth
    // ph.identify(user.id, { email: user.email });
  }
});

// Type-safe event tracking
const TrackEventSchema = z.object({
  event: z.string().min(1),
  properties: z.record(z.any()).optional(),
});

type TrackEventInput = z.infer<typeof TrackEventSchema>;

export class PostHogService {
  track(input: TrackEventInput): void {
    try {
      const parsed = TrackEventSchema.parse(input);
      posthog.capture(parsed.event, parsed.properties);
    } catch (error) {
      console.error("PostHog tracking error:", error);
    }
  }

  identify(userId: string, properties?: Record<string, any>): void {
    posthog.identify(userId, properties);
  }

  reset(): void {
    posthog.reset();
  }
}

export const posthogService = new PostHogService();
--- FILE: backend/src/api/an