import "dotenv/config";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import geofenceRoutes from "./routes/geofences.js";
import logRoutes from "./routes/logs.js";

const { MONGODB_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGODB_URI || !JWT_SECRET) {
  console.error("Set MONGODB_URI and JWT_SECRET in Backend/.env (see .env.example).");
  process.exit(1);
}

const app = express();
app.set("trust proxy", 1); // hosts such as Render put one proxy in front of the app
// Only needed when the web page is served from another address, as it is during development.
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json());
app.use((req, res, next) => {
  req.body ??= {}; // Express 5 leaves it undefined when nothing is sent
  next();
});

app.get("/api/ping", (req, res) => res.json({ status: "ok" }));
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    message: { message: "Too many attempts. Try again in 15 minutes." },
  }),
  authRoutes
);
app.use("/api/geofences", geofenceRoutes);
app.use("/api/logs", logRoutes);
app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));

// After "npm run build" in Frontend, this server also delivers the web page.
const webPage = fileURLToPath(new URL("../Frontend/dist", import.meta.url));
if (existsSync(webPage)) app.use(express.static(webPage));

// Bad input is the caller's error. Anything else is ours, so keep the details in the log.
app.use((err, req, res, next) => {
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === 11000) {
    return res.status(400).json({ message: "Username or email is already taken" });
  }
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ message: err.message });
  }
  console.error(err);
  res.status(500).json({ message: "Server error" });
});

try {
  await mongoose.connect(MONGODB_URI);
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
} catch (err) {
  console.error("Could not connect to MongoDB:", err.message);
  process.exit(1);
}
