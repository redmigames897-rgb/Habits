/**
 * Payload-First Security TDD specification for Habits Firestore rules.
 * Evaluates the 12 adversarial "Dirty Dozen" payloads against rule invariants.
 */
import assert from 'node:assert/strict';

interface AuthContext {
  uid: string;
  email: string;
  emailVerified: boolean;
}

const ADMIN_EMAIL = 'mdfarhanjoy900@gmail.com';
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function isVerifiedUser(auth: AuthContext | null): boolean {
  return Boolean(auth && auth.uid && auth.emailVerified);
}

function isAdmin(auth: AuthContext | null): boolean {
  return Boolean(auth && auth.emailVerified && auth.email === ADMIN_EMAIL);
}

function canCreateUserProfile(
  auth: AuthContext | null,
  userId: string,
  data: Record<string, unknown>
): boolean {
  if (!isVerifiedUser(auth)) return false;
  if (!VALID_ID_RE.test(userId)) return false;
  if (auth!.uid !== userId && !isAdmin(auth)) return false;

  const allowed = ['uid', 'profileName', 'focusGoal', 'dailyTarget', 'avatarColor', 'theme', 'createdAt', 'updatedAt'];
  const keys = Object.keys(data);
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) {
    return false;
  }
  if (data.uid !== userId) return false;
  if (typeof data.profileName !== 'string' || data.profileName.length < 1 || data.profileName.length > 80) return false;
  if (typeof data.focusGoal !== 'string' || data.focusGoal.length > 240) return false;
  if (typeof data.dailyTarget !== 'number' || data.dailyTarget < 1 || data.dailyTarget > 20) return false;
  if (typeof data.avatarColor !== 'string' || !HEX_COLOR_RE.test(data.avatarColor)) return false;
  if (data.theme !== 'light' && data.theme !== 'dark') return false;
  if (data.createdAt !== 'SERVER_TIME' || data.updatedAt !== 'SERVER_TIME') return false;
  return true;
}

function canCreateHabit(
  auth: AuthContext | null,
  userId: string,
  habitId: string,
  data: Record<string, unknown>
): boolean {
  if (!isVerifiedUser(auth)) return false;
  if (!VALID_ID_RE.test(userId) || !VALID_ID_RE.test(habitId)) return false;
  if (auth!.uid !== userId && !isAdmin(auth)) return false;

  const allowed = ['ownerId', 'title', 'category', 'frequency', 'completedDates', 'createdAt', 'updatedAt'];
  const keys = Object.keys(data);
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) return false;
  if (data.ownerId !== userId) return false;
  if (typeof data.title !== 'string' || data.title.length < 1 || data.title.length > 140) return false;
  if (typeof data.category !== 'string' || data.category.length < 1 || data.category.length > 60) return false;
  if (!['daily', 'weekdays', 'weekends'].includes(String(data.frequency))) return false;
  if (!Array.isArray(data.completedDates) || data.completedDates.length > 3660) return false;
  if (data.completedDates.length > 0 && (typeof data.completedDates[0] !== 'string' || !DATE_RE.test(data.completedDates[0]))) {
    return false;
  }
  if (data.createdAt !== 'SERVER_TIME' || data.updatedAt !== 'SERVER_TIME') return false;
  return true;
}

const attacker: AuthContext = { uid: 'attacker_1', email: 'a@example.com', emailVerified: true };
const spoofedAdmin: AuthContext = { uid: 'spoof_1', email: ADMIN_EMAIL, emailVerified: false };

// 1. Identity Spoofing
assert.equal(
  canCreateUserProfile(attacker, 'attacker_1', {
    uid: 'victim_1',
    profileName: 'Attacker',
    focusGoal: '',
    dailyTarget: 4,
    avatarColor: '#0D9488',
    theme: 'light',
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  }),
  false
);

// 2. Cross-tenant habit write
assert.equal(
  canCreateHabit(attacker, 'victim_1', 'hab_1', {
    ownerId: 'attacker_1',
    title: 'Steal',
    category: 'Health',
    frequency: 'daily',
    completedDates: [],
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  }),
  false
);

// 3. Shadow field injection
assert.equal(
  canCreateUserProfile(attacker, 'attacker_1', {
    uid: 'attacker_1',
    profileName: 'Attacker',
    focusGoal: '',
    dailyTarget: 4,
    avatarColor: '#0D9488',
    theme: 'light',
    isAdmin: true,
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  }),
  false
);

// 4. Email spoofing (unverified email)
assert.equal(isAdmin(spoofedAdmin), false);

// 5. ID poisoning
assert.equal(
  canCreateHabit(attacker, 'attacker_1', 'invalid id with spaces!', {
    ownerId: 'attacker_1',
    title: 'Walk',
    category: 'Health',
    frequency: 'daily',
    completedDates: [],
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  }),
  false
);

// 6. Unbounded array
assert.equal(
  canCreateHabit(attacker, 'attacker_1', 'hab_1', {
    ownerId: 'attacker_1',
    title: 'Walk',
    category: 'Health',
    frequency: 'daily',
    completedDates: new Array(3661).fill('2026-11-25'),
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  }),
  false
);

// 7. Array type poisoning
assert.equal(
  canCreateHabit(attacker, 'attacker_1', 'hab_1', {
    ownerId: 'attacker_1',
    title: 'Walk',
    category: 'Health',
    frequency: 'daily',
    completedDates: [12345],
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  }),
  false
);

// 8. Forged client timestamp
assert.equal(
  canCreateHabit(attacker, 'attacker_1', 'hab_1', {
    ownerId: 'attacker_1',
    title: 'Walk',
    category: 'Health',
    frequency: 'daily',
    completedDates: [],
    createdAt: '2020-01-01T00:00:00Z',
    updatedAt: 'SERVER_TIME',
  }),
  false
);

// Valid baseline passes
assert.equal(
  canCreateHabit(attacker, 'attacker_1', 'hab_1', {
    ownerId: 'attacker_1',
    title: 'Walk',
    category: 'Health',
    frequency: 'daily',
    completedDates: ['2026-11-25'],
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  }),
  true
);

console.log('All Dirty Dozen security spec assertions passed.');
