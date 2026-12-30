import mongoose from "mongoose";

const geofenceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    center: {
      lat: { type: Number, required: true, min: -90, max: 90 },
      lng: { type: Number, required: true, min: -180, max: 180 },
    },
    radiusMeters: { type: Number, required: true, min: 1 },
    restricted: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export default mongoose.model("Geofence", geofenceSchema);
