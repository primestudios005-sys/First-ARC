# First Arc

First Arc currently supports email sign-in, goals, milestones, and activities. The app uses Next.js, TypeScript, Tailwind CSS, and Supabase Auth.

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
4. Enter your email, open the message, and enter the code in the app. Check that it shows **You’re signed in** and your email address. Refresh to check that the session persists, then sign out.

Run `pnpm build` to check the production build and `pnpm start` to serve it locally. The build can run without Supabase credentials. Set both environment variables before building a deployment that will send sign-in codes.

## Test goals

1. Sign in and select **Open goals**. Select **Add goal**, enter a title, reason and target date, and save. Refresh and check that the goal stays in Active and the date stays the same.
2. Add a milestone, check it off, and refresh to check that it stays checked. Use **Edit goal** to update the reason or date.
3. Complete the goal and check the Completed filter. Archive it and check Archived. Select **Move to active**, then try **Delete**, **Cancel**, and finally **Delete permanently** on a throwaway goal.
4. Sign in as another user in a private window. Confirm the other user's goals and milestones never appear. Open `/goals` while signed out and check that it directs you to sign in.

## Test activities

1. Sign in, open Goals, then select **Activities** in the bottom navigation. Select **Add activity** and try all four types. Leave Goal blank for a standalone activity.
2. Check each Habit repeat option. Add a video using an HTTPS URL, open it, and mark it watched. Try saving a blank title and a link beginning with `ftp://`.
3. Filter by type, goal, and status. Complete and archive an activity, restore it to Active, then try canceling and confirming deletion.
4. Use a second account to check that its Activities screen cannot see the first account's activities or offer its goals in the picker.

Run `pnpm lint` and `pnpm build`. To run the database test on a disposable database with both migrations applied, use `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/activities.sql`. The test rolls back its fixtures.
