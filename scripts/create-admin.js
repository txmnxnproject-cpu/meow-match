import { randomUUID } from 'node:crypto';
import { getStore, hashPassword, initializeStore, persistStore } from '../server/store.js';

await initializeStore();
const email = String(process.env.ADMIN_EMAIL || '').trim().toLocaleLowerCase('en');
const password = process.env.ADMIN_PASSWORD || '';
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 200) {
  console.error('Set ADMIN_EMAIL and an ADMIN_PASSWORD with at least 12 characters before running this command.');
  process.exitCode = 1;
} else {
  const store = getStore();
  const existing = store.users.find((user) => user.email === email);
  if (existing) {
    existing.role = 'admin';
    existing.passwordHash = await hashPassword(password);
    store.sessions = store.sessions.filter((session) => session.userId !== existing.id);
    store.passwordResetTokens = store.passwordResetTokens.filter((token) => token.userId !== existing.id);
  } else {
    store.users.push({
      id: randomUUID(),
      name: 'Meow Match Admin',
      email,
      phone: '',
      passwordHash: await hashPassword(password),
      role: 'admin',
      favoriteCatIds: [],
      createdAt: new Date().toISOString(),
    });
  }
  await persistStore();
  console.log(`Administrator account is ready for ${email}.`);
}
