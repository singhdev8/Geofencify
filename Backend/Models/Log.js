import mongoose from "mongoose";

const logSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    geofence: { type: mongoose.Schema.Types.ObjectId, ref: "Geofence", required: true },
    event: { type: String, enum: ["enter", "exit"], required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model("Log", logSchema);
