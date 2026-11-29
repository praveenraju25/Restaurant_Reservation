import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { registerSchema, loginSchema } from '../utils/validators.js';

function createToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, { expiresIn: '7d' });
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

export async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Please provide a valid name, email and password (at least 8 characters).', errors: parsed.error.issues });

  const email = parsed.data.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ message: 'An account with this email already exists.' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const user = await User.create({ name: parsed.data.name, email, passwordHash, role: 'customer' });
  res.status(201).json({ token: createToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email and password.' });

  const user = await User.findOne({ email: parsed.data.email.toLowerCase().trim() }).select('+passwordHash');
  const passwordMatches = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;
  if (!user || !passwordMatches) return res.status(401).json({ message: 'Email or password is incorrect.' });

  res.json({ token: createToken(user), user: publicUser(user) });
}

export async function getMe(req, res) {
  res.json({ user: publicUser(req.user) });
}
