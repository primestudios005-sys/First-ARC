# First Arc

First Arc currently supports email sign-in, goals, milestones, activities, Today, check-ins, and Week. The app uses Next.js, TypeScript, Tailwind CSS, and Supabase Auth.

## Set up Supabase

1. Create or open a Supabase project. In Authentication, enable the Email provider and allow new users to sign up.
2. Open Authentication → Email Templates. Edit both **Confirm sign up** and **Magic Link** and use this body in each:

   ```html
   <p>Your First Arc sign-in code is <strong>{{ .Token }}</strong>.</p>
   ```

3. Copy the project URL and publishable key from the project’s Connect dialog. Use the publishable key in the app. Keep secret and service-role keys out of browser code.
4. For testing with Supabase’s built-in email sender, use an address on the Supabase project team. Configure custom SMTP in Supabase to send to other addresses.

## Set up the Goals tables

In the same Supabase project, open **SQL Editor** and choose **New query**. Copy the entire file [supabase/migrations/20261214150000_goals.sql](supabase/migrations/20261214150000_goals.sql), paste it into the editor, and click **Run**. Run it once per project. It creates the `goals` and `milestones` tables and their access policies.

## Set up Activities

After the Goals migration is applied, open **SQL Editor → New query** in the same Supabase project. Paste the entire [Activities migration](supabase/migrations/20261214160000_activities.sql) and click **Run** once. In a fresh project, run the Goals migration first.

## Run and test

1. Install Node.js 22 or newer and pnpm. Run `pnpm install`.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
3. Run `pnpm dev` and open http://localhost:3000.
4. Enter your email, open the message, and enter the code in the app. Check that it opens **Today**. Refresh to check that the session persists, then use **Account** to sign out.

Run `pnpm build` to check the production build and `pnpm start` to serve it locally. The build can run without Supabase credentials. Set both environment variables before building a deployment that will send sign-in codes.

## Test goals

1. Sign in and select **Goals** in the bottom navigation. Select **Add goal**, enter a title, reason and target date, and save. Refresh and check that the goal stays in Active and the date stays the same.
2. Add a milestone, check it off, and refresh to check that it stays checked. Use **Edit goal** to update the reason or date.
3. Complete the goal and check the Completed filter. Archive it and check Archived. Select **Move to active**, then try **Delete**, **Cancel**, and finally **Delete permanently** on a throwaway goal.
4. Sign in as another user in a private window. Confirm the other user's goals and milestones never appear. Open `/goals` while signed out and check that it directs you to sign in.

## Test activities

1. Sign in, then select **Activities** in the bottom navigation. Select **Add activity** and try all four types. Leave Goal blank for a standalone activity.
2. Check each Habit repeat option. Add a video using an HTTPS URL, open it, and mark it watched. Try saving a blank title and a link beginning with `ftp://`.
3. Filter by type, goal, and status. Complete and archive an activity, restore it to Active, then try canceling and confirming deletion.
4. Use a second account to check that its Activities screen cannot see the first account's activities or offer its goals in the picker.

Run `pnpm lint` and `pnpm build`. To run the database test on a disposable database with both migrations applied, use `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/activities.sql`. The test rolls back its fixtures.

## Test Today

1. Sign in and confirm the app opens Today. In Activities, create an active task due yesterday, one due today, and one due tomorrow. Return to Today and check that only the first two appear, with the overdue item first.
2. Create a habit for the current weekday and another for a different weekday. Create a three-times-per-week habit and check its weekly target label.
3. Tap an activity on Today and check that Activities opens its edit form. Mark a test video watched in Activities and check that it disappears from Today.
4. Sign in as a second user. Confirm the first user’s activities are absent and a link copied from the first account does not open its editor.

Today uses the time zone of the device and the existing Activities migration. Run the schedule tests with `pnpm test` using Node.js 24.

## Set up check-ins

In the Supabase project used by the app, open **SQL Editor → New query**. After the Goals and Activities migrations, paste the entire [Check-ins migration](supabase/migrations/20261214170000_check_ins.sql) and click **Run** once.

## Test check-ins

1. On Today, choose **Done** for a task, add a note, and save. It should move to **Checked in today** and show as completed in Activities. Refresh, then undo and verify the task returns to its own Today section.
2. Mark a video **Partly done**, record what you learned, and change the same entry to **Done**. Verify it is watched in Activities. Undo and verify the watched flag is reversed.
3. Try **Skipped** on a habit and **Done** on a course. Both should remain active in Activities. Check the notes while signed in as the owner and confirm they are absent in a second account.

Run `pnpm test`, `pnpm lint`, and `pnpm build`. To test the database on a disposable project with all migrations applied, run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/check_ins.sql`. The test rolls back its fixtures.

## Test Week

1. Open **Week** from the bottom navigation. Check that the days run from Monday to Sunday in your device's time zone.
2. Plan a task under a goal and a standalone habit. Record Done, Partly done, and Skipped check-ins on Today and verify that Week keeps those outcomes separate under **By day** and **By goal**, including **No goal**.
3. Add a three-times-per-week habit. Check that it adds one weekly target of three and adds no planned day slots. A recorded check-in still counts on the date you recorded it.
4. Select **Previous week**, **Next week**, and **This week**. Edit, complete, or archive a test activity and confirm saved check-ins still count for their recorded dates.

Week uses the existing tables and needs no new migration. Planned totals are calculated from current activity dates, repeats, statuses, and goal links. The app has no past schedule or goal-link snapshots, so historical planned totals and goal attribution can change after edits. Deleting an activity still deletes its check-ins. Future fixed-day slots count as planned and are counted as missing only when their date arrives. Unrecorded flexible slots are included in the by-goal Not checked in count after the week ends. On the target card, Not checked in shows the number of target slots without an entry so far.

## Test streaks

- On Today, check in as Done or Partly done on an activity scheduled for today. The streak grows by at most one day. Skipped and unscheduled check-ins do not earn a streak day.
- Unscheduled days leave the streak intact. A scheduled day without a qualifying check-in breaks it after the local day ends. A flexible weekly habit can earn a day when checked in inside its date range. It has no fixed missed days.
- Change or undo a qualifying check-in and confirm the streak updates.

Streaks use the device's local date and existing activity schedules and check-ins. No migration is required. Because schedule versions are not stored, changes to dates or repeat rules can change a streak calculated for past days. Archived or completed recurring plans do not create new misses, while their existing check-ins can still earn days if they match the schedule.

## Set up Weekly Review

In the Supabase project used by the app, open **SQL Editor → New query**. Paste the entire [Weekly Review migration](supabase/migrations/20261214193000_weekly_reviews.sql) and click **Run** once.

## Test Weekly Review

1. Sign in, open **Week**, and find **Weekly review**. Answer any of the three prompts and choose **Save review**.
2. Refresh to check that the answers persist. Change an answer, save again, and check that the updated answer persists.
3. Open **Previous week** and save a different review. Return to **This week** and confirm that your original answers are still there.
4. Sign in as a second user and verify that the first user's review does not appear.

Run `pnpm test`, `pnpm lint`, and `pnpm build`. Run the database test on a disposable database after applying the migration with `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/weekly_reviews.sql`. The test rolls back its fixtures.

## Test adjusting a missed plan

1. Give a test task a due date before today, then open **Today → Want to adjust your plan? → Reschedule**. Pick a date on or after today and save. Check that the task leaves Overdue and its new due date appears in Activities.
2. For a daily or selected-day habit with an unchecked scheduled day in the last seven days, open **Reduce the plan** and keep fewer days. Weekly-target habits have no fixed missed days, but if the habit is overdue you can lower its target from the same control.
3. Use **Set aside** on a test activity. It moves to Archived in Activities and can be restored there. Review a saved check-in on Week to confirm the adjustment preserved it.

No migration is needed. Rescheduling a habit sets a new start date and keeps the repeat rule. If needed, its end date extends to the first eligible day. Plan edits can change historical schedule estimates, while saved check-in dates and outcomes stay intact.
