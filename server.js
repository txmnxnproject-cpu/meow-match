import express from 'express';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createSessionToken,
  getStore,
  hashPassword,
  hashSessionToken,
  initializeStore,
  persistStore,
  verifyPassword,
} from './server/store.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;
const sessionCookie = 'meow_match_session';
const loginAttempts = new Map();
const allowedCatStatuses = ['รอหาบ้าน', 'กำลังพิจารณา', 'รับเลี้ยงแล้ว'];
const allowedAdoptionStatuses = ['รอตรวจสอบ', 'อนุมัติ', 'ปฏิเสธ'];
const contactTopics = ['สอบถามเกี่ยวกับการรับเลี้ยง', 'สอบถามเกี่ยวกับการประกาศหาบ้าน', 'แจ้งปัญหาการใช้งานเว็บไซต์', 'แจ้งข้อมูลไม่ถูกต้อง', 'อื่น ๆ'];
const contactStatuses = ['ใหม่', 'กำลังดำเนินการ', 'เสร็จแล้ว'];
const editableCatFields = [
  'name', 'age', 'ageGroup', 'sex', 'type', 'status', 'area', 'image',
  'health', 'neutered', 'about', 'timeNeed', 'safeNeed', 'budgetNeed',
];

function rateLimit({ limit, windowMs }) {
  return (req, res, next) => {
    const now = Date.now();
    if (loginAttempts.size > 1000) {
      for (const [ip, attempt] of loginAttempts) {
        if (now >= attempt.resetAt) loginAttempts.delete(ip);
      }
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const entry = loginAttempts.get(key);
    if (!entry || now >= entry.resetAt) {
      loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > limit) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'มีคำขอมากเกินไป กรุณารอสักครู่แล้วลองใหม่' });
    }
    return next();
  };
}

function requireSameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== req.get('host')) return res.status(403).json({ error: 'คำขอจากเว็บไซต์อื่นถูกปฏิเสธ' });
    } catch {
      return res.status(403).json({ error: 'Origin ของคำขอไม่ถูกต้อง' });
    }
  }
  return next();
}

function getSessionToken(req) {
  const cookie = req.get('cookie') || '';
  for (const part of cookie.split(';')) {
    const separator = part.indexOf('=');
    if (separator > 0 && part.slice(0, separator).trim() === sessionCookie) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone || '', role: user.role };
}

function loadUser(req, res, next) {
  const token = getSessionToken(req);
  const session = token && getStore().sessions.find((item) => item.tokenHash === hashSessionToken(token));
  const user = session && session.expiresAt > Date.now()
    ? getStore().users.find((item) => item.id === session.userId)
    : null;
  req.user = user || null;
  next();
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'คุณไม่มีสิทธิ์เข้าถึงส่วนนี้' });
  return next();
}

function text(value, maximum = 500) {
  return typeof value === 'string' ? value.trim().slice(0, maximum) : '';
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

function isImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateCat(input) {
  const cat = {
    name: text(input.name, 80),
    age: text(input.age, 40),
    ageGroup: text(input.ageGroup, 40),
    sex: text(input.sex, 20),
    type: text(input.type, 50),
    status: text(input.status, 40) || 'รอหาบ้าน',
    area: text(input.area, 100),
    image: text(input.image, 2048),
    health: text(input.health, 300),
    neutered: text(input.neutered, 80),
    about: text(input.about, 1000),
    timeNeed: Number(input.timeNeed),
    safeNeed: Number(input.safeNeed),
    budgetNeed: Number(input.budgetNeed),
  };
  if (!cat.name || !cat.age || !['ลูกแมว', 'วัยรุ่น', 'แมวโต'].includes(cat.ageGroup) || !['ผู้', 'เมีย'].includes(cat.sex)
    || !cat.type || !cat.area || !cat.image || !cat.health || !cat.neutered || !cat.about) {
    return { error: 'กรุณากรอกข้อมูลแมวที่จำเป็นให้ครบถ้วน' };
  }
  if (!isImageUrl(cat.image)) return { error: 'ลิงก์รูปภาพต้องเป็น URL แบบ HTTP หรือ HTTPS' };
  if (!allowedCatStatuses.includes(cat.status)) return { error: 'สถานะแมวไม่ถูกต้อง' };
  for (const field of ['timeNeed', 'safeNeed', 'budgetNeed']) {
    if (!Number.isInteger(cat[field]) || cat[field] < 1 || cat[field] > 3) {
      return { error: 'คะแนนความต้องการดูแลต้องเป็นตัวเลข 1 ถึง 3' };
    }
  }
  return { cat };
}

app.disable('x-powered-by');
app.set('trust proxy', false);
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  });
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', requireSameOrigin, loadUser);

app.get('/api/healthz', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/public-config', (_req, res) => res.json({
  brand: 'Meow Match',
  contactEmail: getStore().siteSettings.contactEmail || process.env.CONTACT_EMAIL || '',
  contactPhone: getStore().siteSettings.contactPhone || process.env.CONTACT_PHONE || '',
  facebookUrl: getStore().siteSettings.facebookUrl || process.env.FACEBOOK_URL || '',
  instagramUrl: getStore().siteSettings.instagramUrl || process.env.INSTAGRAM_URL || '',
  lineUrl: getStore().siteSettings.lineUrl || process.env.LINE_URL || '',
}));

app.post('/api/contact-messages', rateLimit({ limit: 5, windowMs: 15 * 60 * 1000 }), async (req, res, next) => {
  try {
    const name = text(req.body?.name, 80);
    const email = text(req.body?.email, 254).toLocaleLowerCase('en');
    const subject = text(req.body?.subject, 120);
    const topic = text(req.body?.topic, 80);
    const message = text(req.body?.message, 3000);
    if (name.length < 2 || !isEmail(email) || subject.length < 3 || !contactTopics.includes(topic) || message.length < 10) {
      return res.status(400).json({ error: 'กรุณากรอกชื่อ อีเมล หัวข้อ และข้อความให้ครบถ้วน' });
    }
    const contactMessage = {
      id: randomUUID(),
      name,
      email,
      subject,
      topic,
      message,
      status: 'ใหม่',
      createdAt: new Date().toISOString(),
    };
    getStore().contactMessages.unshift(contactMessage);
    await persistStore();
    return res.status(201).json({ id: contactMessage.id, status: contactMessage.status });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/cats', (req, res) => {
  const { q = '', sex = '', type = '', age = '', area = '', status = '' } = req.query;
  const query = text(String(q), 100).toLocaleLowerCase('th');
  const filteredCats = getStore().cats.filter((cat) => (
    (!query || `${cat.name} ${cat.type} ${cat.about}`.toLocaleLowerCase('th').includes(query))
    && (!sex || cat.sex === sex)
    && (!type || cat.type === type)
    && (!age || cat.ageGroup === age)
    && (!area || cat.area === area)
    && (!status || cat.status === status)
  ));
  res.json(filteredCats);
});

app.get('/api/cats/:id', (req, res) => {
  const cat = getStore().cats.find((item) => item.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'ไม่พบข้อมูลแมวที่ระบุ' });
  return res.json(cat);
});

app.post('/api/match', (req, res) => {
  const { time = '', safe = '', budget = '' } = req.body ?? {};
  const timeOptions = { 'วันละ 1 ชั่วโมง': 1, 'วันละ 2–4 ชั่วโมง': 2, 'วันละมากกว่า 4 ชั่วโมง': 3 };
  const safeOptions = { 'ยังจัดไม่ได้': 1, 'จัดได้บางส่วน': 2, 'จัดได้': 3 };
  const budgetOptions = { 'ต้องปรึกษาครอบครัว': 1, 'ควบคุมงบประมาณได้': 2, 'พร้อมดูแล': 3 };
  if (!timeOptions[time] || !safeOptions[safe] || !budgetOptions[budget]) {
    return res.status(400).json({ error: 'ข้อมูลแบบสอบถามไม่ถูกต้อง กรุณาตรวจสอบคำตอบ' });
  }

  const results = getStore().cats
    .filter((cat) => cat.status === 'รอหาบ้าน')
    .map((cat) => {
      const timeFit = Math.max(0, 3 - Math.abs(timeOptions[time] - cat.timeNeed));
      const safeFit = Math.max(0, 3 - Math.abs(safeOptions[safe] - cat.safeNeed));
      const budgetFit = Math.max(0, 3 - Math.abs(budgetOptions[budget] - cat.budgetNeed));
      const score = Math.min(99, Math.max(60, Math.round(60 + timeFit * 5 + safeFit * 4 + budgetFit * 4)));
      const reasons = [
        timeFit > 1 ? 'เวลาที่คุณมีสอดคล้องกับความต้องการดูแลของน้อง' : 'ควรวางแผนเวลาให้เหมาะกับการดูแลน้อง',
        safeFit > 1 ? 'สภาพแวดล้อมที่คุณจัดเตรียมเหมาะกับน้อง' : 'ควรเตรียมพื้นที่ปลอดภัยเพิ่มเติม',
        budgetFit > 1 ? 'ความพร้อมด้านค่าใช้จ่ายสอดคล้องกับการดูแลน้อง' : 'ควรวางแผนค่าใช้จ่ายในการดูแลระยะยาว',
      ];
      return { ...cat, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
  return res.json(results);
});

app.post('/api/auth/register', rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 }), async (req, res, next) => {
  try {
    const name = text(req.body?.name, 80);
    const email = text(req.body?.email, 254).toLocaleLowerCase('en');
    const phone = text(req.body?.phone, 30);
    const password = req.body?.password;
    if (name.length < 2 || !isEmail(email) || typeof password !== 'string' || password.length < 12 || password.length > 200) {
      return res.status(400).json({ error: 'กรุณากรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 12 ตัวอักษรให้ถูกต้อง' });
    }
    const store = getStore();
    if (store.users.some((user) => user.email === email)) return res.status(409).json({ error: 'อีเมลนี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบ' });
    const user = {
      id: randomUUID(), name, email, phone,
      passwordHash: await hashPassword(password),
      role: 'user', favoriteCatIds: [], createdAt: new Date().toISOString(),
    };
    if (store.users.some((existingUser) => existingUser.email === email)) {
      return res.status(409).json({ error: 'อีเมลนี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบ' });
    }
    store.users.push(user);
    const token = createSessionToken();
    store.sessions.push({ tokenHash: hashSessionToken(token), userId: user.id, expiresAt: Date.now() + sessionDurationMs });
    await persistStore();
    res.cookie(sessionCookie, token, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict',
      path: '/', maxAge: sessionDurationMs,
    });
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/login', rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 }), async (req, res, next) => {
  try {
    const email = text(req.body?.email, 254).toLocaleLowerCase('en');
    const password = req.body?.password;
    const user = getStore().users.find((item) => item.email === email);
    if (typeof password !== 'string' || !user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    }
    const token = createSessionToken();
    getStore().sessions = getStore().sessions.filter((session) => session.expiresAt > Date.now());
    getStore().sessions.push({ tokenHash: hashSessionToken(token), userId: user.id, expiresAt: Date.now() + sessionDurationMs });
    await persistStore();
    res.cookie(sessionCookie, token, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict',
      path: '/', maxAge: sessionDurationMs,
    });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/logout', requireUser, async (_req, res, next) => {
  try {
    const token = getSessionToken(_req);
    getStore().sessions = getStore().sessions.filter((session) => session.tokenHash !== hashSessionToken(token));
    await persistStore();
    res.clearCookie(sessionCookie, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/auth/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

app.patch('/api/auth/me', requireUser, async (req, res, next) => {
  try {
    const name = text(req.body?.name, 80);
    const phone = text(req.body?.phone, 30);
    if (name.length < 2) return res.status(400).json({ error: 'กรุณาระบุชื่ออย่างน้อย 2 ตัวอักษร' });
    req.user.name = name;
    req.user.phone = phone;
    await persistStore();
    return res.json({ user: publicUser(req.user) });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/favorites', requireUser, (req, res) => {
  const cats = getStore().cats.filter((cat) => req.user.favoriteCatIds.includes(cat.id));
  res.json(cats);
});

app.put('/api/favorites/:catId', requireUser, async (req, res, next) => {
  try {
    const cat = getStore().cats.find((item) => item.id === req.params.catId);
    if (!cat) return res.status(404).json({ error: 'ไม่พบข้อมูลแมวที่ระบุ' });
    if (!req.user.favoriteCatIds.includes(cat.id)) req.user.favoriteCatIds.push(cat.id);
    await persistStore();
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/favorites/:catId', requireUser, async (req, res, next) => {
  try {
    req.user.favoriteCatIds = req.user.favoriteCatIds.filter((id) => id !== req.params.catId);
    await persistStore();
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/adoptions', requireUser, (req, res) => {
  const requests = getStore().adoptions
    .filter((item) => req.user.role === 'admin' || item.userId === req.user.id)
    .map(({ userId, ...item }) => item);
  res.json(requests);
});

app.get('/api/adoptions/:requestId', requireUser, (req, res) => {
  const request = getStore().adoptions.find((item) => item.requestId === req.params.requestId);
  if (!request || (req.user.role !== 'admin' && request.userId !== req.user.id)) {
    return res.status(404).json({ error: 'ไม่พบคำขอรับเลี้ยงที่ระบุ' });
  }
  const { userId, ...publicRequest } = request;
  return res.json(publicRequest);
});

app.post('/api/adoptions', requireUser, async (req, res, next) => {
  try {
    const { catId } = req.body ?? {};
    const cat = getStore().cats.find((item) => item.id === catId);
    if (!cat || cat.status !== 'รอหาบ้าน') return res.status(400).json({ error: 'แมวตัวนี้ไม่พร้อมรับคำขอในขณะนี้' });
    const name = text(req.body?.name, 80);
    const phone = text(req.body?.phone, 30);
    const email = text(req.body?.email, 254).toLocaleLowerCase('en');
    const reason = text(req.body?.reason, 2000);
    const carePlan = text(req.body?.carePlan, 2000);
    const housing = text(req.body?.housing, 80);
    if (name.length < 2 || phone.length < 8 || !isEmail(email) || reason.length < 5 || carePlan.length < 5 || !housing) {
      return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบถ้วน และตรวจสอบอีเมลกับเบอร์ติดต่อ' });
    }
    const request = {
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
      catId, catName: cat.name, userId: req.user.id,
      name, phone, email, reason, carePlan, housing,
      status: 'รอตรวจสอบ', createdAt: new Date().toISOString(),
    };
    getStore().adoptions.unshift(request);
    await persistStore();
    const { userId, ...publicRequest } = request;
    return res.status(201).json(publicRequest);
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/adoptions/:requestId', requireAdmin, async (req, res, next) => {
  try {
    const request = getStore().adoptions.find((item) => item.requestId === req.params.requestId);
    const status = text(req.body?.status, 40);
    if (!request) return res.status(404).json({ error: 'ไม่พบคำขอรับเลี้ยงที่ระบุ' });
    if (!allowedAdoptionStatuses.includes(status)) return res.status(400).json({ error: 'สถานะคำขอไม่ถูกต้อง' });
    const store = getStore();
    const cat = store.cats.find((item) => item.id === request.catId);
    if (status === 'อนุมัติ' && store.adoptions.some((item) => item.catId === request.catId && item.status === 'อนุมัติ' && item.requestId !== request.requestId)) {
      return res.status(409).json({ error: 'มีคำขออื่นที่อนุมัติรับเลี้ยงแมวตัวนี้แล้ว' });
    }
    const previousStatus = request.status;
    request.status = status;
    if (cat && status === 'อนุมัติ') cat.status = 'รับเลี้ยงแล้ว';
    if (cat && previousStatus === 'อนุมัติ' && status !== 'อนุมัติ'
      && !store.adoptions.some((item) => item.catId === cat.id && item.status === 'อนุมัติ')) {
      cat.status = 'รอหาบ้าน';
    }
    await persistStore();
    const { userId, ...publicRequest } = request;
    return res.json(publicRequest);
  } catch (error) {
    return next(error);
  }
});

app.get('/api/admin/stats', requireAdmin, (_req, res) => {
  const { cats, adoptions, users, contactMessages } = getStore();
  res.json({
    cats: cats.length,
    availableCats: cats.filter((cat) => cat.status === 'รอหาบ้าน').length,
    pendingAdoptions: adoptions.filter((item) => item.status === 'รอตรวจสอบ').length,
    adoptions: adoptions.length,
    openContactMessages: contactMessages.filter((item) => item.status !== 'เสร็จแล้ว').length,
    users: users.filter((user) => user.role === 'user').length,
  });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const users = getStore().users
    .filter((user) => user.role === 'user')
    .map(({ id, name, email, phone, createdAt }) => ({ id, name, email, phone, createdAt }));
  res.json(users);
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json({
    contactEmail: getStore().siteSettings.contactEmail || process.env.CONTACT_EMAIL || '',
    contactPhone: getStore().siteSettings.contactPhone || process.env.CONTACT_PHONE || '',
    facebookUrl: getStore().siteSettings.facebookUrl || process.env.FACEBOOK_URL || '',
    instagramUrl: getStore().siteSettings.instagramUrl || process.env.INSTAGRAM_URL || '',
    lineUrl: getStore().siteSettings.lineUrl || process.env.LINE_URL || '',
  });
});

app.put('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const settings = {
      contactEmail: text(req.body?.contactEmail, 254),
      contactPhone: text(req.body?.contactPhone, 30),
      facebookUrl: text(req.body?.facebookUrl, 2048),
      instagramUrl: text(req.body?.instagramUrl, 2048),
      lineUrl: text(req.body?.lineUrl, 2048),
    };
    if (settings.contactEmail && !isEmail(settings.contactEmail)) {
      return res.status(400).json({ error: 'รูปแบบอีเมลติดต่อไม่ถูกต้อง' });
    }
    for (const field of ['facebookUrl', 'instagramUrl', 'lineUrl']) {
      if (settings[field] && !isImageUrl(settings[field])) {
        return res.status(400).json({ error: 'ลิงก์ช่องทางโซเชียลต้องขึ้นต้นด้วย HTTPS' });
      }
    }
    getStore().siteSettings = settings;
    await persistStore();
    return res.json(settings);
  } catch (error) {
    return next(error);
  }
});

app.get('/api/admin/contact-messages', requireAdmin, (_req, res) => {
  res.json(getStore().contactMessages);
});

app.patch('/api/admin/contact-messages/:id', requireAdmin, async (req, res, next) => {
  try {
    const contactMessage = getStore().contactMessages.find((item) => item.id === req.params.id);
    const status = text(req.body?.status, 40);
    if (!contactMessage) return res.status(404).json({ error: 'ไม่พบข้อความติดต่อที่ระบุ' });
    if (!contactStatuses.includes(status)) return res.status(400).json({ error: 'สถานะข้อความติดต่อไม่ถูกต้อง' });
    contactMessage.status = status;
    await persistStore();
    return res.json(contactMessage);
  } catch (error) {
    return next(error);
  }
});

app.post('/api/admin/cats', requireAdmin, async (req, res, next) => {
  try {
    const { cat, error } = validateCat(req.body ?? {});
    if (error) return res.status(400).json({ error });
    cat.id = `M${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
    getStore().cats.unshift(cat);
    await persistStore();
    return res.status(201).json(cat);
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/admin/cats/:id', requireAdmin, async (req, res, next) => {
  try {
    const cat = getStore().cats.find((item) => item.id === req.params.id);
    if (!cat) return res.status(404).json({ error: 'ไม่พบข้อมูลแมวที่ระบุ' });
    const input = { ...cat };
    for (const field of editableCatFields) {
      if (req.body?.[field] !== undefined) input[field] = req.body[field];
    }
    const { cat: updated, error } = validateCat(input);
    if (error) return res.status(400).json({ error });
    Object.assign(cat, updated);
    await persistStore();
    return res.json(cat);
  } catch (error) {
    return next(error);
  }
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'ไม่พบ API ที่เรียกใช้' }));
app.use(express.static(path.join(projectDirectory, 'dist'), { index: false, maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
app.get(/.*/, (_req, res, next) => {
  res.sendFile('index.html', { root: path.join(projectDirectory, 'dist') }, (error) => {
    if (error && !res.headersSent) next(error);
  });
});
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'ข้อมูล JSON ไม่ถูกต้อง' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'ข้อมูลที่ส่งมีขนาดใหญ่เกินไป' });
  console.error('Request failed:', error);
  return res.status(500).json({ error: 'เกิดข้อผิดพลาดในระบบ กรุณาลองอีกครั้ง' });
});

await initializeStore();
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Meow Match server listening on port ${port}`);
  if (!existsSync(path.join(projectDirectory, 'dist', 'index.html'))) {
    console.warn('Built frontend not found. Run npm run build before starting the production server.');
  }
});

async function shutdown() {
  server.close(async () => {
    try {
      await persistStore();
      process.exit(0);
    } catch (error) {
      console.error('Could not save application data during shutdown:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
