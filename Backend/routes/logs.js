import express from "express";
import Log from "../Models/Log.js";
import auth from "../middleware/auth.js";

const router = express.Router();

// @route   POST /api/logs
router.post("/", auth, async (req, res) => {
  const { geofence, event } = req.body;
  try {
    const log = new Log({
      user: req.user._id,
      geofence,
      event,
    });
    await log.save();
    res.status(201).json(log);
  } catch (err) {
    res.status(500).json({ message: "Error creating log", error: err.message });
  }
});

// @route   GET /api/logs
router.get("/", auth, async (req, res) => {
  try {
    const logs = await Log.find({ user: req.user._id })
      .populate("geofence", "name")
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ message: "Error fetching logs", error: err.message });
  }
});

export default router;
