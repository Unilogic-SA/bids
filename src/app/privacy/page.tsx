import { PublicArticle } from "@/components/public-article"
import { pageMetadata } from "@/lib/seo"
const title = "Privacy and analytics"
const description =
  "What OpenBids uses to provide account, workspace and public tender discovery features."
export const metadata = pageMetadata(title, description, "/privacy")
export default function Page() {
  return (
    <PublicArticle title={title} description={description} path="/privacy">
      <section>
        <h2>Accounts and workspaces</h2>
        <p>
          OpenBids is operated by Unilogic (Pty) Ltd. Account details, authentication information,
          saved tenders, preparation checklists, bid stages and workspace memberships are used to
          provide the service. Workspace invitations use the invited email address and include
          information about the workspace and inviter.
        </p>
        <p>
          Workspace information is shared with the members of that workspace. It is not part of the
          public tender directory. Consider what you include in a shared checklist and who has
          access to your workspace.
        </p>
        <p>
          Files you add to a bid are stored privately. Members of that workspace can open, rename and
          delete them. Deleting a file, or its bid, deletes it from our storage.
        </p>
      </section>
      <section>
        <h2>Services you request</h2>
        <p>
          When you ask us to draft a tender or check your compliance, we keep your answers, the
          messages between us, the documents you send and any quotes with that request. Only you and
          the OpenBids team can open them; other members of your workspace cannot. We use them to do
          the work you asked for. We email you when there is something new, without including what
          was written.
        </p>
      </section>
      <section>
        <h2>Service providers</h2>
        <p>
          OpenBids uses Vercel for hosting, Supabase for data and authentication, and Resend for
          workspace invitation delivery. Google sign-in is available as an optional authentication
          method. These providers process information needed to deliver the features you use.
        </p>
      </section>
      <section>
        <h2>Visit measurement</h2>
        <p>
          OpenBids uses Umami and PostHog for visit and interaction measurement. When you are
          signed in, PostHog links that activity and any errors you encounter to your account,
          including your email address and name, so we can see how features are used and fix
          problems. Google Analytics, where
          configured, follows the optional analytics choice shown in the application. Declining
          optional Google Analytics does not prevent you from browsing tenders.
        </p>
        <p>
          Authentication, workspace preferences and an analytics choice can use cookies or browser
          storage. These serve different purposes. Your browser settings can clear stored data,
          which may sign you out or reset preferences.
        </p>
      </section>
      <section>
        <h2>Official documents and external links</h2>
        <p>
          Opening an official source, document or buyer website can send your
          browser to a separate provider. That provider applies its own privacy practices. Public
          procurement contact details in a notice originate from the publishing source.
        </p>
      </section>
      <section>
        <h2>Take care with public reports</h2>
        <p>
          The project’s public issue tracker is for public listing and product errors. Do not post
          account credentials, email addresses, invitation links or private workspace information
          there.
        </p>
      </section>
    </PublicArticle>
  )
}
