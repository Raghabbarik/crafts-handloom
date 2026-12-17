import os from 'os';
import path from 'path';

export function getDataDir(...segments: string[]): string {
  const base = process.env.VERCEL
    ? path.join(os.tmpdir(), 'kalasetu-data')
    : path.join(process.cwd(), '.kalasetu-data');
  return path.join(base, ...segments);
}
