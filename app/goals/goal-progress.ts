import { createElement } from "react";

type Milestone = { completed: boolean };
type ProgressGoal = { title: string; milestones: readonly Milestone[] };

export function milestoneProgress(milestones: readonly Milestone[]) {
  const total = milestones.length;
  const completed = milestones.filter((milestone) => milestone.completed).length;
  return { completed, total, percentage: total ? (completed / total) * 100 : null };
}

function percentageLabel(percentage: number) {
  if (percentage > 0 && percentage < 1) return "<1%";
  if (percentage > 99 && percentage < 100) return ">99%";
  return `${Math.round(percentage)}%`;
}


export function GoalProgress({ goal }: { goal: ProgressGoal }) {
  const { completed, total, percentage } = milestoneProgress(goal.milestones);
  if (percentage === null) {
    return createElement("p", { className: "shrink-0 text-sm text-muted" }, "No milestones yet");
  }

  const label = percentageLabel(percentage);
  const caption = `${completed} of ${total} ${total === 1 ? "milestone" : "milestones"}`;
  const segments = [
    { curve: "M 8 54 A 46 46 0 0 1 77 14.16", weight: 120 },
    { curve: "M 82.32 17.75 A 46 46 0 0 1 100 54", weight: 52 },
  ];
  const filled = percentage * 1.72;
  let prior = 0;
  const curves = segments.flatMap(({ curve, weight }) => {
    const fill = Math.max(0, Math.min(100, (filled - prior) * 100 / weight));
    prior += weight;
    return [
      createElement("path", { key: curve, d: curve, stroke: "var(--arc-silver)", strokeWidth: 7 }),
      fill > 0 ? createElement("path", {
        key: curve + "-filled", d: curve, pathLength: 100, stroke: "var(--arc-fill)", strokeWidth: 7,
        strokeDasharray: `${fill} 100`,
      }) : null,
    ];
  });
  const arc = createElement("svg", { "aria-hidden": true, viewBox: "0 0 108 56", className: "absolute inset-0 size-full", fill: "none" }, ...curves);
  const value = createElement("span", { className: "absolute inset-x-0 bottom-0.5 text-xl font-semibold tabular-nums" }, label);
  const meter = createElement("div", {
    className: "relative aspect-[2/1]",
    role: "progressbar",
    "aria-label": `Milestone progress for ${goal.title}`,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": percentage,
    "aria-valuetext": `${label}, ${caption} complete`,
  }, arc, value);
  const count = createElement("p", { "aria-hidden": true, className: "mt-1 text-xs text-muted" }, caption);

  return createElement("div", { className: "w-24 shrink-0 text-center sm:w-28" }, meter, count);
}
