import os from 'node:os';

/** LAN IPv4 addresses, private ranges first, so the QR code never points at localhost. */
export function lanAddresses(): string[] {
  const override = process.env.PUBLIC_HOST?.trim();
  if (override) return [override];
  const out: { addr: string; score: number }[] = [];
  for (const [name, infos] of Object.entries(os.networkInterfaces())) {
    for (const info of infos ?? []) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const a = info.address;
      if (a.startsWith('169.254.')) continue; // link-local
      let score = 0;
      if (/^192\.168\./.test(a)) score += 3;
      else if (/^10\./.test(a)) score += 2;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(a)) score += 1;
      if (/^(en0|en1|wlan|wl|eth)/.test(name)) score += 1;
      if (/^(utun|bridge|vmnet|docker|veth)/.test(name)) score -= 5;
      out.push({ addr: a, score });
    }
  }
  return out.sort((x, y) => y.score - x.score).map((x) => x.addr);
}
