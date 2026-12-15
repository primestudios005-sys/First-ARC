import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Terms of Service | First Arc",
  description: "Read the terms for using First Arc, managing your account, and connecting with accountability partners.",
};

export default function TermsPage() {
  return <LegalPage title="Terms of Service">
    <section>
      <h2>Using First Arc</h2>
      <p>By using First Arc, you agree to these terms. You must be at least 13 years old and have permission from a parent or guardian if you need it to agree to these terms.</p>
      <p>First Arc is a personal growth tool. It does not provide professional advice.</p>
    </section>
    <section>
      <h2>Your account</h2>
      <p>Use an email address you control, keep your sign-in codes private, and take reasonable steps to protect access to your account. Contact us if you think someone else has accessed it.</p>
    </section>
    <section>
      <h2>Acceptable use</h2>
      <p>Use First Arc lawfully and respect other people’s rights. Do not harass others, try to access someone else’s account or private data, guess invite codes, or interfere with the service.</p>
    </section>
    <section>
      <h2>Your content</h2>
      <p>You own the content you add. You give First Arc limited permission to store, process, and display it as needed to run the service and provide the features you choose to use.</p>
    </section>
    <section>
      <h2>Accountability partners</h2>
      <p>Connecting with a partner lets both people see a limited progress summary and exchange preset cheers. Share invite codes only with people you want to connect with. You can remove a connection at any time, which stops access to both progress summaries.</p>
    </section>
    <section>
      <h2>Service availability and liability</h2>
      <p>First Arc is provided as is and may change or be discontinued. To the extent permitted by applicable law, we make no guarantees about availability or results and are not liable for indirect or consequential losses arising from use of the service. These terms do not limit rights or liability that cannot legally be excluded.</p>
    </section>
    <section>
      <h2>Ending your use</h2>
      <p>You can stop using First Arc or delete your account from Settings at any time. You can download your data before deleting your account. We may suspend or end access if you violate these terms or if we need to protect other users or the service.</p>
    </section>
    <section>
      <h2>Changes to these terms</h2>
      <p>When we change these terms, we’ll post the updated version here and update the date at the top. If you continue using First Arc after the changes take effect, the updated terms apply.</p>
    </section>
  </LegalPage>;
}
