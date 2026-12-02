import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import groupRoutes from './routes/groups.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

if (!process.env.JWT_SECRET || !process.env.MONGODB_URI) {
  console.error('Set JWT_SECRET and MONGODB_URI in server/.env');
  process.exit(1);
}

const app = express();
const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// if (process.env.NODE_ENV === 'production') {
//   const dist = path.resolve(__dirname, '../../client/dist');
//   app.use(express.static(dist));
//   app.get(/^(?!\/api).*/, (req, res) => {
//     res.sendFile(path.join(dist, 'index.html'));
//   });
// }

app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  if (res.headersSent) {
    next(error);
    return;
  }
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong. Try again.' : error.message,
  });
});

const port = Number(process.env.PORT || 4000);
/*const host = process.env.HOST || '127.0.0.1';*/
const host = '0.0.0.0';

try {
  await mongoose.connect(process.env.MONGODB_URI);
} catch (error) {
  console.error('Could not connect to MongoDB. Is it running?');
  console.error(error.message);
  process.exit(1);
}

app.listen(port, host, () => {
  console.log(`Tiffin Log API at http://${host}:${port}`);
});
