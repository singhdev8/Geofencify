import express from "express";
import auth from "../middleware/auth.js";
import Geofence from "../Models/Geofence.js";
import Log from "../Models/Log.js";

const router = express.Router();
router.use(auth);

router.post("/", async (req, res) => {
  const { geofence, event } = req.body;
  const owned = await Geofence.exists({ _id: String(geofence), createdBy: req.user._id });
  if (!owned) return res.status(404).json({ message: "Geofence not found" });

  const log = await Log.create({ user: req.user._id, geofence, event });
  res.status(201).json(log);
});

router.get("/", async (req, res) => {
  const logs = await Log.find({ user: req.user._id })
    .populate("geofence", "name")
    .sort({ createdAt: -1 });
  res.json(logs);
});

export default router;
