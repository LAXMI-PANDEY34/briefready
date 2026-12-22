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
                Signing in to Google does not sync your workspace across devices.
              </p>
              <p>
                Delete a project in <strong>Projects</strong> or clear this site’s data in your
                browser to erase the whole local workspace. This does not delete downloaded files,
                shared reviews or forms in Google Drive. PDF and Markdown exports are generated on
                your device.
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
                When you select <strong>Analyze brief</strong>, we send the editor text to our
                server to identify requirements, supporting quotes and missing details. The analysis
                endpoint returns the results without saving the original message to our review
                database.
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
                Google hosts the form and collects replies. BriefReady does not read or import
                Google Forms responses or send the link to your client.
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
                New reviews expire after 30 days. The full link includes permission to reply. Keep
                it private. The creator can revoke a new link in Alignment to delete the server
                copy. This browser stores the private revocation key, so revoke links before
                clearing site data or deleting a project. Expiry blocks access but does not erase
                the stored record. Older links without revocation keys require manual removal. If
                you answered a Google Form instead, contact the form owner.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
