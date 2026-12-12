import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDependencyLicenses } from "../check-npm-dependencies.mjs";

const 构造锁定包条目 = (版本, 许可证, 覆盖字段 = {}) => ({
  version: 版本, license: 许可证, resolved: `https://registry.npmjs.org/example/-/example-${版本}.tgz`,
  integrity: "sha512-" + Buffer.alloc(64, 1).toString("base64"), ...覆盖字段,
});
const lock = (packages = {}) => ({ lockfileVersion: 3, packages: { "": { name: "ad-hyperfast" }, ...packages } });
const release = (entry, name = "example") => ({
  name, version: entry.version, license: entry.license,
  dist: { tarball: entry.resolved, integrity: entry.integrity },
});
const registry = (...releases) => async (url, options) => {
  assert.equal(options.redirect, "error");
  const 地址 = new URL(url);
  assert.equal(地址.origin, "https://registry.npmjs.org");
  const [, encodedName, encodedVersion] = 地址.pathname.split("/");
  const entry = releases.find(({ name, version }) =>
    name === decodeURIComponent(encodedName) && version === decodeURIComponent(encodedVersion));
  return entry ? Response.json(entry) : new Response(null, { status: 404 });
};

test("同一依赖升级可沿用注册表核实的原许可证", async () => {
  const old = 构造锁定包条目("1.0.0", "LGPL-3.0-or-later");
  const next = 构造锁定包条目("1.1.0", "LGPL-3.0-or-later");
  const before = lock({ "node_modules/example": old });
  const after = lock({ "node_modules/example": next });
  assert.deepEqual(await checkDependencyLicenses(before, after, registry(release(old), release(next))), [
    { name: "example", version: "1.1.0", license: "LGPL-3.0-or-later" },
  ]);
});

test("历史例外需要主干确有许可证记录", async () => {
  const license = "LGPL-3.0-or-later";
  const old = 构造锁定包条目("1.0.0", undefined);
  const next = 构造锁定包条目("1.1.0", license);
  await assert.rejects(checkDependencyLicenses(
    lock({ "node_modules/example": old }),
    lock({ "node_modules/example": next }),
    registry({ ...release(old), license }, release(next)),
  ), /许可证需要人工核对/);
});

test("沿用历史例外时新版锁条目必须保留经核验的许可证", async () => {
  const license = "LGPL-3.0-or-later";
  const old = 构造锁定包条目("1.0.0", license);
  const next = 构造锁定包条目("1.1.0", undefined);
  await assert.rejects(checkDependencyLicenses(
    lock({ "node_modules/example": old }),
    lock({ "node_modules/example": next }),
    registry(release(old), { ...release(next), license }),
  ), /许可证需要人工核对/);
});

test("并行审计失败时中断在途核验并保留原始错误", async () => {
  const license = "LGPL-3.0-or-later";
  const old = 构造锁定包条目("1.0.0", license);
  const next = 构造锁定包条目("1.1.0", license);
  const broken = 构造锁定包条目("1.0.0", "MIT", {
    resolved: "https://registry.npmjs.org/broken/-/broken-1.0.0.tgz",
  });
  const fatal = new Error("主请求失败");
  const historicalStarted = Promise.withResolvers();
  let historicalAborted = false;
  const fetchRelease = registry(release(next));
  await assert.rejects(checkDependencyLicenses(
    lock({ "node_modules/example": old }),
    lock({ "node_modules/example": next, "node_modules/broken": broken }),
    async (url, options) => {
      if (url.endsWith("/broken/1.0.0")) {
        await historicalStarted.promise;
        throw fatal;
      }
      if (url.endsWith("/example/1.0.0")) {
        return new Promise((resolve, reject) => {
          options.signal.addEventListener("abort", () => {
            historicalAborted = true;
            reject(options.signal.reason);
          }, { once: true });
          historicalStarted.resolve();
        });
      }
      return fetchRelease(url, options);
    },
  ), error => error === fatal && historicalAborted);
});

test("历史发布不可核验时继续核对同包其他已审版本", async t => {
  const license = "LGPL-3.0-or-later";
  const unavailable = 构造锁定包条目("1.0.0", license);
  const trusted = 构造锁定包条目("1.0.1", license);
  const next = 构造锁定包条目("1.1.0", license);
  const before = lock({ "node_modules/example": unavailable, "node_modules/other/node_modules/example": trusted });
  const after = lock({ "node_modules/example": next });
  const warning = t.mock.method(console, "warn", () => {});
  assert.deepEqual(await checkDependencyLicenses(before, after, registry(release(trusted), release(next))), [
    { name: "example", version: "1.1.0", license },
  ]);
  assert.equal(warning.mock.callCount(), 1);
  await assert.rejects(checkDependencyLicenses(before, after, registry(release(next))), /许可证需要人工核对/);
});

test("并行核验同一精确版本时复用同一份注册表回执", async () => {
  const entry = 构造锁定包条目("1.0.0", "MIT");
  const fetchRelease = registry(release(entry));
  let requests = 0;
  const result = await checkDependencyLicenses(lock(), lock({
    "node_modules/example": entry,
    "node_modules/other/node_modules/example": entry,
  }), (...args) => {
    requests++;
    return fetchRelease(...args);
  });
  assert.equal(result.length, 2);
  assert.equal(requests, 1);
});

test("以注册表 SPDX 许可证核验新依赖，未变更的条目无需联网", async () => {
  const entry = 构造锁定包条目("1.0.0", undefined, {
    name: "@scope/example", resolved: "https://registry.npmjs.org/@scope/example/-/example-1.0.0.tgz",
  });
  const after = lock({ "node_modules/@scope/example": entry });
  const metadata = { ...release(entry, "@scope/example"), license: "MIT" };
  assert.deepEqual(await checkDependencyLicenses(lock(), after, registry(metadata)), [
    { name: "@scope/example", version: "1.0.0", license: "MIT" },
  ]);
  assert.deepEqual(await checkDependencyLicenses(after, after, registry()), []);
});

test("npm 安装别名不能将原实际包的许可证例外转给另一包", async () => {
  const license = "LGPL-3.0-or-later";
  const before = lock({ "node_modules/alias": 构造锁定包条目("1.0.0", license, { name: "example" }) });
  const entry = 构造锁定包条目("1.1.0", license, {
    name: "replacement", resolved: "https://registry.npmjs.org/replacement/-/replacement-1.1.0.tgz",
  });
  await assert.rejects(checkDependencyLicenses(
    before, lock({ "node_modules/alias": entry }), registry(release(entry, "replacement")),
  ), /replacement.*许可证需要人工核对/);
});

test("未声明或需人工确认的许可证及来源被拒绝", async () => {
  for (const license of [undefined, "UNLICENSED", "SEE LICENSE IN LICENSE", "LGPL-3.0-or-later"]) {
    const entry = 构造锁定包条目("1.0.0", undefined);
    await assert.rejects(checkDependencyLicenses(
      lock(), lock({ "node_modules/example": entry }), registry({ ...release(entry), license }),
    ), /许可证需要人工核对/);
  }
  for (const overrides of [
    { resolved: "file:../example" }, { integrity: null }, { link: true },
    { integrity: "sha512-YWJj" }, { integrity: "sha512-" + Buffer.alloc(63).toString("base64") },
  ]) {
    await assert.rejects(checkDependencyLicenses(lock(), lock({
      "node_modules/example": 构造锁定包条目("1.0.0", "MIT", overrides),
    }), registry()), /缺少可核验的 npm 发布来源/);
  }
});

test("更改已锁定的实际包名仍核验发布地址", async () => {
  const original = 构造锁定包条目("1.0.0", "MIT", { name: "example" });
  const before = lock({ "node_modules/example": original });
  const after = lock({ "node_modules/example": { ...original, name: "replacement" } });
  await assert.rejects(checkDependencyLicenses(before, after, registry()), /缺少可核验的 npm 发布来源/);
});

test("锁文件提交的许可证和摘要必须匹配精确发布版本", async () => {
  const published = release(构造锁定包条目("1.0.0", "LGPL-3.0-or-later"));
  const entry = 构造锁定包条目("1.0.0", "MIT");
  await assert.rejects(checkDependencyLicenses(
    lock(), lock({ "node_modules/example": entry }), registry(published),
  ), /锁定许可证与 npm 发布元数据不一致/);
  await assert.rejects(checkDependencyLicenses(lock(), lock({
    "node_modules/example": { ...entry, integrity: "sha512-" + Buffer.alloc(64, 2).toString("base64") },
  }), registry(published)), /锁定来源或摘要与 npm 发布元数据不一致/);
  await assert.rejects(checkDependencyLicenses(
    lock(), lock({ "node_modules/example": entry }), registry(),
  ), /无法读取 npm 发布元数据：HTTP 404/);
});
