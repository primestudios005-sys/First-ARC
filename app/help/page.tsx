import type { Metadata } from "next";
import Link from "next/link";
import { LegalLinks } from "../legal-links";
import PlannerPage from "../planner-page";
import { InstallButton } from "../pwa/install";

export const metadata: Metadata = { title: "Help | First Arc" };

export default function HelpPage() {
  return (
    <PlannerPage current="/help">
      <h1 className="mb-5 text-3xl font-semibold">Help</h1>
      <div className="space-y-4">
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">How First Arc works</h2>
          <p>Set a goal, then plan activities that help you reach it. Open Today to see what’s due and check in. Use Week to compare your plan with what you did and think about what to change.</p>
          <p>New accounts can follow a short welcome guide. You can skip it and replay the navigation tour whenever you want.</p>
          <Link href="/tour" className="inline-flex min-h-11 items-center underline">Replay the tour</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Sign in</h2>
          <p>Sign in with Google, your email and password, or an email code. If you create a password account, confirm your email before signing in. You can resend confirmation from the check-your-email screen.</p>
          <p>Use Forgot password to request a link that lets you set a password, including on an account created with Google or an email code. Use the same verified email with any method to open your existing account.</p>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Today</h2>
          <p>Overdue shows active activities with a deadline that has passed, oldest deadline first. Due today shows what’s scheduled or due on your local date.</p>
          <p>Tap an activity to edit it. A habit with a weekly target appears each day as a reminder of that target.</p>
          <p>Choose Done, Partly done, or Skipped and save your check-in. Add a note if you want. For courses and videos, you can also record what you learned when you choose Done or Partly done.</p>
          <p>Use Checked in today to change or undo your entry. Done completes a task or marks a video watched. Undo reverses the change made by that check-in.</p>
          <p>A streak grows when you mark at least one activity scheduled for that day Done or Partly done. Unscheduled days are rest days, and today has until midnight to count. A flexible weekly habit can earn a day when you check in, but it never creates a missed day by itself.</p>
          <p>When a date has passed or a recent habit day was missed, open Want to adjust your plan? on Today. Pick a new date, keep fewer repeat days, lower a weekly target, or set an activity aside. Find set-aside activities under Archived. Your saved check-ins stay in place.</p>
          <Link href="/today" className="inline-flex min-h-11 items-center underline">Open today</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Goals</h2>
          <p>Add a goal, then add milestones to break it into smaller steps. The progress arc shows the share of milestones you’ve completed. Use the filters to find goals you completed or archived.</p>
          <Link href="/goals" className="inline-flex min-h-11 items-center underline">Open goals</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Activities</h2>
          <p>Choose Add activity and pick a task, habit, course, or video. Link it to a goal or leave it as a standalone activity.</p>
          <p>Habits can repeat daily, on chosen days, or a set number of times each week. Weeks start on Monday.</p>
          <p>For a video, paste the link, open it from its card, and mark it watched when you finish. Use the filters to find completed and archived activities.</p>
          <Link href="/activities" className="inline-flex min-h-11 items-center underline">Open activities</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Week</h2>
          <p>See planned activities and separate counts for Done, Partly done, Skipped, and Not checked in. Compare Monday to Sunday by day, or look at each goal and activities with no goal.</p>
          <p>Flexible habits have weekly targets instead of fixed days. Use Previous week to look back and This week to return. Earlier planned totals are estimates based on your current schedules, while check-ins keep their recorded dates and outcomes.</p>
          <p>Use Weekly review to reflect on the week you’re viewing. Answer any of the three prompts and select Save review. Your answers are private, and you can return to that week to edit them.</p>
          <Link href="/week" className="inline-flex min-h-11 items-center underline">Open week</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Dashboard</h2>
          <p>See what you’ve covered this week, how it relates to your goals, and what needs attention. Open Today when you want to check in.</p>
          <Link href="/dashboard" className="inline-flex min-h-11 items-center underline">Open Dashboard</Link>
        </section>
        <section id="partners" className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Partners</h2>
          <p>Create an invite code and share it with a friend, or enter a code they gave you. Each code works once and expires after seven days. You can cancel your own code or have up to five partners.</p>
          <p>Partners see your display name, current streak, four check-in counts for the week, and the date of your last check-in. Goals, activities, notes, reviews, settings, and email addresses stay private. Remove a partner to stop sharing progress on both sides.</p>
          <p>Choose a preset cheer and tap Send cheer. You can send three cheers to each partner per day. The limit resets at midnight UTC. Received cheers appear newest first in Partners.</p>
          <Link href="/partners" className="inline-flex min-h-11 items-center underline">Open partners</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Email reminders</h2>
          <p>Turn on a daily email to your sign-in address and choose a local time. A fixed account time zone also applies to reminders. Otherwise, reminders use the time zone saved in their own preferences. To stop reminders, clear the checkbox and save.</p>
          <Link href="/reminders" className="inline-flex min-h-11 items-center underline">Open email reminders</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Settings</h2>
          <p>In Account, check your sign-in methods, request a change to your email, or set or change a password. Your current email stays active until the change is confirmed. You can also manage your display name, time zone, and email reminders. A fixed account time zone applies to your planner. Download a JSON copy of your data from Your data. To permanently delete the account and its data, open Delete my account and type DELETE to confirm.</p>
          <Link href="/settings" className="inline-flex min-h-11 items-center underline">Open settings</Link>
        </section>
        <section className="space-y-2 rounded-sm border border-line bg-panel p-5">
          <h2 className="text-xl font-semibold">Install First Arc</h2>
          <p><strong>iPhone (Safari)</strong> Tap Share, then Add to Home Screen. If you see Open as Web App, turn it on and tap Add. Open First Arc from its icon. You may need to sign in again inside the app.</p>
          <p><strong>Android (Chrome)</strong> Use Install First Arc below if it appears. Otherwise, open Chrome’s menu, choose Install app or Add to Home screen, then follow the prompts.</p>
          <InstallButton />
        </section>
      </div>
      <section className="mt-4 space-y-2 rounded-sm border border-line bg-panel p-5">
        <h2 className="text-xl font-semibold">Feedback</h2>
        <p>Tell us what’s broken, what’s confusing, or what you’d like to see. Sign in to send a message and choose whether we can contact you.</p>
        <Link href="/feedback?from=help" className="inline-flex min-h-11 items-center underline">Send feedback</Link>
      </section>
      <nav aria-label="Legal" className="mt-5 flex flex-wrap gap-2"><LegalLinks /></nav>
    </PlannerPage>
  );
}
