# First Arc

First Arc currently supports email sign-in, goals, milestones, activities, Today, check-ins, and Week. The app uses Next.js, TypeScript, Tailwind CSS, and Supabase Auth.

## Set up Supabase

1. Create or open a Supabase project. In Authentication, enable the Email provider and allow new users to sign up.
2. Open Authentication → Email Templates. Use the following code-only body for **Magic link or OTP**. For **Confirm sign up**, use the link template in [Configure password sign-in and email links](#configure-password-sign-in-and-email-links).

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
4. From the public home page, choose **Get started**, or open `/sign-in` directly. Enter your email, then enter the code from the message. Check that it opens **Today**. Refresh to check that the session persists, then use **Account → Sign out**.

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

## Set up email reminders

In the Supabase project that the preview uses, open **SQL Editor → New query** and run the entire [Email reminders migration](supabase/migrations/20261214203000_email_reminders.sql) once.

Open **Today → Email reminders** in the preview. Turn reminders on, choose a time, and save. Refresh to confirm the setting and time zone persist. Turn reminders off, save again, and refresh. Preview deployments save preferences and block email delivery. If preview and production use the same Supabase project, use a test account or turn reminders off after testing so the preference does not carry into production.

A fixed account time zone applies to Today, Week, and reminders. With device time selected, the app follows the device and reminders retain the zone saved in their preferences. When enabled, First Arc sends a general daily reminder to the verified sign-in address. It sends no goal titles, activity details, or notes. Delivery can occur during the two hours after the chosen time, with up to three attempts. A late reminder still belongs to its original local date, even if delivery crosses midnight. If the clock skips past that time during daylight saving, the first eligible run can send it.

### Enable production delivery

Set this up after the feature is deployed to production. The migration creates the tables and RPCs. It does not activate a scheduler.

1. Apply the migration to the production Supabase project if it differs from the preview project.
2. Verify a sending domain in [Resend](https://resend.com/docs/dashboard/domains/introduction) and create a sending API key. In Vercel, set `RESEND_API_KEY`, `EMAIL_REMINDER_FROM` (the verified sender), `EMAIL_REMINDER_APP_URL` (the HTTPS production origin), `SUPABASE_SERVICE_ROLE_KEY` (production project only), and `EMAIL_REMINDER_CRON_SECRET` (a long random value). Scope these to **Production**. Set `EMAIL_REMINDERS_ENABLED` to `true` for Production and redeploy so the server receives the variables.
3. In the production Supabase project, enable [Cron](https://supabase.com/docs/guides/cron), [pg_net](https://supabase.com/docs/guides/database/extensions/pg_net), and pgcrypto. The example assumes pgcrypto is installed in the `extensions` schema. In **SQL Editor**, store the production origin and the same random secret in [Vault](https://supabase.com/docs/guides/database/vault):

   ```sql
   select vault.create_secret('https://YOUR-PRODUCTION-HOST', 'first_arc_reminder_origin');
   select vault.create_secret('YOUR-RANDOM-SECRET', 'first_arc_reminder_signing_key');
   ```

4. In the same project, run the following SQL once. It sends a short-lived signature instead of putting the signing secret in the queued HTTP headers.

   ```sql
   select cron.schedule(
     'first-arc-email-reminders',
     '*/5 * * * *',
     $job$
     with settings as (
       select
         (select decrypted_secret from vault.decrypted_secrets where name = 'first_arc_reminder_origin') as origin,
         (select decrypted_secret from vault.decrypted_secrets where name = 'first_arc_reminder_signing_key') as secret,
         floor(extract(epoch from now()))::bigint::text as ts
     )
     select net.http_post(
       url := rtrim(origin, '/') || '/api/email-reminders',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'x-reminder-timestamp', ts,
         'x-reminder-signature', encode(extensions.hmac('first-arc-email-reminders:' || ts, secret, 'sha256'), 'hex')
       ),
       body := '{}'::jsonb,
       timeout_milliseconds := 55000
     )
     from settings
     where origin is not null and secret is not null;
     $job$
   );
   ```

5. Opt in from a production test account, choose an upcoming local time, and check that a single email arrives. Turn it off and save when you finish. The worker checks opt-in and the verified address again before sending, then records delivery. Retries reuse the same [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys).

To stop the scheduler, run `select cron.unschedule('first-arc-email-reminders');` and disable `EMAIL_REMINDERS_ENABLED` in Vercel before redeploying.

Run `pnpm test`, `pnpm lint`, and `pnpm build`. Run the rollback-only database test against a disposable database with the migration applied: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/email_reminders.sql`. The automated tests use a fake email provider.

## Set up and test Settings

Run [the Account Settings migration](supabase/migrations/20261215090000_account_settings.sql) once in the Supabase SQL Editor after the earlier migrations. Open **Account → Settings** to save a display name and time zone, manage reminders, or download a JSON export.

Use a disposable test account for deletion. Download its data, type **DELETE** in the confirmation form, and confirm that the account signs out and its data is gone. Account deletion removes the Supabase Auth user and cascades to its First Arc records. The export includes the user's account email and app data. It excludes provider credentials, internal delivery state, and auth tokens.

Run `pnpm test`, `pnpm lint`, and `pnpm build`. Run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/account_settings.sql` only in a disposable database with the migrations applied. The test rolls back its fixtures.

## Welcome and replayable tour

Apply [the Welcome and Tour migration](supabase/migrations/20261215100000_welcome_tour.sql) once after the earlier migrations. It is additive and can run before the app deployment. It enrolls accounts created after it runs. Existing accounts are left alone.

In the preview, sign in with a newly created test account. Work through the three welcome screens, add a goal and activity, and finish the tour to land on Today. With another new account, choose **Skip for now** and sign in again to confirm it stays skipped. With an existing account, verify Today opens directly. Use **Replay the tour** in Help and Settings on a phone and desktop. Try Back, Next, Skip, and keyboard Tab and Escape. Replay does not update your welcome status or planner data.

Run `pnpm test`, `pnpm lint`, and `pnpm build`. Run the rollback-only database tests on a disposable database with the migrations applied.

## Install First Arc on a phone

Use the **Install First Arc** section in Help. On Android, Chrome offers its own install prompt when available. On iPhone, open the site in Safari and add it to your Home Screen as a web app. The installed app opens Today and uses the same sign-in, sign-out, and session flow. You may need to sign in separately on iPhone.

Test from the HTTPS Vercel preview. Open the installed icon, sign in, close and reopen the app, then sign out. Check that the app opens without browser tabs and that sign-out survives reopening. With the app installed, turn off your connection and reload to see the offline message. First Arc needs an internet connection for your planner. The service worker never caches app pages, API calls, or user data.

The install manifest and viewport theme share `app/pwa/config.ts`. The icons in `public/icons` use the arc and arrow from the existing logo. No migration is needed.

## Accountability partner database

Run [the accountability partner migration](supabase/migrations/20261215120000_accountability_partners.sql) once after the earlier migrations, including Account Settings and Welcome and Tour. It can run before the Partners screen ships. Run the rollback-only integration test on a disposable database with all migrations applied.

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/accountability_partners.sql
```

Partner summaries use the owner's saved time zone, with UTC when no fixed zone has been saved. Weeks begin on Monday. The weekly summary counts missed fixed slots through the owner's local date. Flexible weekly targets have no fixed missed slots. Invites expire after seven days. Five failed guesses trigger a one-hour window limit, and the three-cheer daily limit per recipient resets at midnight UTC.

### Test Partners with two accounts

1. Open Partners in two separate browser profiles signed in with different test accounts. From the first account, create and copy an invite. Paste it in the second account and choose Connect.
2. Refresh Partners in the first account. Both accounts should see each other's summary and none of the private planner details. Try the used code again and check the message.
3. Send a preset cheer from one account and refresh Partners in the other. Send three cheers to that partner, then try a fourth to check the limit.
4. Choose Remove partner. Check that Keep partner leaves the connection in place. Confirm removal, then refresh on the other account and check that both summaries are gone.
5. Open the Partners help and replay the tour from Help. On a phone, check that every bottom navigation item fits.

The browser test uses Playwright with a fake Supabase session and mocked RPCs. Start a local build on port 3193 with `NEXT_PUBLIC_SUPABASE_URL=https://arc-fixture.test` and any nonempty fixture publishable key. Install Playwright and its Chromium browser in a scratch directory, set `PLAYWRIGHT_ROOT` to that directory, then run `node tests/partners.browser.mjs`.

## Tester feedback

Enable Supabase Cron (`pg_cron`) in **Integrations → Cron** if it is not already enabled. Run [the Feedback migration](supabase/migrations/20261216100000_feedback.sql) once after the earlier migrations, including Accountability Partners. The migration creates `first-arc-feedback-retention`, scheduled daily at 03:00 in the database's Cron time zone (UTC by default). Check it under **Integrations → Cron**. Each run removes feedback older than 12 months.

Open **Settings → Send feedback** or the Feedback section in Help. Submit a message and check that the form clears. In Supabase **Table Editor → feedback**, sort `created_at` newest first and read the category, message, page, and app version. Only contact a tester if `contact_permission` is true. Use the row's `user_id` to find the account in **Authentication → Users**. The feedback table does not copy the tester's email address.

Run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/feedback.sql` on a disposable database with the migrations applied.

## Configure password sign-in and email links

Apply `supabase/migrations/20261216120000_password_status.sql` after the earlier migrations. It lets the signed-in user check whether their account has a password. It returns a boolean.

In Supabase **Authentication → Sign In / Providers**, keep Email and Google enabled, allow new users to sign up, and turn **Confirm email** on. Set **Minimum password length** to **8** and require lowercase, uppercase, digits, and symbols. Keep **Secure password change** on. If **Require current password** is a separate setting, leave it off for typed-code recovery. Supabase can grant an OTP session that lacks the recovery exemption from the current-password check. Set **Email OTP length** to **8** and **Email OTP expiration** to **600 seconds**. For confirmation at the new address only, turn **Secure email change** off. Supabase still requires confirmation at the new address. Keep the email send interval at 60 seconds or longer.

In **Authentication → URL Configuration**, keep Site URL `https://first-arc.vercel.app/` and allow `/auth/email`, `/reset-password`, and the existing `/auth/callback` on production and the preview domain. The existing entries `https://first-arc.vercel.app/**` and `https://first-arc-git-*-primestudios005-sys.vercel.app/**` already cover those paths. For local testing, allow `http://localhost:3000/**` if needed.

In **Authentication → Emails → Templates**, use these bodies. Keep **Magic link or OTP** as the existing code-only message.

**Confirm sign up** — subject **Confirm your First Arc email**

```html
<h2>Confirm your First Arc email</h2>
<p><a href="{{ .RedirectTo }}#token_hash={{ .TokenHash }}&amp;type=signup">Confirm email</a></p>
<p>If you did not request this, you can ignore this email.</p>
```

**Reset password** — subject **Set your First Arc password**

```html
<h2>Set your First Arc password</h2>
<p>Your First Arc password reset code is <strong>{{ .Token }}</strong>.</p>
<p>Enter this 8-digit code at <a href="{{ .RedirectTo }}">First Arc’s password reset page</a> within 10 minutes. You can open the page on any browser or device.</p>
<p>If you did not ask to set or reset your password, you can ignore this email.</p>
```

**Change email address** — subject **Confirm your new First Arc email**

```html
<h2>Confirm your new First Arc email</h2>
<p><a href="{{ .RedirectTo }}#token_hash={{ .TokenHash }}&amp;type=email_change">Confirm new email</a></p>
<p>If you did not request this change, you can ignore this email.</p>
```

Test with a disposable account. Confirm a new password account, and use the same verified address with Google and an email code to check that it opens the same data. Request a reset on one device and enter the code on another. Opening the page alone does not verify or consume a code. Try a wrong password, resend cooldown, an expired or used code, a password reset for a passwordless account, email confirmation, other-session sign-out, and deletion. Automated browser tests mock Supabase and send no email.
