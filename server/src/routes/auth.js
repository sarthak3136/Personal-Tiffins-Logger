import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { asyncHandler, requireAuth, signToken } from '../middleware.js';
import { publicUser, User } from '../models.js';

const router = Router();

function googleClient() {
  if (!process.env.GOOGLE_CLIENT_ID) return null;
  return new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
}

router.get('/config', (req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    devLogin: process.env.DEV_LOGIN === 'true',
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post('/google', asyncHandler(async (req, res) => {
  const client = googleClient();
  if (!client) {
    res.status(400).json({ error: 'Google sign-in is not configured yet.' });
    return;
  }

  const credential = req.body?.credential;
  if (!credential || typeof credential !== 'string') {
    res.status(400).json({ error: 'Missing Google credential.' });
    return;
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    res.status(401).json({ error: 'Google sign-in could not be verified.' });
    return;
  }

  if (!payload?.email || payload.email_verified !== true) {
    res.status(400).json({ error: 'Google did not share a verified email.' });
    return;
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ googleId: payload.sub });
  if (!user) user = await User.findOne({ email });

  if (user?.googleId && user.googleId !== payload.sub) {
    res.status(409).json({ error: 'This email is already linked to another Google account.' });
    return;
  }

  if (!user) {
    user = await User.create({
      googleId: payload.sub,
      email,
      name: payload.name || email.split('@')[0],
      picture: payload.picture || '',
    });
  } else {
    user.googleId = payload.sub;
    user.email = email;
    user.name = payload.name || user.name;
    if (payload.picture) user.picture = payload.picture;
    try {
      await user.save();
    } catch (error) {
      if (error.code === 11000) {
        res.status(409).json({ error: 'That email is already in use.' });
        return;
      }
      throw error;
    }
  }

  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/dev', asyncHandler(async (req, res) => {
  if (process.env.DEV_LOGIN !== 'true') {
    res.status(404).json({ error: 'Not found.' });
    return;
  }

  const name = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!name || name.length > 80) {
    res.status(400).json({ error: 'Enter your name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid email.' });
    return;
  }

  let user = await User.findOne({ email });
  if (user?.googleId) {
    res.status(403).json({ error: 'This email signs in with Google.' });
    return;
  }

  if (!user) {
    user = await User.create({ email, name });
  } else if (user.name !== name) {
    user.name = name;
    await user.save();
  }

  res.json({ token: signToken(user), user: publicUser(user) });
}));

export default router;
