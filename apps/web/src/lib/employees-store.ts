import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { readEncryptedStore, writeEncryptedStore } from '@/lib/encrypted-store';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:employees_store';
const ENC_ROW_ID = 'employees_store_enc';
const TTL_1_YEAR = 60 * 60 * 24 * 365;

export interface EmployeeTask {
  id: string;
  title: string;
  description: string;
  section: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  progressPct: number;
  dueDate?: string;
  updatedAt: string;
}

export interface EmployeeCategory {
  id: string;
  name: string;
  description: string;
}

export interface EmployeeOnboardingConfig {
  companyName: string;
  logoUrl: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  guidelines: string[];
  policies: string[];
}

export interface EmployeeAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  categoryId: string;
  categoryName: string;
  allocatedSections: string[];
  assignedTasks: EmployeeTask[];
  onboarded: boolean;
  active: boolean;
  profile: {
    avatarUrl: string;
    thumbnailUrl: string;
    phone: string;
    designation: string;
    city: string;
    bio: string;
  };
  liveStatus: {
    currentSection: string;
    currentWork: string;
    lastHeartbeatAt: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface EmployeesStoreState {
  updatedAt: number;
  employees: EmployeeAccount[];
  categories: EmployeeCategory[];
  onboardingConfig: EmployeeOnboardingConfig;
}

export const DEFAULT_EMPLOYEE_CATEGORIES: EmployeeCategory[] = [
  { id: 'cat-verify', name: 'Order & Seller Verification', description: 'Verify orders and artisan onboarding.' },
  { id: 'cat-story', name: 'Making Story & Quality', description: 'Check craft quality and QR Making Stories.' },
  { id: 'cat-dispatch', name: 'Dispatch & Logistics', description: 'Coordinate Shiprocket pickups and deliveries.' },
  { id: 'cat-support', name: 'Customer Support', description: 'Handle buyer inquiries and ticket resolution.' },
];

export const DEFAULT_ONBOARDING_CONFIG: EmployeeOnboardingConfig = {
  companyName: 'KalaSetu',
  logoUrl: '/icons/icon-192.svg',
  welcomeTitle: 'Welcome to KalaSetu!',
  welcomeSubtitle:
    'You are part of Odisha’s trusted artisan & handloom marketplace team. Every order and craft story matters.',
  guidelines: [
    'Verify all artisan details, bank passbooks, and Making Story facts before approving listings.',
    'Always mark order status updates promptly so buyers and artisans stay informed in real time.',
    'Keep buyer and seller contact details strictly confidential and within KalaSetu operations.',
  ],
  policies: [
    'Zero tolerance for unverified or machine-made items listed as handmade.',
    'Respond to assigned support tickets and escalations within your shift SLA.',
    'Use only official company communication channels for customer & artisan outreach.',
  ],
};

const DEFAULT_STATE: EmployeesStoreState = {
  updatedAt: 0,
  employees: [],
  categories: DEFAULT_EMPLOYEE_CATEGORIES,
  onboardingConfig: DEFAULT_ONBOARDING_CONFIG,
};

let memState: EmployeesStoreState | null = null;

function getDiskPath(): string {
  return path.join(getDataDir(), 'employees.json');
}

function readDisk(): EmployeesStoreState | null {
  try {
    const filePath = getDiskPath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.employees)) {
      return {
        updatedAt: Number(parsed.updatedAt) || 1,
        employees: parsed.employees,
        categories: Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_EMPLOYEE_CATEGORIES,
        onboardingConfig: {
          ...DEFAULT_ONBOARDING_CONFIG,
          ...(parsed.onboardingConfig || {}),
        },
      };
    }
  } catch {
    // ignore
  }
  return null;
}

function writeDisk(state: EmployeesStoreState): void {
  try {
    const filePath = getDiskPath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

export function hashEmployeePassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyEmployeePassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function readEmployeesState(): Promise<EmployeesStoreState> {
  let best: EmployeesStoreState | null = memState;

  try {
    const [redisRaw, enc] = await Promise.all([
      redisGet(KEY).catch(() => null),
      readEncryptedStore<EmployeesStoreState>(ENC_ROW_ID).catch(() => null),
    ]);

    if (redisRaw) {
      try {
        const parsed = JSON.parse(redisRaw);
        if (parsed && Array.isArray(parsed.employees) && (!best || (parsed.updatedAt || 0) >= best.updatedAt)) {
          best = {
            ...DEFAULT_STATE,
            ...parsed,
            categories: parsed.categories?.length ? parsed.categories : DEFAULT_EMPLOYEE_CATEGORIES,
            onboardingConfig: { ...DEFAULT_ONBOARDING_CONFIG, ...(parsed.onboardingConfig || {}) },
          };
        }
      } catch {
        // ignore
      }
    }

    if (enc?.data && Array.isArray(enc.data.employees) && (!best || (enc.updatedAt || 0) >= best.updatedAt)) {
      best = {
        ...DEFAULT_STATE,
        ...enc.data,
        updatedAt: enc.updatedAt,
        categories: enc.data.categories?.length ? enc.data.categories : DEFAULT_EMPLOYEE_CATEGORIES,
        onboardingConfig: { ...DEFAULT_ONBOARDING_CONFIG, ...(enc.data.onboardingConfig || {}) },
      };
    }
  } catch {
    // ignore
  }

  const disk = readDisk();
  if (disk && (!best || disk.updatedAt > best.updatedAt)) best = disk;

  if (best) {
    memState = best;
    return best;
  }
  return { ...DEFAULT_STATE };
}

export async function writeEmployeesState(next: EmployeesStoreState): Promise<EmployeesStoreState> {
  const stamped: EmployeesStoreState = {
    ...next,
    updatedAt: Date.now(),
  };
  memState = stamped;
  writeDisk(stamped);
  await Promise.allSettled([
    redisSet(KEY, JSON.stringify(stamped), TTL_1_YEAR),
    writeEncryptedStore(ENC_ROW_ID, stamped, stamped.updatedAt),
  ]);
  return stamped;
}
