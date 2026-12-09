/** Generate review-only HTML; never sends mail or changes hosted configuration. */
import { mkdirSync, writeFileSync } from "node:fs";
import { emailCode, emailParagraph, transactionalEmail } from "../src/lib/email/transactional-layout";
import { workspaceInvitationEmail } from "../src/lib/email/invitation-delivery";

const authHref = "{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}";
// Confirm signup also serves email-code sign-up (new accounts), so it carries the
// code as well as the button. Magic link serves email-code sign-in (existing accounts).
const definitions = [
  { name: "confirmation", title: "Confirm your email address", action: "Confirm email",
    body: emailParagraph("Enter this code in OpenBids to finish setting up your account, or use the button below.") + emailCode("{{ .Token }}"),
    reassurance: "If you didn’t create an OpenBids account, you can safely ignore this email." },
  { name: "magic-link", title: "Your sign-in code", action: "Sign in to OpenBids",
    body: emailParagraph("Enter this code in OpenBids to sign in, or use the button below.") + emailCode("{{ .Token }}"),
    reassurance: "If you didn’t try to sign in, you can safely ignore this email. Nobody can sign in without this code." },
  { name: "recovery", title: "Reset your password", action: "Reset password",
    body: emailParagraph("We received a request to reset your OpenBids password. Use the button below to choose a new password."),
    reassurance: "If you didn’t request this, you can safely ignore this email. Your password will stay the same." },
];
mkdirSync("supabase/templates", { recursive: true });
mkdirSync("docs/email-previews", { recursive: true });
for (const item of definitions) {
  const html = transactionalEmail({ ...item, href: authHref });
  writeFileSync(`supabase/templates/${item.name}.html`, html + "\n");
  const href = `https://openbids.example.test/auth/confirm?type=${item.name === "recovery" ? "recovery" : item.name === "magic-link" ? "email" : "signup"}&amp;next=%2F&amp;token_hash=synthetic-preview-only`;
  writeFileSync(`docs/email-previews/${item.name}.html`, html.replaceAll(authHref, href).replaceAll("{{ .Token }}", "482913") + "\n");
}
writeFileSync("docs/email-previews/invitation.html", workspaceInvitationEmail({
  workspaceName: "Example Procurement Team", inviterName: "Alex Example",
  url: "https://openbids.example.test/invitations/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa#token=synthetic-preview-only",
}).html + "\n");
