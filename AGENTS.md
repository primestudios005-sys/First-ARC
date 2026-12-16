# First Arc

First Arc helps people bring their own growth plan, see what to do today, record what they did, and review their progress. Design for students, job seekers, workers, and self-learners who mostly use phones.

## Product status

- [x] Email one-time code sign-in and mobile navigation.
- [x] Google sign-in shipped in PR #19 alongside email one-time code sign-in.
- [x] Tester feedback shipped in PR #20. The migration is `20261216100000_feedback.sql`. The daily Supabase Cron job `first-arc-feedback-retention` deletes feedback older than 12 months.
- [x] Goals, milestones, progress arcs, and activities with video links.
- [x] Today, check-ins, Week, and weekly reviews.
- [x] Streaks and a gentle way to adjust plans after missed days.
- [x] Optional reminders and account Settings.
- [x] Help for shipped features.
- [x] Welcome and replayable tour.
- [x] Install on phone.
- [x] Simple accountability partner.
- [x] Interface refresh part 1 is live. It covers the design system, light and dark themes, logo, and navigation.
- [x] Interface refresh part 2 is live. The public home page is at `/`, email-code sign-in is at `/sign-in`, and Home is the signed-in landing page. It shipped in PR #17.

## Password accounts

- Password accounts shipped in PR #21. The migration is `20261216120000_password_status.sql`.
- The project owner applied the Supabase Auth settings and email templates documented in the README.
- The app uses a shared password checklist and a typed 8-digit recovery code. Supabase recovery codes expire after 600 seconds and are verified when a new password is submitted.

## Signed-in Home

- Home opens after sign-in and combines the First Arc welcome with the weekly overview. Today remains the check-in screen and the installed app start page.
- Reuse Week’s planning calculation, Today’s schedule and the existing streak rules.

## Release plan

The planned First Arc release is complete.

Optional AI help is on hold. Payments, public feeds, chat, and leaderboards are outside scope.

Old planned totals can change when plans are edited because previous schedule versions are not stored. Recorded check-in dates and outcomes are preserved.

## Accountability partner

- A user connects with a friend using an invite code. They see each other's basic progress and send preset cheers.
- Codes use eight easy-to-read characters with no look-alikes. They are single use, expire after seven days, and can be cancelled.
- Connections are mutual. Each person can have up to five partners. Self-connections and duplicates are disallowed. Either person can remove the connection at any time, which stops access immediately.
- Partners may only ever see these progress fields: display name (or "Partner"), current streak, this week's counts (done, partly done, skipped, not checked in), and the date of the last check-in. Progress uses the owner's saved time zone. Goals, activities, notes, reviews, settings, and email addresses stay private.
- Cheers are limited to three per partner per day and use these presets only: "Keep going!", "Proud of you!", "You've got this!", "Great streak!", and "Nice work this week!". No free text, emails, or push notifications.
- This feature excludes chat, public profiles, user search, groups, leaderboards, sharing goal names, and AI.

## Stack and data

- Next.js App Router, TypeScript, Tailwind CSS, Supabase, and Vercel.
- Use row-level security and explicit grants for all application tables. Owner-only access is the default.
- Keep SQL migrations in `supabase/migrations` and document exactly how to apply them.
- The service worker never caches app pages, API calls, or user data.
- Keep secrets in environment variables. List configuration in `.env.example`. Browser code uses only Supabase's publishable key.
- Use the user's time zone for dates, streaks, and weeks. Store date-only values as dates.

## Design

- Mobile-first, minimal, and accessible. Use the light and dark CSS tokens in `app/globals.css` and Inter.
- Use `public/brand/first-arc.png` as the source artwork. The interface uses the corresponding light and dark SVGs. Keep the SVGs and install icons aligned with that artwork.
- Use thin borders, modest corner radii, 44px controls, and plain sentence-case wording.
- On phones, the bottom navigation shows Home, Today, Goals, Activities, Week, and Partners, with Help under Account. On desktop all seven links are in the header.

## Working rules

- Inspect existing features and preserve working behavior.
- Do one feature at a time. Verify the production build, explain how to test and apply migrations, then wait before starting the next feature.
- Aim for a new user to add a goal and activity and check in within five minutes. Review whether testers still check in after two weeks.
