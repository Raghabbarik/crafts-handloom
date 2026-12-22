import fs from 'fs';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { readEncryptedStore, writeEncryptedStore } from '@/lib/encrypted-store';
import { redisGet, redisSet } from '@/lib/redis';

const MEMORY_KEY = 'kalasetu:ai_agent_memory';
const ENC_ROW_ID = 'ai_agent_memory_enc';
const TTL_30_DAYS = 60 * 60 * 24 * 30;

export interface AiSnapshot {
  at: string;
  healthScore: number;
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  totalRequests: number;
  totalErrors: number;
  totalHalts: number;
  avgResponseMs: number;
}

export interface AiDecision {
  id: string;
  at: string;
  action: string;
  target: string;
  reason: string;
  outcome: 'MONITORING' | 'ACTION_REQUIRED' | 'RESOLVED';
}

export interface AiAgentMemory {
  updatedAt: number;
  baseline: {
    avgHealthScore: number;
    lastHealthScore: number;
    lastStatus: 'HEALTHY' | 'WARNING' | 'CRITICAL';
    checksCount: number;
    consecutiveBadChecks: number;
    consecutiveGoodChecks: number;
  };
  recentSnapshots: AiSnapshot[];
  decisions: AiDecision[];
  contextNotes: string[];
}

const DEFAULT_MEMORY: AiAgentMemory = {
  updatedAt: 0,
  baseline: {
    avgHealthScore: 100,
    lastHealthScore: 100,
    lastStatus: 'HEALTHY',
    checksCount: 0,
    consecutiveBadChecks: 0,
    consecutiveGoodChecks: 0,
  },
  recentSnapshots: [],
  decisions: [],
  contextNotes: [],
};

let memCache: AiAgentMemory | null = null;

function getDiskPath(): string {
  return path.join(getDataDir(), 'ai-agent-memory.json');
}

function readDisk(): AiAgentMemory | null {
  try {
    const filePath = getDiskPath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.baseline) {
      return { ...DEFAULT_MEMORY, ...parsed };
    }
  } catch {
    // ignore
  }
  return null;
}

function writeDisk(mem: AiAgentMemory): void {
  try {
    const filePath = getDiskPath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(mem, null, 2), 'utf8');
  } catch {
    // ignore on read-only serverless fs
  }
}

export async function readAiAgentMemory(): Promise<AiAgentMemory> {
  let best: AiAgentMemory | null = memCache;

  try {
    const [redisRaw, enc] = await Promise.all([
      redisGet(MEMORY_KEY).catch(() => null),
      readEncryptedStore<AiAgentMemory>(ENC_ROW_ID).catch(() => null),
    ]);

    if (redisRaw) {
      try {
        const parsed = JSON.parse(redisRaw);
        if (parsed && parsed.baseline && (!best || (parsed.updatedAt || 0) >= best.updatedAt)) {
          best = { ...DEFAULT_MEMORY, ...parsed };
        }
      } catch {
        // ignore
      }
    }

    if (enc?.data?.baseline && (!best || (enc.updatedAt || 0) >= best.updatedAt)) {
      best = { ...DEFAULT_MEMORY, ...enc.data, updatedAt: enc.updatedAt };
    }
  } catch {
    // ignore
  }

  const disk = readDisk();
  if (disk && (!best || disk.updatedAt > best.updatedAt)) {
    best = disk;
  }

  if (best) {
    memCache = best;
    return best;
  }

  return { ...DEFAULT_MEMORY };
}

export async function writeAiAgentMemory(next: AiAgentMemory): Promise<AiAgentMemory> {
  const stamped: AiAgentMemory = {
    ...next,
    updatedAt: Date.now(),
    recentSnapshots: next.recentSnapshots.slice(0, 20),
    decisions: next.decisions.slice(0, 15),
    contextNotes: next.contextNotes.slice(0, 12),
  };
  memCache = stamped;
  writeDisk(stamped);
  await Promise.allSettled([
    redisSet(MEMORY_KEY, JSON.stringify(stamped), TTL_30_DAYS),
    writeEncryptedStore(ENC_ROW_ID, stamped, stamped.updatedAt),
  ]);
  return stamped;
}

export async function recordAiCheckAndDecision(params: {
  snapshot: AiSnapshot;
  decision?: Omit<AiDecision, 'id' | 'at'> | null;
  contextNote?: string;
}): Promise<AiAgentMemory> {
  const prev = await readAiAgentMemory();
  const { snapshot, decision, contextNote } = params;

  const nextCount = prev.baseline.checksCount + 1;
  const avgHealthScore = Math.round(
    (prev.baseline.avgHealthScore * Math.min(prev.baseline.checksCount, 19) + snapshot.healthScore) /
      (Math.min(prev.baseline.checksCount, 19) + 1),
  );
  const isGood = snapshot.status === 'HEALTHY';

  const nextBaseline = {
    avgHealthScore,
    lastHealthScore: snapshot.healthScore,
    lastStatus: snapshot.status,
    checksCount: nextCount,
    consecutiveBadChecks: isGood ? 0 : prev.baseline.consecutiveBadChecks + 1,
    consecutiveGoodChecks: isGood ? prev.baseline.consecutiveGoodChecks + 1 : 0,
  };

  const nextDecisions = decision
    ? [
        {
          id: `dec-${Date.now()}`,
          at: new Date().toISOString(),
          ...decision,
        },
        ...prev.decisions,
      ]
    : prev.decisions;

  const nextNotes = contextNote
    ? [`[${new Date().toISOString().slice(11, 19)}] ${contextNote}`, ...prev.contextNotes]
    : prev.contextNotes;

  return writeAiAgentMemory({
    updatedAt: Date.now(),
    baseline: nextBaseline,
    recentSnapshots: [snapshot, ...prev.recentSnapshots],
    decisions: nextDecisions,
    contextNotes: nextNotes,
  });
}
