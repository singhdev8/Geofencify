import "dotenv/config";
import cors from "cors";
import express from "express";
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
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());
app.use((req, res, next) => {
  req.body ??= {}; // Express 5 leaves it undefined when nothing is sent
  next();
});

app.get("/api/ping", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/geofences", geofenceRoutes);
app.use("/api/logs", logRoutes);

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
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
} catch (err) {
  console.error("Could not connect to MongoDB:", err.message);
  process.exit(1);
}
