import { deepEqual, equal, match } from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GoalProgress, milestoneProgress } from "../app/goals/goal-progress.ts";

const milestones = (...values) => values.map((completed) => ({ completed }));
const render = (status, items) => renderToStaticMarkup(createElement(GoalProgress, {
  goal: { title: "Learn to swim", status, milestones: items },
}));

test("empty milestone lists have no percentage or progressbar", () => {
  deepEqual(milestoneProgress([]), { completed: 0, total: 0, percentage: null });
  for (const status of ["active", "completed", "archived"]) {
    const markup = render(status, []);
    match(markup, /No milestones yet/);
    equal(markup.includes('role="progressbar"'), false);
    equal(markup.includes("0%"), false);
  }
});

test("zero, partial, and full progress use the actual milestone counts", () => {
  deepEqual(milestoneProgress(milestones(false)), { completed: 0, total: 1, percentage: 0 });
  deepEqual(milestoneProgress(milestones(true, false, false, false)), { completed: 1, total: 4, percentage: 25 });
  deepEqual(milestoneProgress(milestones(true, true)), { completed: 2, total: 2, percentage: 100 });
});

test("the card renders the same partial arc for active, completed, and archived goals", () => {
  const cases = ["active", "completed", "archived"].map((status) => render(status, milestones(true, false, false, false)));
  equal(new Set(cases).size, 1);
  const [markup] = cases;
  match(markup, /role="progressbar"/);
  match(markup, /aria-label="Milestone progress for Learn to swim"/);
  match(markup, /aria-valuenow="25"/);
  match(markup, /aria-valuetext="25%, 1 of 4 milestones complete"/);
  match(markup, /stroke-dasharray="35\.8\d+ 100"/);
  match(markup, />25%<\/span>/);
});

test("renders an empty arc for unchecked milestones and a full arc for completed milestones", () => {
  const zero = render("active", milestones(false));
  match(zero, /aria-valuenow="0"/);
  equal(zero.includes('stroke-dasharray'), false);
  match(zero, />0%<\/span>/);
  const full = render("archived", milestones(true, true));
  match(full, /aria-valuenow="100"/);
  equal([...full.matchAll(/stroke-dasharray="100 100"/g)].length, 2);
  match(full, />100%<\/span>/);
});

test("rounding never makes a partially completed goal appear empty or full", () => {
  const many = Array.from({ length: 200 }, () => ({ completed: true }));
  many.push({ completed: false });
  match(render("completed", many), />&gt;99%<\/span>/);
  match(render("active", many.map(({ completed }) => ({ completed: !completed }))), />&lt;1%<\/span>/);
});
