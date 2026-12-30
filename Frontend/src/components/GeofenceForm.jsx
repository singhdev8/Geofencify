import { useState } from "react";
import api from "../api.js";

export default function GeofenceForm({ position, onCancel, onCreated }) {
  const [name, setName] = useState("");
  const [radius, setRadius] = useState(100);
  const [restricted, setRestricted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await api.post("/geofences", {
        name: name.trim() || "Untitled geofence",
        center: { lat: position.lat, lng: position.lng },
        radiusMeters: Math.min(20000, Math.max(10, Number(radius))),
        restricted,
      });
      onCreated();
    } catch (error) {
      setErr(error.response?.data?.message || "Could not create the geofence");
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded p-6 shadow">
        <h3 className="text-xl font-bold mb-3">Create Geofence</h3>
        {err && <div className="bg-red-100 text-red-700 p-2 rounded mb-3">{err}</div>}
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Office"
              className="w-full border px-3 py-2 rounded"
              disabled={loading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Radius (meters)</label>
            <input
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              required
              type="number"
              min={10}
              max={20000}
              className="w-full border px-3 py-2 rounded"
              disabled={loading}
            />
          </div>
          <div className="flex items-center space-x-2">
            <input
              id="restricted"
              type="checkbox"
              checked={restricted}
              onChange={(e) => setRestricted(e.target.checked)}
              className="h-4 w-4"
              disabled={loading}
            />
            <label htmlFor="restricted" className="text-sm">
              Restricted (turn off camera and microphone on entry)
            </label>
          </div>
          <div className="text-sm text-gray-600">
            Location: {position.lat.toFixed(6)}, {position.lng.toFixed(6)}
          </div>
          <div className="flex justify-end space-x-2 mt-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-2 rounded border"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-2 rounded bg-blue-600 text-white disabled:opacity-60"
              disabled={loading}
            >
              {loading ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
