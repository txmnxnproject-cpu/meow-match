import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const projectDirectory = fileURLToPath(new URL('../', import.meta.url));
const adminEmail = 'admin@example.test';
const adminPassword = 'test-admin-password-12';
let dataDirectory;
let baseUrl;
let server;
let serverOutput = '';

async function unusedPort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function request(route, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  return {
    status: response.status,
    data,
    cookie: response.headers.get('set-cookie')?.split(';', 1)[0] || cookie,
  };
}

test('account privacy, password recovery readiness, and verified adoption lifecycle', { timeout: 30000 }, async (t) => {
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), 'meow-match-test-'));
  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;
  const environment = {
    ...process.env,
    PORT: String(port),
    DATA_DIR: dataDirectory,
    NODE_ENV: 'development',
    APP_BASE_URL: baseUrl,
    ADMIN_EMAIL: adminEmail,
    ADMIN_PASSWORD: adminPassword,
    SMTP_HOST: '',
    SMTP_FROM: '',
  };
  execFileSync(process.execPath, ['scripts/create-admin.js'], {
    cwd: projectDirectory,
    env: environment,
    stdio: 'pipe',
  });
  server = spawn(process.execPath, ['server.js'], { cwd: projectDirectory, env: environment });
  server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server.exitCode !== null) break;
    try {
      const response = await fetch(`${baseUrl}/api/healthz`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, `Server failed to start: ${serverOutput}`);

  t.after(async () => {
    if (server && server.exitCode === null) {
      server.kill('SIGTERM');
      await Promise.race([once(server, 'exit'), new Promise((resolve) => setTimeout(resolve, 3000))]);
    }
    await rm(dataDirectory, { recursive: true, force: true });
  });

  const unauthenticatedStats = await request('/api/admin/stats');
  assert.equal(unauthenticatedStats.status, 401);

  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: adminEmail, password: adminPassword },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, 'admin');

  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'ผู้รับเลี้ยงทดสอบ',
      email: 'adopter@example.test',
      phone: '0800000000',
      password: 'test-adopter-password-12',
    },
  });
  assert.equal(registration.status, 201);
  const adopterCookie = registration.cookie;

  const incompleteAddress = await request('/api/auth/me', {
    method: 'PATCH',
    cookie: adopterCookie,
    body: {
      name: 'ผู้รับเลี้ยงทดสอบ',
      addressHouseNumber: '12/3',
      addressSubdistrict: 'สุเทพ',
      addressDistrict: 'เมืองเชียงใหม่',
      addressProvince: 'เชียงใหม่',
      addressPostalCode: '5020',
    },
  });
  assert.equal(incompleteAddress.status, 400);

  const profileUpdate = await request('/api/auth/me', {
    method: 'PATCH',
    cookie: adopterCookie,
    body: {
      name: 'ผู้รับเลี้ยงทดสอบ',
      phone: '0800000000',
      address: 'หมู่บ้านทดสอบ ซอย 1',
      addressHouseNumber: '12/3',
      addressSubdistrict: 'สุเทพ',
      addressDistrict: 'เมืองเชียงใหม่',
      addressProvince: 'เชียงใหม่',
      addressPostalCode: '50200',
    },
  });
  assert.equal(profileUpdate.data.user.addressPostalCode, '50200');
  const adminUserList = await request('/api/admin/users', { cookie: adminLogin.cookie });
  const listedAdopter = adminUserList.data.find((item) => item.email === 'adopter@example.test');
  assert.equal(listedAdopter.addressSubdistrict, 'สุเทพ');

  const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lS8AAAAASUVORK5CYII=';
  const uploadedAvatar = await request('/api/auth/avatar', {
    method: 'POST',
    cookie: adopterCookie,
    body: { image: pixel },
  });
  assert.equal(uploadedAvatar.status, 200);
  assert.match(uploadedAvatar.data.user.avatarUrl, /^\/api\/users\/.+\/avatar$/);
  const avatarResponse = await fetch(`${baseUrl}${uploadedAvatar.data.user.avatarUrl}`, {
    headers: { Cookie: adopterCookie },
  });
  assert.equal(avatarResponse.status, 200);
  assert.equal(avatarResponse.headers.get('content-type'), 'image/png');

  const otherRegistration = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'ผู้ใช้ทดสอบ',
      email: 'other@example.test',
      password: 'test-other-password-12',
    },
  });
  const privateAvatarResponse = await fetch(`${baseUrl}${uploadedAvatar.data.user.avatarUrl}`, {
    headers: { Cookie: otherRegistration.cookie },
  });
  assert.equal(privateAvatarResponse.status, 403);
  const nonAdminStats = await request('/api/admin/stats', { cookie: otherRegistration.cookie });
  assert.equal(nonAdminStats.status, 403);

  const catsResponse = await request('/api/cats');
  assert.deepEqual(catsResponse.data.map((item) => item.id), [
    'ML001', 'ML002', 'ML003', 'ML004', 'ML005', 'ML006', 'ML007', 'ML008',
  ]);
  const cat = catsResponse.data.find((item) => item.status === 'รอหาบ้าน');
  const intakeCat = catsResponse.data.find((item) => item.status === 'รอหาบ้าน' && item.id !== cat?.id);
  assert.ok(cat);
  assert.ok(intakeCat);
  const catCardDetails = await request(`/api/admin/cats/${cat.id}`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { name: cat.name, species: 'แมว', breed: 'แมวไทยผสม', birthDate: '2025-01-02', color: 'สามสี' },
  });
  assert.equal(catCardDetails.status, 200);
  assert.equal(catCardDetails.data.birthDate, '2025-01-02');
  const savedCatCardDetails = await request(`/api/cats/${cat.id}`);
  assert.equal(savedCatCardDetails.data.breed, 'แมวไทยผสม');
  assert.equal(savedCatCardDetails.data.color, 'สามสี');
  const adoptionDetails = {
    catId: cat.id,
    name: 'ผู้รับเลี้ยงทดสอบ',
    phone: '0800000000',
    email: 'adopter@example.test',
    address: 'หมู่บ้านทดสอบ ซอย 1',
    addressHouseNumber: '12/3',
    addressSubdistrict: 'สุเทพ',
    addressDistrict: 'เมืองเชียงใหม่',
    addressProvince: 'เชียงใหม่',
    addressPostalCode: '50200',
    reason: 'ต้องการดูแลแมวอย่างต่อเนื่อง',
    carePlan: 'เตรียมอาหารและพาไปตรวจสุขภาพ',
    housing: 'บ้านเดี่ยว',
  };
  const shortReason = await request('/api/adoptions', {
    method: 'POST',
    cookie: adopterCookie,
    body: { ...adoptionDetails, reason: 'ชอบ' },
  });
  assert.equal(shortReason.status, 400);
  assert.match(shortReason.data.error, /เหตุผล/);

  const adoption = await request('/api/adoptions', {
    method: 'POST',
    cookie: adopterCookie,
    body: adoptionDetails,
  });
  assert.equal(adoption.status, 201);
  assert.equal(adoption.data.addressDistrict, 'เมืองเชียงใหม่');
  const prematureUpdate = await request(`/api/adoptions/${adoption.data.requestId}/updates`, {
    method: 'POST',
    cookie: adopterCookie,
    body: { content: 'ยังไม่ควรส่งก่อนอนุมัติ' },
  });
  assert.equal(prematureUpdate.status, 404);

  const directAdoptionStatus = await request(`/api/admin/cats/${cat.id}`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { status: 'รับเลี้ยงแล้ว' },
  });
  assert.equal(directAdoptionStatus.status, 200);
  assert.equal(directAdoptionStatus.data.status, 'รับเลี้ยงแล้ว');

  const approved = await request(`/api/adoptions/${adoption.data.requestId}`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { status: 'อนุมัติ' },
  });
  assert.equal(approved.status, 200);
  const invalidManualAdoption = await request(`/api/admin/cats/${cat.id}`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { status: 'รอหาบ้าน' },
  });
  assert.equal(invalidManualAdoption.status, 409);

  const catUpdate = await request(`/api/adoptions/${adoption.data.requestId}/updates`, {
    method: 'POST',
    cookie: adopterCookie,
    body: { content: 'แมวปรับตัวได้ดีและรับประทานอาหารตามปกติ' },
  });
  assert.equal(catUpdate.status, 201);
  const adminUpdates = await request('/api/admin/cat-updates', { cookie: adminLogin.cookie });
  assert.equal(adminUpdates.data[0].adopterName, 'ผู้รับเลี้ยงทดสอบ');
  const review = await request(`/api/admin/cat-updates/${catUpdate.data.id}`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { status: 'เผยแพร่' },
  });
  assert.equal(review.status, 200);
  const publicUpdates = await request(`/api/cats/${cat.id}/updates`);
  assert.equal(publicUpdates.data[0].content, catUpdate.data.content);
  assert.equal(Object.hasOwn(publicUpdates.data[0], 'adopterName'), false);
  assert.equal(Object.hasOwn(publicUpdates.data[0], 'userId'), false);

  const intake = await request('/api/admin/intakes', {
    method: 'POST',
    cookie: adminLogin.cookie,
    body: {
      catId: intakeCat.id,
      source: 'รับแจ้งและตรวจสอบโดยทีมงาน',
      intakeDate: new Date().toISOString().slice(0, 10),
      notes: 'บันทึกทดสอบ',
    },
  });
  assert.equal(intake.status, 201);
  const stats = await request('/api/admin/stats', { cookie: adminLogin.cookie });
  assert.equal(stats.data.successfulAdoptions, 1);
  assert.equal(stats.data.verifiedIntakes, 1);
  assert.equal(stats.data.pendingCatUpdates, 0);

  const adminAdoptionCat = catsResponse.data.find((item) => item.id !== cat.id && item.id !== intakeCat.id);
  assert.ok(adminAdoptionCat);
  const adminAdoption = await request('/api/adoptions', {
    method: 'POST',
    cookie: adminLogin.cookie,
    body: {
      ...adoptionDetails,
      catId: adminAdoptionCat.id,
      name: 'ผู้ดูแลทดสอบ',
      email: adminEmail,
    },
  });
  assert.equal(adminAdoption.status, 201);

  const resetWithoutMail = await request('/api/auth/password-reset', {
    method: 'POST',
    body: { email: 'adopter@example.test' },
  });
  assert.equal(resetWithoutMail.status, 200);
  assert.match(resetWithoutMail.data.developmentResetUrl, /reset=/);
  const resetToken = new URL(resetWithoutMail.data.developmentResetUrl).searchParams.get('reset');
  const passwordReset = await request('/api/auth/password-reset/complete', {
    method: 'POST',
    body: { token: resetToken, password: 'updated-adopter-password-12' },
  });
  assert.equal(passwordReset.status, 200);
  const oldAdopterSession = await request('/api/auth/me', { cookie: adopterCookie });
  assert.equal(oldAdopterSession.data.user, null);
  const newAdopterLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'adopter@example.test', password: 'updated-adopter-password-12' },
  });
  assert.equal(newAdopterLogin.status, 200);
  assert.equal(newAdopterLogin.data.user.role, 'user');
});

test('production mode never exposes a development reset link without email delivery', { timeout: 15000 }, async (t) => {
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), 'meow-match-production-test-'));
  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;
  const environment = {
    ...process.env,
    PORT: String(port),
    DATA_DIR: dataDirectory,
    NODE_ENV: 'production',
    APP_BASE_URL: 'https://meow-match.example',
    SMTP_HOST: '',
    SMTP_FROM: '',
  };
  server = spawn(process.execPath, ['server.js'], { cwd: projectDirectory, env: environment });
  server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server.exitCode !== null) break;
    try {
      const response = await fetch(`${baseUrl}/api/healthz`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, `Production server failed to start: ${serverOutput}`);

  t.after(async () => {
    if (server && server.exitCode === null) {
      server.kill('SIGTERM');
      await Promise.race([once(server, 'exit'), new Promise((resolve) => setTimeout(resolve, 3000))]);
    }
    await rm(dataDirectory, { recursive: true, force: true });
  });

  const reset = await request('/api/auth/password-reset', {
    method: 'POST',
    body: { email: 'adopter@example.test' },
  });
  assert.equal(reset.status, 503);
  assert.equal(reset.data.developmentResetUrl, undefined);
});
