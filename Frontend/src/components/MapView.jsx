import { useCallback, useEffect, useState } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";
import api from "../api.js";
import useCamera from "../useCamera.js";
import { distance } from "../utils/distance.js";
import GeofenceForm from "./GeofenceForm.jsx";

// Leaflet cannot find its marker images once Vite has bundled them.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

const INDIA = [20, 78];

function MapClicks({ onClick }) {
  useMapEvents({ click: (e) => onClick(e.latlng) });
  return null;
}

/** Moves the map once, when there is something to show. */
function CenterOnce({ target }) {
  const map = useMap();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (target && !done) {
      map.setView(target, 13);
      setDone(true);
    }
  }, [map, target, done]);
  return null;
}

export default function MapView({ user, onLogout }) {
  const [geofences, setGeofences] = useState([]);
  const [logs, setLogs] = useState([]);
  const [position, setPosition] = useState(null);
  const [selected, setSelected] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const { active: cameraOn, videoRef, start: startCamera, stop: stopCamera } = useCamera();

  const handleError = useCallback(
    (err) => {
      if (err.response?.status === 401) onLogout();
      else console.error(err);
    },
    [onLogout]
  );

  const loadGeofences = useCallback(
    () => api.get("/geofences").then((res) => setGeofences(res.data)).catch(handleError),
    [handleError]
  );

  const loadLogs = useCallback(
    () => api.get("/logs").then((res) => setLogs(res.data)).catch(handleError),
    [handleError]
  );

  useEffect(() => {
    loadGeofences();
    loadLogs();
  }, [loadGeofences, loadLogs]);

  useEffect(() => {
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => setPosition({ lat: coords.latitude, lng: coords.longitude }),
      (err) => console.warn("Location unavailable:", err.message),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  // Runs when the user moves and when the geofences change. The last known
  // state is kept in localStorage, so a page reload does not log a second entry.
  useEffect(() => {
    if (!position) return;
    for (const fence of geofences) {
      const key = `inside_${fence._id}`;
      const inside = distance(position, fence.center) <= fence.radiusMeters;
      const wasInside = localStorage.getItem(key) === "true";
      if (inside === wasInside) continue;

      localStorage.setItem(key, String(inside));
      if (inside && fence.restricted) stopCamera();
      api
        .post("/logs", { geofence: fence._id, event: inside ? "enter" : "exit" })
        .then(loadLogs)
        .catch(handleError);
      alert(`${inside ? "Entered" : "Left"} ${fence.restricted ? "restricted area " : ""}${fence.name}`);
    }
  }, [position, geofences, stopCamera, loadLogs, handleError]);

  function closeForm() {
    setShowForm(false);
    setSelected(null);
  }

  async function deleteGeofence(id) {
    try {
      await api.delete(`/geofences/${id}`);
      localStorage.removeItem(`inside_${id}`);
      loadGeofences();
      loadLogs();
    } catch (err) {
      handleError(err);
    }
  }

  return (
    <div className="flex h-screen">
      <MapContainer center={INDIA} zoom={5} className="flex-1 h-full">
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <MapClicks
          onClick={(latlng) => {
            setSelected(latlng);
            setShowForm(true);
          }}
        />
        <CenterOnce target={position ?? geofences[0]?.center} />
        {position && (
          <Marker position={position}>
            <Popup>Your location</Popup>
          </Marker>
        )}
        {geofences.map((fence) => (
          <Circle
            key={fence._id}
            center={fence.center}
            radius={fence.radiusMeters}
            pathOptions={{ color: fence.restricted ? "crimson" : "dodgerblue" }}
          >
            <Popup>
              <div className="font-bold">{fence.name}</div>
              <div>Radius: {fence.radiusMeters} m</div>
              <div>Restricted: {fence.restricted ? "Yes" : "No"}</div>
              <button
                className="mt-2 px-2 py-1 bg-red-600 text-white rounded"
                onClick={() => deleteGeofence(fence._id)}
              >
                Delete
              </button>
            </Popup>
          </Circle>
        ))}
      </MapContainer>

      <aside className="w-80 lg:w-96 bg-gray-100 p-4 overflow-y-auto space-y-4">
        <header>
          <div className="flex justify-between items-center">
            <h1 className="text-lg font-bold">Geofencify</h1>
            <button onClick={onLogout} className="text-sm text-blue-600">
              Log out
            </button>
          </div>
          <p className="text-sm text-gray-600">{user.email}</p>
        </header>

        <section>
          <button
            onClick={cameraOn ? stopCamera : startCamera}
            className={`w-full py-2 rounded ${cameraOn ? "bg-gray-300" : "bg-green-600 text-white"}`}
          >
            {cameraOn ? "Stop camera and microphone" : "Start camera and microphone"}
          </button>
          {cameraOn && <video ref={videoRef} autoPlay muted playsInline className="mt-2 w-full rounded" />}
        </section>

        <section className="bg-white p-3 rounded shadow">
          <h2 className="font-bold mb-2">Your geofences</h2>
          <p className="text-sm text-gray-600 mb-2">Click the map to add one.</p>
          <ul className="space-y-2">
            {geofences.map((fence) => (
              <li key={fence._id} className="text-sm border-b pb-2">
                <div className="font-medium">{fence.name}</div>
                <div className="text-xs text-gray-600">
                  {fence.center.lat.toFixed(4)}, {fence.center.lng.toFixed(4)}, {fence.radiusMeters} m
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white p-3 rounded shadow">
          <h2 className="font-bold mb-2">Activity</h2>
          {logs.length === 0 && <p className="text-sm text-gray-600">Nothing logged yet</p>}
          <ul className="space-y-2 max-h-60 overflow-y-auto">
            {logs.map((log) => (
              <li key={log._id} className="text-sm border-b pb-1">
                <div className="font-medium">
                  {log.event === "enter" ? "Entered" : "Left"} {log.geofence?.name ?? "a deleted geofence"}
                </div>
                <div className="text-xs text-gray-600">{new Date(log.timestamp).toLocaleString()}</div>
              </li>
            ))}
          </ul>
        </section>
      </aside>

      {showForm && (
        <GeofenceForm
          position={selected}
          onCancel={closeForm}
          onCreated={() => {
            closeForm();
            loadGeofences();
          }}
        />
      )}
    </div>
  );
}
