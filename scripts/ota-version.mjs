import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export function getOtaVersion(rootDir = process.cwd()) {
  if (process.env.OTA_VERSION && process.env.OTA_VERSION.trim()) {
    return process.env.OTA_VERSION.trim();
  }

  let baseVersion = '1.0.0';
  try {
    const pkg = JSON.parse(readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    if (pkg.version && pkg.version !== '0.0.0') {
      baseVersion = pkg.version;
    }
  } catch {
    // Fallback to default baseVersion
  }

  const vercelSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  if (vercelSha) {
    return `${baseVersion}-${vercelSha.slice(0, 7)}`;
  }

  try {
    const shortSha = execSync('git rev-parse --short HEAD', {
      cwd: rootDir,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    if (shortSha) {
      return `${baseVersion}-${shortSha}`;
    }
  } catch {
    // Git not available in build environment
  }

  return `${baseVersion}-${Date.now()}`;
}

export function getNativeVersion(rootDir = process.cwd()) {
  try {
    const gradle = readFileSync(path.join(rootDir, 'android/app/build.gradle'), 'utf8');
    const match = gradle.match(/versionName\s+["']([^"']+)["']/);
    if (match?.[1]) return match[1];
  } catch {
    // Ignore if android directory isn't present
  }
  return '1.0';
}
