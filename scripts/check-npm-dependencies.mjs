import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Keep explicit, conventional SPDX identifiers for dependencies new to this build.
// Existing dependencies may retain the same license already present on main.
const permissiveLicenses = new Set([
  "0BSD", "Apache-2.0", "BlueOak-1.0.0", "BSD-2-Clause", "BSD-3-Clause", "CC0-1.0", "ISC", "MIT", "Unlicense",
]);
const npmRegistry = "https://registry.npmjs.org";
const REGISTRY_CONCURRENCY = 6;

function readPackages(lock) {
  if (lock?.lockfileVersion !== 3 || !lock.packages?.[""]) {
    throw new Error("需要可核验的 npm v3 锁文件");
  }
  return lock.packages;
}

function publishedPackage(entry) {
  return /^https:\/\/registry\.npmjs\.org\/((?:@[a-z0-9._-]+\/)?[a-z0-9._-]+)\/-\/[a-z0-9._+-]+\.tgz$/iu
    .exec(entry.resolved ?? "")?.[1];
}

function hasSha512Integrity(integrity) {
  if (typeof integrity !== "string" || !/^sha512-[A-Za-z0-9+/]{86}==$/u.test(integrity)) return false;
  const payload = integrity.slice("sha512-".length);
  const digest = Buffer.from(payload, "base64");
  return digest.length === 64 && digest.toString("base64") === payload;
}

export async function checkDependencyLicenses(before, after, fetchVersion = globalThis.fetch) {
  const previous = readPackages(before);
  const updated = readPackages(after);
  const previousPackages = new Map();
  for (const [path, pkg] of Object.entries(previous)) {
    const name = path && publishedPackage(pkg);
    if (!name || (pkg.name && pkg.name !== name)) continue;
    if (!previousPackages.has(name)) previousPackages.set(name, []);
    previousPackages.get(name).push(pkg);
  }

  const versions = new Map();
  const audit = new AbortController();
  async function registryLicense(name, entry) {
    audit.signal.throwIfAborted();
    const version = entry.version;
    if (typeof version !== "string" || !/^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/u.test(version)) {
      throw new Error(`${name} 缺少精确的 npm 发布版本`);
    }
    const url = `${npmRegistry}/${encodeURIComponent(name)}/${encodeURIComponent(version)}`;
    if (!versions.has(url)) {
      versions.set(url, (async () => {
        const signal = AbortSignal.any([audit.signal, AbortSignal.timeout(10_000)]);
        const response = await fetchVersion(url, { redirect: "error", signal });
        if (!response.ok) throw new Error(`${name}@${version} 无法读取 npm 发布元数据：HTTP ${response.status}`);
        return response.json();
      })().catch(error => {
        versions.delete(url);
        throw error;
      }));
    }
    const receipt = await versions.get(url);
    if (receipt?.name !== name || receipt.version !== version ||
        receipt.dist?.tarball !== entry.resolved || receipt.dist?.integrity !== entry.integrity) {
      throw new Error(`${name}@${version} 的锁定来源或摘要与 npm 发布元数据不一致`);
    }
    return typeof receipt.license === "string" ? receipt.license : null;
  }

  const changes = [];
  for (const [path, pkg] of Object.entries(updated)) {
    if (!path) continue;
    const old = previous[path];
    if (old && ["name", "version", "license", "integrity", "resolved", "link"].every(key => old[key] === pkg[key])) {
      continue;
    }
    const name = publishedPackage(pkg);
    if (pkg.link || !name || (pkg.name && pkg.name !== name) || !hasSha512Integrity(pkg.integrity)) {
      throw new Error(`${path} 缺少可核验的 npm 发布来源或完整性摘要`);
    }
    changes.push({ name, pkg });
  }

  async function verifyChange({ name, pkg }) {
    const license = await registryLicense(name, pkg);
    if (pkg.license !== undefined && pkg.license !== license) {
      throw new Error(`${name}@${pkg.version} 的锁定许可证与 npm 发布元数据不一致`);
    }
    if (!permissiveLicenses.has(license)) {
      let retained = false;
      if (license && pkg.license === license) {
        for (const existing of previousPackages.get(name) ?? []) {
          if (existing.license !== license) continue;
          try {
            if (await registryLicense(name, existing) !== license) continue;
            retained = true;
            break;
          } catch {
            audit.signal.throwIfAborted();
            console.warn(`${name}@${existing.version} 的历史发布元数据不可核验`);
          }
        }
      }
      if (!retained) throw new Error(`${name}@${pkg.version} 的许可证需要人工核对：${license ?? "未声明"}`);
    }
    return { name, version: pkg.version, license };
  }

  const checked = [];
  for (let start = 0; start < changes.length; start += REGISTRY_CONCURRENCY) {
    const batch = changes.slice(start, start + REGISTRY_CONCURRENCY).map(verifyChange);
    try {
      checked.push(...await Promise.all(batch));
    } catch (error) {
      audit.abort(error);
      await Promise.allSettled(batch);
      throw error;
    }
  }
  return checked;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [baseLock, candidateLock] = process.argv.slice(2);
  const readLock = file => JSON.parse(readFileSync(file, "utf8"));
  const checked = await checkDependencyLicenses(readLock(baseLock), readLock(candidateLock));
  for (const { name, version, license } of checked) console.log(`${name}@${version} ${license}`);
  console.log(`依赖许可证与来源检查通过，共 ${checked.length} 项新增或变更条目。`);
}
