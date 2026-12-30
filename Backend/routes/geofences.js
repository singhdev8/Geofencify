import express from "express";
import auth from "../middleware/auth.js";
import Geofence from "../Models/Geofence.js";

const router = express.Router();
router.use(auth);

router.post("/", async (req, res) => {
  const { name, center, radiusMeters, restricted } = req.body;
  const geofence = await Geofence.create({
    name,
    center,
    radiusMeters,
    restricted,
    createdBy: req.user._id,
  });
  res.status(201).json(geofence);
});

router.get("/", async (req, res) => {
  res.json(await Geofence.find({ createdBy: req.user._id }));
});

router.delete("/:id", async (req, res) => {
  const geofence = await Geofence.findOneAndDelete({
    _id: req.params.id,
    createdBy: req.user._id,
  });
  if (!geofence) return res.status(404).json({ message: "Geofence not found" });
  res.json({ message: "Geofence deleted" });
});

export default router;
