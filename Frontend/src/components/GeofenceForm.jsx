import React, { useState } from "react";
import axios from "axios";

const API_BASE = "http://localhost:5000/api";

export default function GeofenceForm({ position, token, onCancel, onCreated }) {
  const [name, setName] = useState("");
  const [radius, setRadius] = useState(100);
  const [restricted, setRestricted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setErr("");
    if (!position) return setErr("No position selected");

    setLoading(true);
    try {
      const payload = {
        name: name || `Geofence ${new Date().toISOString()}`,
        center: { lat: position.lat, lng: position.lng },
        radiusMeters: Number(radius),
        restricted: !!restricted,
      };
      const headers = { Authorization: `Bearer ${token}` };
      await axios.post(`${API_BASE}/geofences`, payload, { headers });
      if (onCreated) onCreated();
    } catch (error) {
      setErr(error.response?.data?.message || "Error creating geofence");
    } finally {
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
              placeholder="e.g., Office – 1st floor"
              className="w-full border px-3 py-2 rounded"
              disabled={loading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Radius (meters)</label>
            <input
              value={radius}
              onChange={(e) => setRadius(Math.max(10, Number(e.target.value) || 10))}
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
              Restricted (stop media on entry)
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
