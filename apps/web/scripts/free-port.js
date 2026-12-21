const { execSync } = require('child_process');

const port = Number(process.argv[2] || 3200);
if (!Number.isInteger(port) || port <= 0) process.exit(0);

try {
  if (process.platform === 'win32') {
    const out = execSync(`netstat -ano -p tcp | findstr :${port}`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      if (!line.includes('LISTENING')) continue;
      const parts = line.trim().split(/\s+/);
      const localAddr = parts[1] || '';
      if (!localAddr.endsWith(`:${port}`)) continue;
      const pid = Number(parts[parts.length - 1]);
      if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
        pids.add(pid);
      }
    }
    for (const pid of pids) {
      try {
        execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
        console.log(`Freed port ${port} (stopped PID ${pid}).`);
      } catch {
        // already exited or insufficient permission
      }
    }
  }
} catch {
  // No process listening on this port
}
