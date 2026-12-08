/**
 * Phase 3.1: HTTPS for Back Chat's microphone (browsers — iOS Safari above all —
 * only allow microphone access on secure pages, and plain http://192.168.x.x is
 * not one).
 *
 * On first start the server makes its own tiny certificate authority
 * ("BFQOTY 26 Show Laptop", data/tls/ca.crt, valid 2 years) with the system
 * `openssl`, then a server certificate for localhost and every current LAN
 * address, signed by that CA. If the laptop's IP changes the server
 * certificate is re-issued automatically (the CA stays the same, so devices
 * that trust it keep working).
 *
 * Each iPhone/iPad trusts the CA once (docs/15-phase-3-1.md → "Microphone setup"):
 * open http://<laptop-ip>:3000/ca → install the profile → Settings → General →
 * About → Certificate Trust Settings → switch it on.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface TlsFiles {
  key: Buffer;
  cert: Buffer;
  caPath: string;
}

const run = (args: string[], cwd: string) => execFileSync('openssl', args, { cwd, stdio: 'pipe' });

export function ensureTls(dataDir: string, lanIps: string[]): TlsFiles | null {
  const dir = path.join(dataDir, 'tls');
  try {
    fs.mkdirSync(dir, { recursive: true });
    const ca = path.join(dir, 'ca.crt');
    const caKey = path.join(dir, 'ca.key');
    if (!fs.existsSync(ca) || !fs.existsSync(caKey)) {
      run(['genrsa', '-out', 'ca.key', '2048'], dir);
      run(['req', '-x509', '-new', '-key', 'ca.key', '-sha256', '-days', '730', '-subj', '/CN=BFQOTY 26 Show Laptop/O=The Big Fam Quiz', '-out', 'ca.crt'], dir);
      fs.rmSync(path.join(dir, 'server.crt'), { force: true });
    }
    const host = os.hostname().replace(/\.local$/, '');
    const names = ['localhost', `${host}.local`];
    const ips = ['127.0.0.1', ...lanIps];
    const san = [...names.map((n) => `DNS:${n}`), ...ips.map((ip) => `IP:${ip}`)].join(',');
    const sanFile = path.join(dir, 'san.txt');
    const serverCrt = path.join(dir, 'server.crt');
    if (!fs.existsSync(serverCrt) || !fs.existsSync(path.join(dir, 'server.key')) || (fs.existsSync(sanFile) ? fs.readFileSync(sanFile, 'utf8') : '') !== san) {
      run(['genrsa', '-out', 'server.key', '2048'], dir);
      run(['req', '-new', '-key', 'server.key', '-subj', '/CN=BFQOTY 26 show server', '-out', 'server.csr'], dir);
      // iOS needs serverAuth EKU + SAN, and certificates valid for at most 825 days.
      fs.writeFileSync(path.join(dir, 'ext.cnf'), `basicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=${san}\n`);
      run(['x509', '-req', '-in', 'server.csr', '-CA', 'ca.crt', '-CAkey', 'ca.key', '-CAcreateserial', '-out', 'server.crt', '-days', '397', '-sha256', '-extfile', 'ext.cnf'], dir);
      fs.writeFileSync(sanFile, san);
    }
    return { key: fs.readFileSync(path.join(dir, 'server.key')), cert: fs.readFileSync(serverCrt), caPath: ca };
  } catch (e) {
    console.warn(`[https] could not prepare certificates (${e instanceof Error ? e.message.split('\n')[0] : e}) — microphones won't work on phones`);
    return null;
  }
}
