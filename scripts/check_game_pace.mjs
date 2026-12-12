#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const speed = fs.readFileSync(path.join(ROOT, "src/core/speed-config.js"), "utf8");
const options = fs.readFileSync(
  path.join(ROOT, "src/components/tabs/options-gameplay/OptionsGameplayTab.js"),
  "utf8",
);
const tutorial = JSON.parse(fs.readFileSync(
  path.join(ROOT, "src/core/oreki-tutorial-data.json"), "utf8",
));
const tutorialText = JSON.stringify(tutorial);
const tutorialGenerated = fs.readFileSync(
  path.join(ROOT, "src/core/oreki-tutorial-data.gen.js"), "utf8",
);
const tutorialStage = fs.readFileSync(path.join(ROOT, "src/core/oreki-tutorial.js"), "utf8");
const game = fs.readFileSync(path.join(ROOT, "src/game.js"), "utf8");
const eternity = fs.readFileSync(
  path.join(ROOT, "src/core/oreki-eternity-automation.js"),
  "utf8",
);
const reality = fs.readFileSync(path.join(ROOT, "src/core/reality.js"), "utf8");
const normalChallenges = fs.readFileSync(
  path.join(ROOT, "src/core/normal-challenges.js"),
  "utf8",
);

assert.match(speed, /export const GAME_SPEED_DEFAULT = 50;/);
assert.match(speed, /export const GAME_SPEED_POST_BREAK = 21;/);
assert.match(speed, /export const GAME_SPEED_POST_ETERNITY = 40;/);
assert.match(speed, /export const GAME_SPEED_ACTIVE_EC2 = 160;/);
assert.match(speed, /export const GAME_SPEED_LATER_EC2 = 320;/);
assert.match(speed, /export const GAME_SPEED_POST_EC2 = 24;/);
assert.match(speed, /export const GAME_SPEED_POST_REALITY = 3000;/);
assert.match(speed, /export const GAME_SPEED_MAX = 100000;/);
assert.match(speed, /let dynamicEnabled = readStoredFlag\(DYNAMIC_KEY, true\);/);
assert.match(speed, /tickProgressionSpeed\(\)/);
assert.match(speed, /progressionStageForPlayer\(p\)/);
assert.match(options, /speedPresets: \[1, 10, 100, 1000, 3000, 10000, 100000\]/);
assert.match(options, /首次永恒后 \$\{GAME_SPEED_POST_ETERNITY\}×，首次现实前运行永恒挑战 2 时，前两次 \$\{GAME_SPEED_ACTIVE_EC2\}×，随后三次 \$\{GAME_SPEED_LATER_EC2\}×，永恒挑战 2 完成五次后 \$\{GAME_SPEED_POST_EC2\}×/);
assert.match(
  reality,
  /const simCount = \(multiversalSim \+ 1\) \* \(amplifiedSim \+ 1\) \+ player\.partSimulatedReality - 1;/,
);
assert.doesNotMatch(reality, /player\.partSimulatedReality - 1 \+ 4;/);
assert.match(eternity, /const TT_REWARD_MULTIPLIER = 1;/);
assert.equal(tutorialText.includes("默认 10000×"), false);
assert.equal(tutorialText.includes("默认 3000×"), false);
const generatedJson = tutorialGenerated.slice(tutorialGenerated.indexOf("{"), tutorialGenerated.lastIndexOf("}") + 1);
const generatedTutorial = JSON.parse(generatedJson);
const stageSpeeds = ["DEFAULT", "POST_BREAK", "POST_ETERNITY", "ACTIVE_EC2", "LATER_EC2", "POST_EC2", "POST_REALITY"].map(stage =>
  Number(speed.match(new RegExp("GAME_SPEED_" + stage + " = (\\d+);"))?.[1]));
for (const content of [tutorial, generatedTutorial]) {
  const prologue = content.chapters.find(chapter => chapter.id === "ch00");
  assert.ok(prologue, "缺少序言");
  assert.doesNotMatch(JSON.stringify(prologue), /(?:\d+\s*×|倍率可调区间|倍率保存位置|新档阶段速度)/u);
  const appendix = content.appendices.find(item => item.id === "apx_changes");
  assert.ok(appendix, "缺少附录 F 变更清单");
  const speedRows = appendix.body.split("\n").filter(line => line.startsWith("| 游戏速度 |"));
  assert.equal(speedRows.length, 1, "附录 F 必须有唯一游戏速度行");
  const claims = [...speedRows[0].matchAll(/(\d+)\s*×/gu)].map(claim => Number(claim[1]));
  assert.deepEqual(claims.slice(0, stageSpeeds.length), stageSpeeds, "附录 F 的阶段倍率必须与实际默认值一致");
  assert.deepEqual(claims.slice(stageSpeeds.length), [1, 100000], "附录 F 的可调倍率范围必须准确");
}
assert.doesNotMatch(tutorialStage, /(?:\d+\s*×\s*\/){2,}\s*\d+\s*×/u);
assert.match(tutorialStage, /阶段速度见附录 F/u);
assert.match(eternity, /get eternityResetActive\(\)/);
assert.equal((eternity.match(/get eternityResetActive\(\)/g) || []).length, 1);
assert.match(eternity, /tickEternity\(\) \{[\s\S]*?if \(!this\.eternityResetActive\) return false;/);
assert.match(eternity, /if \(EternityChallenge\.isRunning\) \{[\s\S]*?challenge\.canBeCompleted/);
assert.match(eternity, /tryEternityChallenge8Purchases\(\)/);
assert.match(eternity, /InfinityDimensions\.buyMax\(\)/);
assert.match(eternity, /ReplicantiUpgrade\.chance/);
assert.doesNotMatch(eternity, /ReplicantiUpgrade\.(?:chance|interval|galaxies)\.autobuyerTick\(\)/);
assert.match(normalChallenges, /export function c11MatterGrowthPower\(/);
assert.match(normalChallenges, /const divisor = infinityChallengeRunning \? factor : factor \* Math\.sqrt\(factor\);/);
assert.match(normalChallenges, /return diff \/ divisor \/ 20;/);
assert.match(normalChallenges, /c11MatterGrowthPower\(diff\)/);
assert.doesNotMatch(normalChallenges, /diff \/ getGlobalSpeedFactor\(\) \/ 20/);
assert.equal(fs.existsSync(path.join(ROOT, "src/core/oreki-instant-challenges.js")), false);
assert.doesNotMatch(game, /tryInstantCompleteChallenges|oreki-instant-challenges/);
assert.equal(tutorialText.includes("阶段速度"), true);
const obsoleteChallengeCompletion = /(?:进入|点进去).{0,2}(?:即|就)完成|瞬时完成|一口气补满|下一帧.{0,8}(?:结算|发奖|完成)|各点一次|点一遍|这一个动作|白拿|至少给它一帧时间再退出|补满并结算/;
assert.doesNotMatch(tutorialText, obsoleteChallengeCompletion);
assert.doesNotMatch(tutorialGenerated, obsoleteChallengeCompletion);
assert.equal(tutorialText.includes("32 格全部点亮即完成"), false);
assert.equal(tutorialText.includes("31 格点亮（33 除外）"), false);
assert.equal(tutorialText.includes("第 24 条因本作禁用新闻栏而暂不可正常取得"), true);
assert.equal(tutorialText.includes("第 33 条也因商店移除而不可正常取得"), true);

console.log("PASS  Web 阶段倍率、现实模拟次数与时间之理收益契约");
