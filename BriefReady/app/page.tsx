import LoadingScreen from '@/components/LoadingScreen';
import Workspace from '@/components/Workspace';

export default function Page() {
  return (
    <LoadingScreen>
      <Workspace />
    </LoadingScreen>
  );
}
