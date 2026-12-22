import LoadingScreen from '@/components/LoadingScreen';

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return <LoadingScreen>{children}</LoadingScreen>;
}
