import jwt from "jsonwebtoken";
import User from "../Models/User.js";

export default async function auth(req, res, next) {
  const token = req.header("Authorization")?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ message: "Not logged in" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  req.user = await User.findById(payload.id).select("-password");
  if (!req.user) return res.status(401).json({ message: "User not found" });
  next();
}
