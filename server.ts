import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  checkAuthRateLimit,
  hashPassword,
  requireAuth,
  requireWarden,
  revokeToken,
  signAccessToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  createNotice,
  createUser,
  deleteNotice,
  findRoomById,
  findUserByEmail,
  getRoomSummary,
  listNotices,
  listRooms,
  sanitizeUser,
  updateRoom,
  type NoticeCategory,
  type RoomStatus,
  type UserRole,
} from './server/store.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROOM_STATUSES: RoomStatus[] = ['Available', 'Occupied', 'Maintenance'];
const NOTICE_CATEGORIES: NoticeCategory[] = ['Urgent', 'Maintenance', 'Event', 'General'];
const USER_ROLES: UserRole[] = ['resident', 'warden'];

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Meridian Hostel API', timestamp: new Date().toISOString() });
  });

  // --- Authentication Routes ---
  app.post('/api/auth/register', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(`reg:${clientIp}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again in a few minutes.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const roleRaw = typeof body?.role === 'string' ? body.role.trim().toLowerCase() : 'resident';
    const roomNumberRaw = typeof body?.roomNumber === 'string' ? body.roomNumber.trim().toUpperCase() : '';

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    if (!EMAIL_REGEX.test(email) || email.length > 120) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (!USER_ROLES.includes(roleRaw as UserRole)) {
      res.status(400).json({ error: 'Role must be either resident or warden.' });
      return;
    }

    const role = roleRaw as UserRole;
    if (role === 'resident' && roomNumberRaw.length > 16) {
      res.status(400).json({ error: 'Room number cannot exceed 16 characters.' });
      return;
    }

    if (findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const user = createUser({
      fullName,
      email,
      passwordHash,
      role,
      roomNumber: role === 'resident' && roomNumberRaw ? roomNumberRaw : null,
    });

    const token = signAccessToken(user);
    res.status(201).json({ token, user });
  });

  app.post('/api/auth/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    const body = req.body as Record<string, unknown> | undefined;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!checkAuthRateLimit(`login:${clientIp}:${email}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait 5 minutes and try again.' });
      return;
    }

    if (!EMAIL_REGEX.test(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const storedUser = findUserByEmail(email);
    if (!storedUser || !verifyPassword(password, storedUser.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = sanitizeUser(storedUser);
    const token = signAccessToken(user);
    res.json({ token, user });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authJti && req.authExp) {
      revokeToken(req.authJti, req.authExp);
    }
    res.json({ ok: true });
  });

  // --- Room Monitoring Routes ---
  app.get('/api/rooms', requireAuth, (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'All';
    const block = typeof req.query.block === 'string' ? req.query.block : 'All';
    const rooms = listRooms({ status, block });
    const summary = getRoomSummary();
    res.json({ rooms, summary });
  });

  app.patch('/api/rooms/:id', requireAuth, requireWarden, (req, res) => {
    const roomId = String(req.params.id || '').trim();
    const existing = findRoomById(roomId);
    if (!existing) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const updates: {
      status?: RoomStatus;
      occupied?: number;
      notes?: string;
      lastInspected?: string;
    } = {};

    if (body?.status !== undefined) {
      if (typeof body.status !== 'string' || !ROOM_STATUSES.includes(body.status as RoomStatus)) {
        res.status(400).json({ error: 'Invalid room status.' });
        return;
      }
      updates.status = body.status as RoomStatus;
    }

    if (body?.occupied !== undefined) {
      if (
        typeof body.occupied !== 'number' ||
        !Number.isInteger(body.occupied) ||
        body.occupied < 0 ||
        body.occupied > existing.capacity
      ) {
        res.status(400).json({ error: `Occupied beds must be an integer between 0 and ${existing.capacity}.` });
        return;
      }
      updates.occupied = body.occupied;
    }

    if (body?.notes !== undefined) {
      if (typeof body.notes !== 'string' || body.notes.trim().length > 280) {
        res.status(400).json({ error: 'Notes must be under 280 characters.' });
        return;
      }
      updates.notes = body.notes.trim();
    }

    updates.lastInspected = new Date().toISOString().slice(0, 10);

    const updated = updateRoom(roomId, updates);
    res.json({ room: updated, summary: getRoomSummary() });
  });

  app.post('/api/rooms/:id/report', requireAuth, (req: AuthenticatedRequest, res) => {
    const roomId = String(req.params.id || '').trim();
    const existing = findRoomById(roomId);
    if (!existing) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const issue = typeof body?.issue === 'string' ? body.issue.trim() : '';
    if (issue.length < 5 || issue.length > 240) {
      res.status(400).json({ error: 'Maintenance issue description must be between 5 and 240 characters.' });
      return;
    }

    const reporter = req.authUser?.fullName || 'Resident';
    const updated = updateRoom(roomId, {
      status: 'Maintenance',
      notes: `Reported by ${reporter}: ${issue}`,
    });

    res.json({ room: updated, summary: getRoomSummary() });
  });

  // --- Official Hostel Notices Routes ---
  app.get('/api/notices', requireAuth, (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    const notices = listNotices(category);
    res.json({ notices });
  });

  app.post('/api/notices', requireAuth, requireWarden, (req: AuthenticatedRequest, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const categoryRaw = typeof body?.category === 'string' ? body.category.trim() : 'General';
    const content = typeof body?.body === 'string' ? body.body.trim() : '';
    const pinned = Boolean(body?.pinned);

    if (title.length < 4 || title.length > 120) {
      res.status(400).json({ error: 'Notice title must be between 4 and 120 characters.' });
      return;
    }
    if (!NOTICE_CATEGORIES.includes(categoryRaw as NoticeCategory)) {
      res.status(400).json({ error: 'Invalid notice category.' });
      return;
    }
    if (content.length < 10 || content.length > 800) {
      res.status(400).json({ error: 'Notice details must be between 10 and 800 characters.' });
      return;
    }

    const notice = createNotice({
      title,
      category: categoryRaw as NoticeCategory,
      body: content,
      authorName: req.authUser?.fullName || 'Hostel Warden',
      authorRole: req.authUser?.role || 'warden',
      pinned,
    });

    res.status(201).json({ notice });
  });

  app.delete('/api/notices/:id', requireAuth, requireWarden, (req, res) => {
    const noticeId = String(req.params.id || '').trim();
    const removed = deleteNotice(noticeId);
    if (!removed) {
      res.status(404).json({ error: 'Notice not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Frontend Serving (Vite Dev Middleware or Static Dist) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Meridian Hostel Monitor listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
