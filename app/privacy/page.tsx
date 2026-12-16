import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy | First Arc",
  description: "Learn what First Arc collects, what partners can see, and how to download or delete your data.",
};

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy">
    <section>
      <h2>What we collect</h2>
      <p>When you sign in, we use your email address. We save your display name and time zone when you set them. We also store the information you add to your planner, including goals, milestones, activities, check-ins, notes, what you learned, and weekly reviews.</p>
      <p>If you use reminders or Partners, we store your reminder preferences, invitations, partner connections, and cheers. We also keep records that help us deliver reminders and limit repeated invite attempts.</p>
      <p>First Arc’s app code does not include visitor analytics or advertising trackers. We do not sell personal data, show ads, or run public profiles.</p>
    </section>
    <section>
      <h2>How we use your information</h2>
      <p>We use your information to run your planner, sign you in, send sign-in codes, and show the limited progress summary described below to partners you connect with.</p>
      <p>If you turn on daily reminders, we send a general reminder to your verified sign-in email address. Reminder emails never include goal titles, activity details, or notes. You can turn reminders off in Settings.</p>
    </section>
    <section>
      <h2>Feedback</h2>
      <p>When you send feedback, we store your account ID, category, message, the page you came from, the app version, whether you allow us to contact you, and when you sent it. The form does not attach planner content. We use feedback to improve First Arc and may reply at your sign-in email if you allow it.</p>
      <p>A daily job deletes feedback once it is more than 12 months old. You can export your feedback from Settings. Deleting your account removes your feedback from the active database.</p>
    </section>
    <section>
      <h2>What partners can see</h2>
      <p>A connected partner can see your display name, or “Partner” if you haven’t set one, your current streak, this week’s counts for Done, Partly done, Skipped, and Not checked in, and the date of your last check-in. The summary uses your saved time zone, or UTC if you haven’t saved one. Partners can also send and receive preset cheers.</p>
      <p>Partners cannot see your goals, activities, private notes, weekly reviews, settings, or email address. Either person can remove the connection at any time. Removing it stops access to both people’s progress summaries.</p>
      <p>Database access controls limit each signed-in user to their own planner records.</p>
    </section>
    <section>
      <h2>Signing in</h2>
      <p>You can sign in with your email and password, Google, or a one-time code sent to your email address. Your browser sends passwords directly to Supabase Auth, which stores a password hash. First Arc’s servers do not receive or store the password itself.</p>
      <h3 className="mb-2 mt-4 font-semibold">Google sign-in</h3>
      <p>When you choose Continue with Google, Google shares your email address and name with Supabase Auth and may also provide your profile picture. First Arc uses the Google sign-in information to sign you in and create or identify your account. Supabase Auth may keep the link to your Google profile picture in its sign-in records, although First Arc does not display the picture or copy it into your planner. We do not receive your Google password or access your Gmail, Drive, or other Google account data.</p>
    </section>
    <section>
      <h2>Service providers</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>Supabase stores app data and handles authentication. It sends sign-in codes through Gmail’s email delivery service.</li>
        <li>Vercel hosts First Arc.</li>
        <li>Resend delivers optional daily reminder emails.</li>
        <li>Google provides the optional Google sign-in service.</li>
      </ul>
    </section>
    <section>
      <h2>Where your data is stored</h2>
      <p>Supabase stores your app data and Vercel hosts First Arc. They may process your data outside your country.</p>
    </section>
    <section>
      <h2>What stays on your device</h2>
      <p>Your browser stores your theme preference and the session that keeps you signed in. On supported devices, the service worker shows a simple offline message if a page can’t load. It does not cache app pages, API requests, or user data.</p>
    </section>
    <section>
      <h2>Download or delete your data</h2>
      <p>In Settings, you can download a JSON copy of your First Arc data or permanently delete your account. Deletion removes your sign-in account and the associated First Arc records, including your profile, goals, milestones, activities, check-ins, notes, weekly reviews, reminder preferences and delivery records, invitations, partner connections, and cheers.</p>
    </section>
    <section>
      <h2>How long we keep data</h2>
      <p>We keep your account data while your account is active. Deleting your account removes its data from the active database. If a Supabase backup was made before deletion, it may still contain that data. Supabase’s automatic backup availability and retention vary by plan.</p>
    </section>
    <section>
      <h2>Children</h2>
      <p>First Arc is not intended for children under 13.</p>
    </section>
    <section>
      <h2>Changes to this policy</h2>
      <p>When we change this policy, we’ll post the updated version here and update the date at the top.</p>
    </section>
  </LegalPage>;
}
