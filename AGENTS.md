# First Arc

First Arc helps people bring their own growth plan, see what to do today, record what they did, and review their progress. Design for students, job seekers, workers, and self-learners who mostly use phones.

## Product status

- [x] Email one-time code sign-in and mobile navigation.
- [x] Goals, milestones, progress arcs, and activities with video links.
- [x] Today, check-ins, Week, and weekly reviews.
- [x] Streaks and a gentle way to adjust plans after missed days.
- [x] Optional reminders and account Settings.
- [x] Help for shipped features.
- [x] Welcome and replayable tour.

## Release order

1. Install on phone (current task).
2. Simple accountability partner. Keep private notes visible only to their author.
3. Interface design refresh (last).

Optional AI help is on hold. Payments, public feeds, chat, and leaderboards are outside scope.

Old planned totals can change when plans are edited because previous schedule versions are not stored. Recorded check-in dates and outcomes are preserved.

## Stack and data

- Next.js App Router, TypeScript, Tailwind CSS, Supabase, and Vercel.
- Use row-level security and explicit grants for all application tables. Owner-only access is the default.
- Keep SQL migrations in `supabase/migrations` and document exactly how to apply them.
- The service worker never caches app pages, API calls, or user data.
- Keep secrets in environment variables. List configuration in `.env.example`. Browser code uses only Supabase's publishable key.
- Use the user's time zone for dates, streaks, and weeks. Store date-only values as dates.

## Design

- Mobile-first, dark, and minimal. Background #0A0A0C, panels #131418, text #EEF0F3, silver #C9CDD3, crimson #B3121E.
- Use the existing logo in `public/brand`, sharp corners, large controls, readable contrast, and plain sentence-case wording.
- After the interface design refresh, update the app icon and theme colours to match.
- Bottom navigation is Today, Goals, Activities, Week, and Help.

## Working rules

- Inspect existing features and preserve working behavior.
- Do one feature at a time. Verify the production build, explain how to test and apply migrations, then wait before starting the next feature.
- Aim for a new user to add a goal and activity and check in within five minutes. Review whether testers still check in after two weeks.
