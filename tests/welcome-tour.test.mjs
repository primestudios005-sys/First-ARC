import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { applyLocalOutcome, exitTour, nextOnboarding, outcomeUpdate } from "../app/onboarding/state.ts";

const fresh = { welcome: "pending", tour: "pending", empty: true };

test("only an enrolled, empty account with a pending welcome starts it", () => {
  equal(nextOnboarding(fresh), "welcome");
  equal(nextOnboarding(null), null);
  equal(nextOnboarding({ ...fresh, empty: false }), null);
});

test("skip exits both stages and finish opens the tour once", () => {
  deepEqual(outcomeUpdate("welcome", "skipped"), { welcome_status: "skipped", tour_status: "skipped" });
  equal(nextOnboarding(applyLocalOutcome(fresh, "welcome", "skipped")), null);
  const finished = applyLocalOutcome({ ...fresh, empty: false }, "welcome", "finished");
  equal(nextOnboarding(finished), "tour");
  equal(nextOnboarding(applyLocalOutcome(finished, "tour", "finished")), null);
  equal(nextOnboarding(applyLocalOutcome(finished, "tour", "skipped")), null);
});

test("replay exits to Today without recording either finish or skip", () => {
  const events = [];
  exitTour("finished", () => events.push("today"));
  exitTour("skipped", () => events.push("today"));
  exitTour("finished", () => events.push("unexpected"), (outcome) => events.push(outcome));
  deepEqual(events, ["today", "today", "finished"]);
});
