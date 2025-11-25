// frontend/src/App.jsx
import React, { useEffect, useState } from "react";
import Login from "./components/Login";
import MapView from "./components/MapView";

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  });
  const [token, setToken] = useState(() => localStorage.getItem("token"));

  useEffect(() => {
    // Basic sanity: if token removed, log out
    if (!token) {
      setUser(null);
      localStorage.removeItem("user");
    }
  }, [token]);

  function handleLogin(userData, authToken) {
    setUser(userData);
    setToken(authToken);
  }

  if (!user || !token) {
    return <Login onLogin={handleLogin} />;
  }

  return <MapView user={user} token={token} />;
}
