import { createHash } from 'node:crypto';
import { createWriteStream, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { getNativeVersion, getOtaVersion } from './ota-version.mjs';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const otaDir = path.join(distDir, 'ota');

const basePublicUrl = (process.env.OTA_PUBLIC_BASE_URL || 'https://hajirakhata.vercel.app').replace(/\/+$/, '');
const version = getOtaVersion(rootDir);
const minNativeVersion = getNativeVersion(rootDir);

function addDirectoryToZip(zipFolder, dirPath) {
  const entries = readdirSync(dirPath);
  for (const entry of entries) {
    if (entry === 'ota') continue;
    const fullPath = path.join(dirPath, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      addDirectoryToZip(zipFolder.folder(entry), fullPath);
    } else if (stat.isFile()) {
      zipFolder.file(entry, readFileSync(fullPath));
    }
  }
}

async function main() {
  const zip = new JSZip();
  addDirectoryToZip(zip, distDir);

  mkdirSync(otaDir, { recursive: true });
  const bundlePath = path.join(otaDir, 'bundle.zip');

  await new Promise((resolve, reject) => {
    zip
      .generateNodeStream({
        type: 'nodebuffer',
        streamFiles: false,
        compression: 'DEFLATE',
        compressionOptions: { level: 9 },
      })
      .pipe(createWriteStream(bundlePath))
      .on('finish', resolve)
      .on('error', reject);
  });

  const bundleBuffer = readFileSync(bundlePath);
  const bundleSize = bundleBuffer.length;
  const checksum = createHash('sha256').update(bundleBuffer).digest('hex');

  const manifest = {
    version,
    minNativeVersion,
    url: `${basePublicUrl}/ota/bundle.zip?v=${encodeURIComponent(version)}`,
    checksum,
    builtAt: new Date().toISOString(),
    size: bundleSize,
  };

  writeFileSync(path.join(otaDir, 'version.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`OTA bundle generated: version=${version}, size=${bundleSize} bytes, sha256=${checksum}`);
}

main().catch((err) => {
  console.error('Failed to generate OTA bundle:', err);
  process.exit(1);
});
