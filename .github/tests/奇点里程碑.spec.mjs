import { expect, test } from "@playwright/test";

test("奇点里程碑按本级区间显示进度并正确排序未解锁条目", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    const 重复里程碑 = SingularityMilestone.darkMatterMult;
    const 排序设置 = player.celestials.laitela.singularitySorting;
    排序设置.sortResource = SINGULARITY_MILESTONE_SORT.PERCENT_COMPLETIONS;
    排序设置.showCompleted = COMPLETED_MILESTONES.IGNORED;
    排序设置.sortOrder = true;
    Currency.singularities.value = 0;
    const 排序结果 = SingularityMilestones.sortedForCompletions(false);
    const 有上限位置 = 排序结果.findIndex(条目 => Number.isFinite(条目.limit));
    const 无上限项在前 = 有上限位置 > 0 &&
      排序结果.slice(有上限位置).every(条目 => Number.isFinite(条目.limit));
    const 初始进度正确 = 重复里程碑.progressToNext === formatPercents(0);

    Currency.singularities.value = 重复里程碑.start;
    const 上一门槛 = 重复里程碑.previousGoal;
    const 下一门槛 = 重复里程碑.nextGoal;
    Currency.singularities.value = (上一门槛 + 下一门槛) / 2;
    const 本级进度正确 = 重复里程碑.progressToNext === formatPercents(0.5);

    const 一次性里程碑 = SingularityMilestones.all.find(条目 => 条目.isUnique && 条目.start > 1);
    Currency.singularities.value = 一次性里程碑.start / 2;
    const 首次进度正确 = 一次性里程碑.progressToNext === formatPercents(0.5);
    return { 无上限项在前, 初始进度正确, 本级进度正确, 首次进度正确 };
  });
  expect(结果).toEqual({ 无上限项在前: true, 初始进度正确: true, 本级进度正确: true, 首次进度正确: true });
});
