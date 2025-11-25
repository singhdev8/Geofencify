import React, { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, Popup, useMapEvents } from "react-leaflet";
import L from "leaflet";
import axios from "axios";
import { haversineDistance } from "../utils/geoutils.js";
import GeofenceForm from "./GeofenceForm.jsx";

const API_BASE = "http://localhost:5000/api";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

function ClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick && onMapClick(e.latlng);
    }
  });
  return null;
}

export default function MapView({ user, token }) {
  const [geofences, setGeofences] = useState([]);
  const [position, setPosition] = useState(null);
  const [selectedPosition, setSelectedPosition] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [logs, setLogs] = useState([]);
  const watchRef = useRef(null);
  const mediaRef = useRef(null);
  const [mapCenter, setMapCenter] = useState([20, 78]);
  const [mapZoom, setMapZoom] = useState(5);

  useEffect(() => {
    fetchGeofences();
    startWatch();
    fetchLogs();

    return () => {
      if (watchRef.current) navigator.geolocation.clearWatch(watchRef.current);
      stopMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Center map on user or on first geofence
    if (position) {
      setMapCenter([position.lat, position.lng]);
      setMapZoom(13);
    } else if (geofences.length > 0 && geofences[0].center) {
      setMapCenter([geofences[0].center.lat, geofences[0].center.lng]);
      setMapZoom(13);
    }
  }, [position, geofences.length]);

  async function fetchGeofences() {
    try {
      const res = await axios.get(`${API_BASE}/geofences`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // normalize geofence shape to have center & radius
      const gfs = res.data.map(g => {
        const center = g.center ?? (g.coordinates && g.coordinates[0]) ?? { lat: 0, lng: 0 };
        return {
          ...g,
          center,
          radiusMeters: g.radiusMeters ?? g.radius ?? 100
        };
      });
      console.log("Loaded geofences", gfs); // debug
      setGeofences(gfs);
    } catch (err) {
      console.error("fetchGeofences", err);
    }
  }

  async function fetchLogs() {
    try {
      const res = await axios.get(`${API_BASE}/logs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLogs(res.data);
    } catch (err) {
      console.error("fetchLogs", err);
    }
  }

  function startWatch() {
    if (!("geolocation" in navigator)) {
      console.warn("Geolocation not available");
      return;
    }
    watchRef.current = navigator.geolocation.watchPosition(
      pos => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPosition(p);
        checkGeofences(p);
      },
      err => console.warn("watchPosition error", err),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 5000 }
    );
  }

  async function checkGeofences(p) {
    for (const gf of geofences) {
      const d = haversineDistance(p.lat, p.lng, gf.center.lat, gf.center.lng);
      const inside = d <= gf.radiusMeters;
      const key = `gf_${gf._id}_inside`;
      const wasInside = localStorage.getItem(key) === "true";
      if (inside && !wasInside) {
        localStorage.setItem(key, "true");
        await postLog(gf._id, "enter");
        if (gf.restricted) {
          stopMedia();
          alert(`Entered restricted area: ${gf.name}`);
        } else {
          alert(`Entered: ${gf.name}`);
        }
      } else if (!inside && wasInside) {
        localStorage.setItem(key, "false");
        await postLog(gf._id, "exit");
        alert(`Exited: ${gf.name}`);
      }
    }
  }

  async function postLog(geofenceId, event) {
    try {
      await axios.post(`${API_BASE}/logs`, { geofence: geofenceId, event }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchLogs();
    } catch (err) {
      console.error("postLog", err);
    }
  }

  function handleMapClick(latlng) {
    setSelectedPosition(latlng);
    setShowForm(true);
  }

  function onGeofenceCreated() {
    setShowForm(false);
    setSelectedPosition(null);
    fetchGeofences();
  }

  async function deleteGeofence(id) {
    try {
      await axios.delete(`${API_BASE}/geofences/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchGeofences();
    } catch (err) {
      console.error("deleteGeofence", err);
    }
  }

  async function startMediaPreview() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      mediaRef.current = stream;
      const video = document.createElement("video");
      video.autoplay = true;
      video.muted = true;
      video.style.position = "fixed";
      video.style.right = "20px";
      video.style.bottom = "20px";
      video.style.width = "200px";
      video.style.zIndex = "9999";
      video.srcObject = stream;
      document.body.appendChild(video);
      stream.getVideoTracks()[0].onended = () => {
        try { document.body.removeChild(video); } catch (e) {}
        mediaRef.current = null;
      };
    } catch (err) {
      console.error("startMediaPreview", err);
      alert("Cannot access camera/mic. Check permissions.");
    }
  }

  function stopMedia() {
    if (mediaRef.current) {
      mediaRef.current.getTracks().forEach(t => t.stop());
      mediaRef.current = null;
    }
  }

  return (
    <div className="flex-1 flex h-screen">
      <div className="flex-1 relative">
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          className="w-full h-screen"
          style={{ minHeight: "500px", minWidth: "500px" }}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <ClickHandler onMapClick={handleMapClick} />
          {position && (
            <Marker position={[position.lat, position.lng]}>
              <Popup>Your location</Popup>
            </Marker>
          )}
          {geofences.length > 0 && geofences.map((gf) =>
            gf.center && typeof gf.center.lat === "number" && typeof gf.center.lng === "number" ? (
              <Circle
                key={gf._id}
                center={[gf.center.lat, gf.center.lng]}
                radius={gf.radiusMeters}
                pathOptions={{ color: gf.restricted ? "crimson" : "dodgerblue" }}
              >
                <Popup>
                  <div className="space-y-2">
                    <div className="font-bold">{gf.name}</div>
                    <div>Radius: {gf.radiusMeters} m</div>
                    <div>Restricted: {gf.restricted ? "Yes" : "No"}</div>
                    <div className="flex gap-2 mt-2">
                      <button className="px-2 py-1 bg-red-600 text-white rounded" onClick={() => deleteGeofence(gf._id)}>Delete</button>
                    </div>
                  </div>
                </Popup>
              </Circle>
            ) : null
          )}
        </MapContainer>
      </div>

      <aside className="w-96 bg-gray-100 p-4 overflow-y-auto">
        <div className="mb-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">Geofencify</h2>
            <button onClick={() => { localStorage.removeItem("token"); window.location.reload(); }} className="text-sm text-blue-600">Logout</button>
          </div>
          <p className="text-sm text-gray-600">User: {user?.email || user?.username}</p>
        </div>

        <div className="mb-4">
          <button onClick={startMediaPreview} className="w-full bg-green-600 text-white py-2 rounded">Start Camera/Microphone</button>
          <button onClick={stopMedia} className="w-full mt-2 bg-gray-300 py-2 rounded">Stop Media</button>
        </div>

        <div className="mb-4 bg-white p-3 rounded shadow">
          <h3 className="font-bold mb-2">Create Geofence</h3>
          <p className="text-sm text-gray-600 mb-2">Click on the map to pick center, then press Create.</p>
          {selectedPosition ? (
            <div className="text-sm text-gray-700 mb-2">
              Selected: {selectedPosition.lat.toFixed(5)}, {selectedPosition.lng.toFixed(5)}
            </div>
          ) : <div className="text-sm text-gray-500 mb-2">No location selected</div>}
          <button disabled={!selectedPosition} onClick={() => setShowForm(true)} className="w-full bg-blue-600 text-white py-2 rounded disabled:opacity-60">Create Geofence</button>
        </div>

        <div className="mb-4 bg-white p-3 rounded shadow">
          <h3 className="font-bold mb-2">Your Geofences</h3>
          {geofences.length === 0 ? <p className="text-sm text-gray-600">No geofences yet</p> : (
            <ul className="space-y-2">
              {geofences.map(g => (
                <li key={g._id} className="text-sm border-b pb-2">
                  <div className="font-medium">{g.name}</div>
                  <div className="text-xs text-gray-600">{g.center.lat.toFixed(4)}, {g.center.lng.toFixed(4)} — {g.radiusMeters} m</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-3 rounded shadow">
          <h3 className="font-bold mb-2">Activity Logs</h3>
          {logs.length === 0 ? <p className="text-sm text-gray-600">No logs yet</p> : (
            <ul className="space-y-2 max-h-60 overflow-y-auto">
              {logs.map(l => (
                <li key={l._id} className="text-sm border-b pb-1">
                  <div className="font-medium">{l.event}</div>
                  <div className="text-xs text-gray-600">{new Date(l.timestamp).toLocaleString()}</div>
                  <div className="text-xs">{l.geofence?.name ?? "—"}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {showForm && selectedPosition && (
        <GeofenceForm
          position={selectedPosition}
          token={token}
          onCancel={() => { setShowForm(false); setSelectedPosition(null); }}
          onCreated={onGeofenceCreated}
        />
      )}
    </div>
  );
}
