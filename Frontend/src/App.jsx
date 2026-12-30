import { useState } from "react";
import Login from "./components/Login.jsx";
import MapView from "./components/MapView.jsx";

function savedUser() {
  try {
    return localStorage.getItem("token") && JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(savedUser);

  function login({ token, user }) {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    setUser(user);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  return user ? <MapView user={user} onLogout={logout} /> : <Login onLogin={login} />;
}
