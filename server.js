import express from 'express';
import nodemailer from 'nodemailer';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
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
const profileImageDirectory = path.resolve(process.env.DATA_DIR || path.join(projectDirectory, 'data'), 'profile-images');
const allowedCatStatuses = ['รอหาบ้าน', 'กำลังพิจารณา', 'รับเลี้ยงแล้ว'];
const allowedAdoptionStatuses = ['รอตรวจสอบ', 'อนุมัติ', 'ปฏิเสธ'];
const allowedUpdateStatuses = ['รอตรวจสอบ', 'เผยแพร่', 'ปฏิเสธ'];
const contactTopics = ['สอบถามเกี่ยวกับการรับเลี้ยง', 'สอบถามเกี่ยวกับการประกาศหาบ้าน', 'แจ้งปัญหาการใช้งานเว็บไซต์', 'แจ้งข้อมูลไม่ถูกต้อง', 'อื่น ๆ'];
const contactStatuses = ['ใหม่', 'กำลังดำเนินการ', 'เสร็จแล้ว'];
const editableCatFields = [
  'name', 'age', 'ageGroup', 'sex', 'type', 'status', 'area', 'image',
  'health', 'neutered', 'about', 'timeNeed', 'safeNeed', 'budgetNeed',
  'species', 'breed', 'birthDate', 'color',
];

function rateLimit({ limit, windowMs }) {
  const attempts = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (attempts.size > 1000) {
      for (const [ip, attempt] of attempts) {
        if (now >= attempt.resetAt) attempts.delete(ip);
      }
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const entry = attempts.get(key);
    if (!entry || now >= entry.resetAt) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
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
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    address: user.address || '',
    addressHouseNumber: user.addressHouseNumber || '',
    addressSubdistrict: user.addressSubdistrict || '',
    addressDistrict: user.addressDistrict || '',
    addressProvince: user.addressProvince || '',
    addressPostalCode: user.addressPostalCode || '',
    avatarUrl: user.avatarFilename ? `/api/users/${encodeURIComponent(user.id)}/avatar` : '',
    role: user.role,
  };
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

function getAddressFields(input) {
  return {
    address: text(input?.address, 300),
    addressHouseNumber: text(input?.addressHouseNumber, 80),
    addressSubdistrict: text(input?.addressSubdistrict, 100),
    addressDistrict: text(input?.addressDistrict, 100),
    addressProvince: text(input?.addressProvince, 100),
    addressPostalCode: text(input?.addressPostalCode, 5),
  };
}

function hasCompleteAddress(address) {
  return Boolean(address.addressHouseNumber && address.addressSubdistrict && address.addressDistrict
    && address.addressProvince && /^\d{5}$/.test(address.addressPostalCode));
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
    species: text(input.species || 'แมว', 40),
    breed: text(input.breed, 80),
    birthDate: text(input.birthDate, 10),
    color: text(input.color, 80),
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
app.use('/api/auth/avatar', express.json({ limit: '1400kb' }));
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

function mailTransport() {
  const host = text(process.env.SMTP_HOST, 255);
  const port = Number(process.env.SMTP_PORT || 587);
  const from = text(process.env.SMTP_FROM, 254);
  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return {
    from,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true' || port === 465,
      ...(process.env.SMTP_USER && process.env.SMTP_PASS
        ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }
        : {}),
    }),
  };
}

app.post('/api/auth/password-reset', rateLimit({ limit: 5, windowMs: 15 * 60 * 1000 }), async (req, res, next) => {
  try {
    const email = text(req.body?.email, 254).toLocaleLowerCase('en');
    if (!isEmail(email)) return res.status(400).json({ error: 'กรุณากรอกอีเมลให้ถูกต้อง' });
    const mail = mailTransport();
    const localAddresses = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
    const localDevelopment = process.env.NODE_ENV !== 'production'
      && localAddresses.includes(req.socket.remoteAddress);
    if (!mail && !localDevelopment) {
      return res.status(503).json({ error: 'ระบบส่งอีเมลยังไม่พร้อม กรุณาติดต่อผู้ดูแลระบบ' });
    }
    const configuredBaseUrl = text(process.env.APP_BASE_URL, 2048);
    let baseUrl;
    if (configuredBaseUrl) {
      try {
        const parsedBaseUrl = new URL(configuredBaseUrl);
        if (!['http:', 'https:'].includes(parsedBaseUrl.protocol) || parsedBaseUrl.username || parsedBaseUrl.password
          || parsedBaseUrl.search || parsedBaseUrl.hash
          || (process.env.NODE_ENV === 'production' && parsedBaseUrl.protocol !== 'https:')) {
          return res.status(503).json({ error: 'URL ของเว็บไซต์สำหรับส่งลิงก์รีเซ็ตไม่ถูกต้อง กรุณาติดต่อผู้ดูแลระบบ' });
        }
        baseUrl = `${parsedBaseUrl.origin}${parsedBaseUrl.pathname.replace(/\/+$/, '')}`;
      } catch {
        return res.status(503).json({ error: 'URL ของเว็บไซต์สำหรับส่งลิงก์รีเซ็ตไม่ถูกต้อง กรุณาติดต่อผู้ดูแลระบบ' });
      }
    } else if (process.env.NODE_ENV === 'production') {
      return res.status(503).json({ error: 'ยังไม่ได้ตั้งค่า APP_BASE_URL สำหรับส่งลิงก์รีเซ็ตอย่างปลอดภัย' });
    } else {
      baseUrl = `${req.protocol}://${req.get('host')}`;
    }
    const user = getStore().users.find((item) => item.email === email);
    if (!user) return res.json({ message: 'หากอีเมลนี้มีบัญชีอยู่ ระบบจะส่งลิงก์รีเซ็ตรหัสผ่านให้' });

    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashSessionToken(token);
    const store = getStore();
    store.passwordResetTokens = store.passwordResetTokens.filter((item) => item.expiresAt > Date.now());
    store.passwordResetTokens.push({
      tokenHash,
      userId: user.id,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
    await persistStore();

    const resetUrl = `${baseUrl}/?reset=${encodeURIComponent(token)}`;
    if (mail) {
      try {
        await mail.transporter.sendMail({
          from: mail.from,
          to: user.email,
          subject: 'รีเซ็ตรหัสผ่าน Meow Match',
          text: `เปิดลิงก์นี้เพื่อเปลี่ยนรหัสผ่านภายใน 30 นาที:\n${resetUrl}\n\nหากคุณไม่ได้ร้องขอ ให้เพิกเฉยต่ออีเมลนี้`,
          html: `<p>เปิดลิงก์นี้เพื่อเปลี่ยนรหัสผ่านภายใน 30 นาที:</p><p><a href="${resetUrl}">ตั้งรหัสผ่านใหม่</a></p><p>หากคุณไม่ได้ร้องขอ ให้เพิกเฉยต่ออีเมลนี้</p>`,
        });
      } catch (error) {
        store.passwordResetTokens = store.passwordResetTokens.filter((item) => item.tokenHash !== tokenHash);
        await persistStore();
        return next(error);
      }
      return res.json({ message: 'หากอีเมลนี้มีบัญชีอยู่ ระบบจะส่งลิงก์รีเซ็ตรหัสผ่านให้' });
    }
    return res.json({
      message: 'โหมดพัฒนา: ใช้ลิงก์ด้านล่างภายใน 30 นาทีเพื่อรีเซ็ตรหัสผ่าน',
      developmentResetUrl: resetUrl,
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/password-reset/complete', rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 }), async (req, res, next) => {
  try {
    const token = req.body?.token;
    const password = req.body?.password;
    if (typeof token !== 'string' || token.length > 200 || typeof password !== 'string'
      || password.length < 12 || password.length > 200) {
      return res.status(400).json({ error: 'ลิงก์รีเซ็ตไม่ถูกต้อง หรือรหัสผ่านใหม่มีความยาวไม่ถูกต้อง' });
    }
    const store = getStore();
    const tokenHash = hashSessionToken(token);
    const reset = store.passwordResetTokens.find((item) => item.tokenHash === tokenHash && item.expiresAt > Date.now());
    if (!reset) return res.status(400).json({ error: 'ลิงก์รีเซ็ตหมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่' });
    const user = store.users.find((item) => item.id === reset.userId);
    if (!user) return res.status(400).json({ error: 'บัญชีนี้ไม่สามารถรีเซ็ตรหัสผ่านได้ กรุณาติดต่อผู้ดูแลระบบ' });
    user.passwordHash = await hashPassword(password);
    store.passwordResetTokens = store.passwordResetTokens.filter((item) => item.userId !== user.id);
    store.sessions = store.sessions.filter((item) => item.userId !== user.id);
    await persistStore();
    res.clearCookie(sessionCookie, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
    return res.json({ message: 'เปลี่ยนรหัสผ่านแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่' });
  } catch (error) {
    return next(error);
  }
});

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
  res.json(filteredCats.map((cat) => {
    const approved = getStore().adoptions.find((item) => item.catId === cat.id && item.status === 'อนุมัติ');
    return {
      ...cat,
      ownerNickname: approved?.name || '',
      adoptionDate: approved?.approvedAt || '',
    };
  }));
});

app.get('/api/cats/:id', (req, res) => {
  const cat = getStore().cats.find((item) => item.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'ไม่พบข้อมูลแมวที่ระบุ' });
  const approved = getStore().adoptions.find((item) => item.catId === cat.id && item.status === 'อนุมัติ');
  return res.json({
    ...cat,
    ownerNickname: approved?.name || '',
    adoptionDate: approved?.approvedAt || '',
  });
});

app.get('/api/cats/:id/updates', (req, res) => {
  const cat = getStore().cats.find((item) => item.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'ไม่พบข้อมูลแมวที่ระบุ' });
  const updates = getStore().catUpdates
    .filter((item) => item.catId === cat.id && item.status === 'เผยแพร่')
    .map(({ id, catId, content, createdAt }) => ({ id, catId, content, createdAt }));
  return res.json(updates);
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
      address: '',
      addressHouseNumber: '',
      addressSubdistrict: '',
      addressDistrict: '',
      addressProvince: '',
      addressPostalCode: '',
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
    const address = getAddressFields(req.body);
    if (name.length < 2) return res.status(400).json({ error: 'กรุณาระบุชื่ออย่างน้อย 2 ตัวอักษร' });
    if (!hasCompleteAddress(address)) {
      return res.status(400).json({ error: 'กรุณากรอกบ้านเลขที่ ตำบล/แขวง อำเภอ/เขต จังหวัด และรหัสไปรษณีย์ 5 หลักให้ครบ' });
    }
    req.user.name = name;
    req.user.phone = phone;
    Object.assign(req.user, address);
    await persistStore();
    return res.json({ user: publicUser(req.user) });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/auth/avatar', requireUser, async (req, res, next) => {
  try {
    const value = req.body?.image;
    const match = typeof value === 'string'
      ? /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
      : null;
    if (!match) return res.status(400).json({ error: 'รองรับเฉพาะไฟล์รูป PNG, JPEG หรือ WebP' });
    const image = Buffer.from(match[2], 'base64');
    const mimeType = `image/${match[1]}`;
    if (!image.length || image.length > 1024 * 1024) {
      return res.status(413).json({ error: 'รูปโปรไฟล์ต้องมีขนาดไม่เกิน 1 MB' });
    }
    const validSignature = mimeType === 'image/png'
      ? image.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
      : mimeType === 'image/jpeg'
        ? image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff
        : image.subarray(0, 4).toString('ascii') === 'RIFF'
          && image.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!validSignature) return res.status(400).json({ error: 'ไฟล์รูปภาพไม่ถูกต้อง' });

    const extension = match[1] === 'jpeg' ? 'jpg' : match[1];
    const filename = `${req.user.id}-${randomUUID()}.${extension}`;
    await mkdir(profileImageDirectory, { recursive: true });
    await writeFile(path.join(profileImageDirectory, filename), image, { mode: 0o600, flag: 'wx' });
    const previousFilename = req.user.avatarFilename;
    const previousMimeType = req.user.avatarMimeType;
    req.user.avatarFilename = filename;
    req.user.avatarMimeType = mimeType;
    try {
      await persistStore();
    } catch (error) {
      req.user.avatarFilename = previousFilename;
      req.user.avatarMimeType = previousMimeType;
      await unlink(path.join(profileImageDirectory, filename)).catch((cleanupError) => {
        if (cleanupError.code !== 'ENOENT') console.error('Could not remove incomplete profile image:', cleanupError);
      });
      throw error;
    }
    if (previousFilename) {
      await unlink(path.join(profileImageDirectory, previousFilename)).catch((error) => {
        if (error.code !== 'ENOENT') console.error('Could not remove previous profile image:', error);
      });
    }
    return res.json({ user: publicUser(req.user) });
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/auth/avatar', requireUser, async (req, res, next) => {
  try {
    const filename = req.user.avatarFilename;
    delete req.user.avatarFilename;
    delete req.user.avatarMimeType;
    await persistStore();
    if (filename) {
      await unlink(path.join(profileImageDirectory, filename)).catch((error) => {
        if (error.code !== 'ENOENT') console.error('Could not remove profile image:', error);
      });
    }
    return res.json({ user: publicUser(req.user) });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/users/:userId/avatar', requireUser, async (req, res, next) => {
  try {
    if (req.user.id !== req.params.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูรูปโปรไฟล์นี้' });
    }
    const user = getStore().users.find((item) => item.id === req.params.userId);
    if (!user?.avatarFilename || !['image/png', 'image/jpeg', 'image/webp'].includes(user.avatarMimeType)) {
      return res.status(404).json({ error: 'ไม่พบรูปโปรไฟล์' });
    }
    const image = await readFile(path.join(profileImageDirectory, path.basename(user.avatarFilename)));
    res.set({ 'Content-Type': user.avatarMimeType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    return res.send(image);
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).json({ error: 'ไม่พบรูปโปรไฟล์' });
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

app.get('/api/adoptions/:requestId/updates', requireUser, (req, res) => {
  const request = getStore().adoptions.find((item) => item.requestId === req.params.requestId);
  if (!request || (req.user.role !== 'admin' && request.userId !== req.user.id)) {
    return res.status(404).json({ error: 'ไม่พบประวัติการรับเลี้ยงที่ระบุ' });
  }
  const updates = getStore().catUpdates
    .filter((item) => item.requestId === request.requestId)
    .map(({ userId, ...item }) => item);
  return res.json(updates);
});

app.post('/api/adoptions/:requestId/updates', requireUser, rateLimit({ limit: 5, windowMs: 60 * 60 * 1000 }), async (req, res, next) => {
  try {
    const request = getStore().adoptions.find((item) => item.requestId === req.params.requestId);
    if (!request || request.userId !== req.user.id || request.status !== 'อนุมัติ') {
      return res.status(404).json({ error: 'ไม่พบรายการรับเลี้ยงที่สามารถส่งอัปเดตได้' });
    }
    const content = text(req.body?.content, 2000);
    if (content.length < 5) return res.status(400).json({ error: 'กรุณาระบุข้อมูลอัปเดตอย่างน้อย 5 ตัวอักษร' });
    const update = {
      id: randomUUID(),
      requestId: request.requestId,
      catId: request.catId,
      userId: req.user.id,
      content,
      status: 'รอตรวจสอบ',
      createdAt: new Date().toISOString(),
    };
    getStore().catUpdates.unshift(update);
    await persistStore();
    const { userId, ...publicUpdate } = update;
    return res.status(201).json(publicUpdate);
  } catch (error) {
    return next(error);
  }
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
    const address = getAddressFields(req.body);
    if (name.length < 2) return res.status(400).json({ error: 'กรุณากรอกชื่อผู้รับเลี้ยงอย่างน้อย 2 ตัวอักษร' });
    if (phone.length < 8) return res.status(400).json({ error: 'กรุณากรอกเบอร์ติดต่อให้ครบอย่างน้อย 8 ตัว' });
    if (!isEmail(email)) return res.status(400).json({ error: 'กรุณาตรวจสอบรูปแบบอีเมล' });
    if (reason.length < 5) return res.status(400).json({ error: 'กรุณาระบุเหตุผลที่ต้องการรับเลี้ยงอย่างน้อย 5 ตัวอักษร' });
    if (carePlan.length < 5) return res.status(400).json({ error: 'กรุณาระบุแนวทางการดูแลอย่างน้อย 5 ตัวอักษร' });
    if (!housing) return res.status(400).json({ error: 'กรุณาเลือกประเภทที่อยู่อาศัย' });
    if (!hasCompleteAddress(address)) {
      return res.status(400).json({ error: 'กรุณากรอกบ้านเลขที่ ตำบล/แขวง อำเภอ/เขต จังหวัด และรหัสไปรษณีย์ 5 หลักให้ครบ' });
    }
    const request = {
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
      catId, catName: cat.name, userId: req.user.id,
      name, phone, email, ...address, reason, carePlan, housing,
      status: 'รอตรวจสอบ', createdAt: new Date().toISOString(),
    };
    Object.assign(req.user, address);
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
    if (status === 'อนุมัติ') request.approvedAt = request.approvedAt || new Date().toISOString();
    else delete request.approvedAt;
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
  const { cats, adoptions, users, contactMessages, catIntakes, catUpdates } = getStore();
  res.json({
    cats: cats.length,
    availableCats: cats.filter((cat) => cat.status === 'รอหาบ้าน').length,
    pendingAdoptions: adoptions.filter((item) => item.status === 'รอตรวจสอบ').length,
    successfulAdoptions: adoptions.filter((item) => item.status === 'อนุมัติ').length,
    verifiedIntakes: catIntakes.length,
    pendingCatUpdates: catUpdates.filter((item) => item.status === 'รอตรวจสอบ').length,
    openContactMessages: contactMessages.filter((item) => item.status !== 'เสร็จแล้ว').length,
    users: users.filter((user) => user.role === 'user').length,
  });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const users = getStore().users
    .filter((user) => user.role === 'user')
    .map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      ...getAddressFields(user),
      createdAt: user.createdAt,
    }));
  res.json(users);
});

app.get('/api/admin/intakes', requireAdmin, (_req, res) => {
  const cats = new Map(getStore().cats.map((cat) => [cat.id, cat]));
  res.json(getStore().catIntakes.map((intake) => ({
    ...intake,
    catName: cats.get(intake.catId)?.name || 'ไม่พบข้อมูลแมว',
  })));
});

app.post('/api/admin/intakes', requireAdmin, async (req, res, next) => {
  try {
    const catId = text(req.body?.catId, 80);
    const source = text(req.body?.source, 120);
    const intakeDate = text(req.body?.intakeDate, 10);
    const notes = text(req.body?.notes, 1000);
    const cat = getStore().cats.find((item) => item.id === catId);
    const parsedIntakeDate = /^\d{4}-\d{2}-\d{2}$/.test(intakeDate)
      ? new Date(`${intakeDate}T00:00:00Z`)
      : null;
    if (!cat) return res.status(404).json({ error: 'ไม่พบข้อมูลแมวที่ระบุ' });
    if (!source || !parsedIntakeDate || Number.isNaN(parsedIntakeDate.getTime())
      || parsedIntakeDate.toISOString().slice(0, 10) !== intakeDate
      || intakeDate > new Date().toISOString().slice(0, 10)) {
      return res.status(400).json({ error: 'กรุณาระบุแหล่งที่มาและวันที่รับเข้าระบบให้ถูกต้อง' });
    }
    if (getStore().catIntakes.some((item) => item.catId === catId)) {
      return res.status(409).json({ error: 'แมวตัวนี้มีบันทึกการรับเข้าระบบแล้ว' });
    }
    const intake = { id: randomUUID(), catId, source, intakeDate, notes, createdAt: new Date().toISOString() };
    getStore().catIntakes.unshift(intake);
    await persistStore();
    return res.status(201).json({ ...intake, catName: cat.name });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/admin/cat-updates', requireAdmin, (_req, res) => {
  const store = getStore();
  const cats = new Map(store.cats.map((cat) => [cat.id, cat]));
  const users = new Map(store.users.map((user) => [user.id, user]));
  res.json(store.catUpdates.map((item) => ({
    ...item,
    catName: cats.get(item.catId)?.name || 'ไม่พบข้อมูลแมว',
    adopterName: users.get(item.userId)?.name || 'ไม่พบผู้ใช้',
  })));
});

app.patch('/api/admin/cat-updates/:id', requireAdmin, async (req, res, next) => {
  try {
    const update = getStore().catUpdates.find((item) => item.id === req.params.id);
    const status = text(req.body?.status, 40);
    if (!update) return res.status(404).json({ error: 'ไม่พบอัปเดตที่ระบุ' });
    if (!allowedUpdateStatuses.includes(status)) return res.status(400).json({ error: 'สถานะอัปเดตไม่ถูกต้อง' });
    update.status = status;
    update.reviewedAt = new Date().toISOString();
    await persistStore();
    const { userId, ...publicUpdate } = update;
    return res.json(publicUpdate);
  } catch (error) {
    return next(error);
  }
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
    const store = getStore();
    const highestNumericId = store.cats.reduce((highest, item) => {
      const match = /^ML(\d+)$/.exec(item.id);
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0);
    cat.id = `ML${String(highestNumericId + 1).padStart(3, '0')}`;
    store.cats.unshift(cat);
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
    const store = getStore();
    const hasApprovedAdoption = store.adoptions.some((item) => item.catId === cat.id && item.status === 'อนุมัติ');
    const pendingAdoption = store.adoptions.find((item) => item.catId === cat.id && item.status === 'รอตรวจสอบ');
    if (updated.status === 'รับเลี้ยงแล้ว' && !hasApprovedAdoption) {
      if (!pendingAdoption) {
        return res.status(409).json({ error: 'กรุณาอนุมัติคำขอรับเลี้ยงเพื่อบันทึกผู้รับเลี้ยงและประวัติให้ครบถ้วน' });
      }
      pendingAdoption.status = 'อนุมัติ';
      pendingAdoption.approvedAt = pendingAdoption.approvedAt || new Date().toISOString();
    }
    if (hasApprovedAdoption && updated.status !== 'รับเลี้ยงแล้ว') {
      return res.status(409).json({ error: 'สถานะแมวที่รับเลี้ยงแล้วเปลี่ยนได้ผ่านการจัดการคำขอเท่านั้น' });
    }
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
  res.set('Cache-Control', 'no-store');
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
