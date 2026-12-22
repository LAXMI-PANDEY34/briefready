import type { Metadata } from 'next';
import Link from 'next/link';
import PolicyDocument from '@/components/PolicyDocument';

export const metadata: Metadata = {
  title: 'Terms of Service — BriefReady',
  description:
    'Terms for using BriefReady to analyze client requests, compare project scopes, create forms and share reviews.',
};

export default function TermsPage() {
  return (
    <PolicyDocument
      title={
        <>
          Terms of <em>Service</em>
        </>
      }
      summary="BriefReady helps you turn client messages into project briefs, compare scope options and ask follow-up questions. You and your client decide what to agree to."
      sections={[
        {
          id: 'use',
          heading: 'Using BriefReady',
          content: (
            <>
              <p>
                By using BriefReady, you agree to these terms. If you use it on behalf of a business
                or a client, make sure you have their permission. Our{' '}
                <Link href="/privacy">Privacy Policy</Link> explains what happens to your
                information when you use each feature.
              </p>
              <p>
                Use the service lawfully. Do not send spam, impersonate others, access projects
                without permission, interfere with the service or use a form to collect passwords or
                other secrets.
              </p>
            </>
          ),
        },
        {
          id: 'content',
          heading: 'Your content',
          content: (
            <p>
              You and your clients keep your respective rights to the content you provide. You give
              BriefReady permission to process, store and display it as needed to provide the
              features you choose. Only submit material you have the right to use and share. Remove
              sensitive or confidential details before pasting a message or attaching a file.
            </p>
          ),
        },
        {
          id: 'results',
          heading: 'Checking results',
          content: (
            <>
              <p>
                Automated analysis, including optional AI, may miss details or misinterpret a
                client’s words. Review the original message, questions and exports before relying on
                them. A readiness score measures how many decisions have answers, not whether a
                client has approved the work.
              </p>
              <p>
                Prototypes simulate interactions. They do not place orders, process payments or book
                appointments. Packages, timelines and prices are proposals. Confirm deliverables,
                fees and deadlines separately with your client.
              </p>
            </>
          ),
        },
        {
          id: 'sharing',
          heading: 'Sharing & Google Forms',
          content: (
            <>
              <p>
                Check what a review contains before sharing. Anyone with a BriefReady review link
                can view the proposed scope and change the reply. Keep links private and confirm who
                provided feedback before acting on it. New links expire after 30 days. Revoke them
                in Alignment before deleting the project. Local deletion does not disable shared
                links. A separate sign-off link lets the first person who approves record a name
                against an exact copy of the final brief. Revoke that link from the brief report. We
                do not verify identity or provide a legal signature or contract. Confirm the
                approver independently. Approval does not cover later edits.
              </p>
              <p>
                If you connect Google, use an account you are authorized to manage. You control the
                form in your Drive and are responsible for its questions, permissions, distribution
                and responses. Tell respondents how their answers will be used and obtain any
                required consent before importing responses. Keep backups private; they include
                customer data and revocation credentials. Only restore files you trust and save a
                separate copy first. Google Forms, Drive and Apps Script are subject to{' '}
                <a href="https://policies.google.com/terms">Google’s terms</a> and{' '}
                <a href="https://policies.google.com/privacy">privacy policy</a>.
              </p>
            </>
          ),
        },
        {
          id: 'availability',
          heading: 'Service availability',
          content: (
            <p>
              BriefReady is provided as available. We cannot guarantee uninterrupted access,
              accurate results or recovery of lost projects. Features and third-party services may
              change or become unavailable. Keep separate copies of important work, especially
              before clearing browser data or switching devices. These terms do not limit rights you
              have under applicable law.
            </p>
          ),
        },
      ]}
    />
  );
}
