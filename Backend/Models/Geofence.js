import mongoose from "mongoose";

const geofenceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  center: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  radiusMeters: { type: Number, required: true }, // if you want radius
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });


const Geofence = mongoose.model("Geofence", geofenceSchema);
export default Geofence;
