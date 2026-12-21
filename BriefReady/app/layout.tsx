import type { Metadata } from 'next';
import LoadingScreen from '@/components/LoadingScreen';
import '@fontsource-variable/inter';
import '@fontsource-variable/newsreader/standard.css';
import '@fontsource-variable/newsreader/standard-italic.css';
import '@fontsource/dm-serif-display/latin-400.css';
import './globals.css';
import './report.css';
import './journal.css';
import './workspace.css';
import './dashboard.css';

export const metadata: Metadata = {
  title: 'BriefReady — Project workspace',
  description: 'Turn client messages into verifiable briefs and interactive scope options.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LoadingScreen>{children}</LoadingScreen>
      </body>
    </html>
  );
}
