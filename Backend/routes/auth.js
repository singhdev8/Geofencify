import express from "express";
import jwt from "jsonwebtoken";
import User from "../Models/User.js";

const router = express.Router();

function session(user) {
  return {
    token: jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" }),
    user: { id: user._id, username: user.username, email: user.email },
  };
}

router.post("/signup", async (req, res) => {
  const { username, email, password } = req.body;
  const user = await User.create({ username, email, password });
  res.status(201).json(session(user));
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  // Only accept strings, so a query object cannot be passed in as the email.
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await user.matchPassword(password))) {
    return res.status(400).json({ message: "Invalid credentials" });
  }
  res.json(session(user));
});

export default router;
