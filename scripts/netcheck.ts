/**
 * Pre-show network check, run on the show laptop:  npm run netcheck
 * - Lists the laptop's LAN addresses (what the QR code will use).
 * - Checks the show server answers on each LAN address (not just localhost).
 * - Reports the macOS firewall state.
 * - Prints a terminal QR for /check so each phone can confirm it can reach the laptop.
 */
import { execFileSync } from 'node:child_process';
import QR from 'qrcode';
import { lanAddresses } from '../server/network';

const port = Number(process.env.PORT ?? 3000);
const lan = lanAddresses();
let ok = true;

console.log('\n🔎  Questionable Behaviour network check\n');
if (!lan.length) {
  console.log('✗ No LAN IPv4 address. Connect the laptop to the show Wi-Fi.');
  process.exit(1);
}
console.log(`LAN address(es): ${lan.join(', ')}  (QR codes use ${lan[0]})`);

for (const ip of lan) {
  try {
    const res = await fetch(`http://${ip}:${port}/api/health`, { signal: AbortSignal.timeout(2000) });
    console.log(`${res.ok ? '✓' : '✗'} Server reachable at http://${ip}:${port}`);
    ok &&= res.ok;
  } catch {
    ok = false;
    console.log(`✗ Server NOT reachable at http://${ip}:${port} — is it running? (npm start / npm run show)`);
  }
}

if (process.platform === 'darwin') {
  try {
    const fw = execFileSync('/usr/libexec/ApplicationFirewall/socketfilterfw', ['--getglobalstate'], { encoding: 'utf8' }).trim();
    console.log(`ℹ macOS firewall: ${fw}`);
    if (/enabled/i.test(fw)) console.log('  If phones cannot connect, allow incoming connections for "node" when macOS asks.');
  } catch {
    /* not available */
  }
}

const checkUrl = `http://${lan[0]}:${port}/check`;
console.log(`\nOn EACH phone, scan this (or open ${checkUrl}).`);
console.log('It should say “All good”. The host panel lists every device with its latency.\n');
console.log(await QR.toString(checkUrl, { type: 'terminal', small: true }));
console.log(ok ? '✓ Laptop side looks good.\n' : '✗ Fix the issues above before the show.\n');
process.exit(ok ? 0 : 1);
