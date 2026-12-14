# First Arc

First Arc helps people bring their own growth plan, see what to do today, record what they did, and review their progress. Design for students, job seekers, workers, and self-learners who mostly use phones.

## Scope

### Phase 1

- Preserve Supabase email one-time code sign-in.
- Welcome helps a new user add their first goal and activity. Add a short tour that can be skipped and replayed.
- Goals have a title, reason, target date, and milestones. Users can add, edit, complete, archive, and delete them.
- Activities include tasks, repeating habits, courses, and videos. Link them to goals and support scheduled days, times, and deadlines. Users can paste a video link, open it, and mark it watched.
- Today shows due and overdue activities. Check-ins support done, partly done, or skipped, with an optional note. For study and video check-ins, ask for one thing learned.
- Week compares planned and done by day and by goal. Weeks start Monday. Show partly done separately from done.
- Each screen has a question-mark control explaining how to use it. Put the question mark after the label text. Keep the Help page current with shipped features. Empty states offer a next action and errors explain how to recover.

### Phase 2

- Count a streak day when at least one scheduled activity is done or partly done. Unscheduled days do not break streaks.
- Add a half-circle progress arc for each goal, a weekly review, and supportive ways to reschedule or reduce a plan after missed days.
- Add optional email reminders and settings for name, time zone, reminders, data export, and account deletion.

### Phase 3

- Invite a partner by code. Partners can see shared progress and send preset encouragement. Keep private notes visible only to their author.
- Add optional AI weekly task suggestions and learning questions, and make the app installable on a phone.

Payments, public feeds, chat, and leaderboards are outside scope.

## Stack and data

- Next.js App Router, TypeScript, Tailwind CSS, Supabase, and Vercel.
- Use row-level security and explicit grants for all application tables. Owner-only access is the default.
- Keep SQL migrations in `supabase/migrations` and document exactly how to apply them.
- Keep secrets in environment variables. List configuration in `.env.example`. Browser code uses only Supabase's publishable key.
- Use the user's time zone for dates, streaks, and weeks. Store date-only values as dates.

## Design

- Mobile-first, dark, and minimal. Background #0A0A0C, panels #131418, text #EEF0F3, silver #C9CDD3, crimson #B3121E.
- Use the existing logo in `public/brand`, sharp corners, large controls, readable contrast, and plain sentence-case wording.
- Bottom navigation is Today, Goals, Week, Help. Expose destinations as they ship.

## Working rules

- Inspect existing features and preserve working behavior.
- Do one feature at a time. Verify the production build, explain how to test and apply migrations, then wait before starting the next feature.
- Aim for a new user to add a goal and activity and check in within five minutes. Review whether testers still check in after two weeks.
