import React, { useState } from "react";
import MapView from "./components/MapView.jsx";
import Login from "./Login.jsx";
import GeofenceForm from "./GeofenceForm.jsx";
import "leaflet/dist/leaflet.css";

function App() {
  const [user, setUser] = useState(null);

  return (
    <div className="min-h-screen bg-gray-100">
      {!user ? (
        <Login onLogin={setUser} />
      ) : (
        <div className="flex flex-col md:flex-row">
          <div className="w-full md:w-1/4 bg-white shadow-lg p-4">
            <h1 className="text-xl font-bold mb-4">Geofencify</h1>
            <GeofenceForm user={user} />
          </div>
          <div className="flex-1">
            <MapView user={user} />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
