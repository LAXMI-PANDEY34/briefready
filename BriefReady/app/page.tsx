import Workspace from '@/components/Workspace';
import { localAnalysis } from '@/lib/analyze';
import { examples } from '@/lib/model';

export default function Page() {
  return <Workspace initial={localAnalysis(examples[0].text)} />;
}
