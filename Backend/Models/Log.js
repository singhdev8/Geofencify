import mongoose from "mongoose";

const logSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    geofence: { type: mongoose.Schema.Types.ObjectId, ref: "Geofence" },
    event: { type: String, enum: ["enter", "exit"], required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);


const Log = mongoose.model("Log", logSchema);
export default Log;
