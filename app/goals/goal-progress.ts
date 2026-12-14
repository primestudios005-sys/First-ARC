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

const arcMask = "radial-gradient(ellipse 50% 100% at 50% 100%, transparent 73%, black 75% 98%, transparent 100%)";

export function GoalProgress({ goal }: { goal: ProgressGoal }) {
  const { completed, total, percentage } = milestoneProgress(goal.milestones);
  if (percentage === null) {
    return createElement("p", { className: "shrink-0 text-sm text-silver" }, "No milestones yet");
  }

  const label = percentageLabel(percentage);
  const caption = `${completed} of ${total} ${total === 1 ? "milestone" : "milestones"}`;
  const sweep = `${(completed / total) * 180}deg`;

  const arc = createElement("div", {
    "aria-hidden": true,
    className: "absolute inset-0",
    style: {
      backgroundImage: `conic-gradient(from 270deg at 50% 100%, var(--color-crimson) 0deg ${sweep}, color-mix(in oklab, var(--color-silver) 35%, transparent) ${sweep} 180deg, transparent 180deg)`,
      maskImage: arcMask,
      WebkitMaskImage: arcMask,
    },
  });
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
  const count = createElement("p", { "aria-hidden": true, className: "mt-1 text-xs text-silver" }, caption);

  return createElement("div", { className: "w-24 shrink-0 text-center sm:w-28" }, meter, count);
}
