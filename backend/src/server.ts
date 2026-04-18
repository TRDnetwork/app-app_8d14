import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import communicationRoutes from "./api";

dotenv.config();

const app = express();

// Middleware
app.use(cors({ origin: process.env.APP_URL }));
app.use(express.json());

// API Routes
app.use("/api/communication", communicationRoutes);

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Communication service running on port ${PORT}`);
});

// Setup scheduled jobs
import { setupScheduledJobs } from "./jobs/scheduledJobs";
setupScheduledJobs().catch(console.error);

export default app;