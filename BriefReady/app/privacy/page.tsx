import type { Metadata } from 'next';
import PolicyDocument from '@/components/PolicyDocument';

export const metadata: Metadata = {
  title: 'Privacy Policy — BriefReady',
  description:
    'How BriefReady processes client briefs, saves projects, shares reviews and uses Google Drive access to create Google Forms.',
};

export default function PrivacyPage() {
  return (
    <PolicyDocument
      title={
        <>
          Privacy <em>Policy</em>
        </>
      }
      summary="BriefReady saves your workspace in this browser. Analyzing a brief, sharing a review and creating a Google Form each send different information outside your device."
      sections={[
        {
          id: 'workspace',
          heading: 'Your workspace',
          content: (
            <>
              <p>
                As you work, BriefReady saves your display name, projects, pasted or imported text,
                templates, reports, answers, scope options and form drafts in this browser’s local
                storage. Anyone who uses the same browser profile on this device may see them.
                Signing in alone does not sync your workspace. In Profile you can choose to download
                a JSON backup or transfer one directly to or from your Google Drive. These copies
                include private messages, notes, imported answers, saved receipts and link
                credentials. Keep them private. Restoring replaces this browser’s workspace, not the
                server records.
              </p>
              <p>
                Delete a project in <strong>Projects</strong> or clear this site’s data in your
                browser to erase the whole local workspace. This does not delete downloaded files,
                shared reviews, sign-off links or backups in Google Drive. PDF and Markdown exports
                are generated on your device.
              </p>
            </>
          ),
        },
        {
          id: 'analysis',
          heading: 'Brief analysis',
          content: (
            <>
              <p>
                When you analyze a brief or check a follow-up in <strong>Compare scope</strong>, we
                send that message to our server to identify requirements, supporting quotes and
                missing details. The analysis endpoint returns the results without saving the
                original message to our review database.
              </p>
              <p>
                If supplemental AI analysis is enabled, the server also sends the text and initial
                findings to <a href="https://platform.openai.com/docs/guides/your-data">OpenAI</a>{' '}
                to find additional requirements. Check <strong>Help</strong> for the current
                analysis mode. Use sample or redacted text and leave out confidential information.
              </p>
              <p>
                Vercel hosts the website and Render runs the API and review database. These
                providers may process technical information such as IP addresses, request paths and
                timestamps to deliver and secure the service.
              </p>
            </>
          ),
        },
        {
          id: 'google-forms',
          heading: 'Google Forms & Drive',
          content: (
            <>
              <p>
                Google access is optional. The form preview loads Google’s sign-in service when
                direct creation is available. If you confirm and authorize access, BriefReady uses
                the
                <strong> drive.file</strong> permission to create and publish a form in your Google
                Drive. This permission covers files created with or explicitly shared with the app,
                not your entire Drive.
              </p>
              <p>
                Your browser sends the approved title, questions, choices and required settings
                directly to Google Forms. BriefReady retrieves the new form’s details to show the
                responder and edit links. The links and approved draft stay with the local project.
                The short-lived access token stays in browser memory and is not saved or sent to our
                server.
              </p>
              <p>
                If you choose the Apps Script option instead, the script contains your approved form
                content and runs in your Google account under separate permissions. In either case,
                Google hosts the form and collects replies. BriefReady does not send the link to
                your client. When you authorize an import from a directly created form, the browser
                reads its questions and responses for preview. Only selected answers are saved as
                private notes unless you later confirm or share them. Optional Drive transfers use
                the same drive.file permission. Workspace backups are not sent to our API.
              </p>
              <p>
                Revoke BriefReady’s access in your{' '}
                <a href="https://myaccount.google.com/connections">Google Account connections</a>.
                Revoking access does not remove existing forms. Manage responder access and delete
                forms or responses in Google Forms or Drive.
              </p>
              <p>
                We do not sell Google user data or use it for advertising or AI training.
                BriefReady’s use and transfer of information received from Google APIs follows the{' '}
                <a href="https://developers.google.com/terms/api-services-user-data-policy">
                  Google API Services User Data Policy
                </a>
                , including its Limited Use requirements.
              </p>
            </>
          ),
        },
        {
          id: 'reviews',
          heading: 'Shared reviews',
          content: (
            <>
              <p>
                Selecting <strong>Share</strong> in Alignment creates a server copy of the project
                name, preview content, packages, estimates and follow-up questions. It excludes the
                original message and your private selections. Anyone with the link can see the
                snapshot and read or replace the latest reply, including the selected package and
                answers.
              </p>
              <p>
                Client sign-off stores the exact previewed brief separately. Anyone with that link
                can read it and the first approval, including the self-reported name and server
                time. The project owner’s browser keeps an approval receipt when synchronized,
                including after revocation.
              </p>
              <p>
                New reviews and sign-off links expire after 30 days. Keep the full link private.
                Revoke reviews in Alignment or sign-off links from the brief report to delete the
                server copy. This browser stores the revocation key, so revoke before clearing site
                data or deleting a project. Expiry blocks access immediately. Automatic cleanup
                removes expired records when the API runs. Older links without revocation keys
                require manual removal before expiry. If you answered a Google Form instead, contact
                the form owner.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
