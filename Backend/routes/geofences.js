import express from "express";
import Geofence from "../models/Geofence.js";
import auth from "../middleware/auth.js";

const router = express.Router();

// @route   POST /api/geofences
router.post("/", auth, async (req, res) => {
  const { name, center, radiusMeters } = req.body;
  try {
    const geofence = new Geofence({
      name,
      center,          // expects { lat, lng }
      radiusMeters,    // expects Number
      createdBy: req.user._id,
    });
    await geofence.save();
    res.status(201).json(geofence);
  } catch (err) {
    res.status(500).json({ message: "Error creating geofence", error: err.message });
  }
});

// @route   GET /api/geofences
router.get("/", auth, async (req, res) => {
  try {
    const geofences = await Geofence.find({ createdBy: req.user._id });
    res.json(geofences);
  } catch (err) {
    res.status(500).json({ message: "Error fetching geofences", error: err.message });
  }
});

// @route   DELETE /api/geofences/:id
router.delete("/:id", auth, async (req, res) => {
  try {
    const geofence = await Geofence.findById(req.params.id);
    if (!geofence) return res.status(404).json({ message: "Geofence not found" });

    if (geofence.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    await geofence.deleteOne();
    res.json({ message: "Geofence deleted" });
  } catch (err) {
    res.status(500).json({ message: "Error deleting geofence", error: err.message });
  }
});

export default router;
