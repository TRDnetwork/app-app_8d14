import rateLimit from "express-rate-limit";

/**
 * Rate limiting middleware
 * Prevents abuse of communication endpoints
 */

export const emailRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 50, // Limit each IP to 50 requests per windowMs
  message: {
    error: "Too many email requests from this IP, please try again later."
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const smsRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 100, // Limit to 100 SMS per hour per IP
  message: {
    error: "Too many SMS requests from this IP, please try again later."
  },
  standardHeaders: true,
  legacyHeaders: false,
});