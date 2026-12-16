import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const deliveriesDir = path.join(root, 'deliveries');
const distDownloadsDir = path.join(root, 'dist', 'downloads');
const manifestPath = path.join(deliveriesDir, 'version.json');

if (!fs.existsSync(manifestPath)) {
  console.log('[stage-downloads] deliveries/version.json not found — skipping binary staging.');
  process.exit(0);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
fs.mkdirSync(distDownloadsDir, { recursive: true });

const copyIfExists = (sourceCandidates, destName) => {
  for (const candidate of sourceCandidates) {
    if (!candidate) continue;
    const abs = path.join(deliveriesDir, candidate);
    if (fs.existsSync(abs)) {
      const dest = path.join(distDownloadsDir, destName);
      fs.copyFileSync(abs, dest);
      const size = fs.statSync(dest).size;
      console.log(`[stage-downloads] staged ${destName} (${(size / (1024 * 1024)).toFixed(2)} MB) <- ${candidate}`);
      return true;
    }
  }
  console.warn(`[stage-downloads] missing source for ${destName}: tried ${sourceCandidates.filter(Boolean).join(', ')}`);
  return false;
};

const versionTag = String(manifest.version || '').replace(/[^a-zA-Z0-9._-]/g, '');
copyIfExists([manifest.apk?.fileName, 'FretGlow-Android.apk'], 'FretGlow-Android.apk');
copyIfExists([manifest.ipa?.fileName, 'FretGlow-iOS.ipa'], 'FretGlow-iOS.ipa');
if (versionTag) {
  copyIfExists([manifest.apk?.fileName, 'FretGlow-Android.apk'], `FretGlow-${versionTag}-Android.apk`);
  copyIfExists([manifest.ipa?.fileName, 'FretGlow-iOS.ipa'], `FretGlow-${versionTag}-iOS.ipa`);
}
fs.copyFileSync(manifestPath, path.join(distDownloadsDir, 'version.json'));
console.log(`[stage-downloads] staged version.json (${manifest.version || 'unknown'}) -> dist/downloads/`);
