import { PlaceholderScreen } from '@/components/placeholder-screen';

// Pet pager: one yard per living pet, Memorial Garden last (build step 3).
export default function HomeScreen() {
  return (
    <PlaceholderScreen
      title="Resolution Tamagotchis"
      subtitle="Pet pager goes here"
      links={[
        { label: 'Open Pip →', href: '/pet/pip' },
        { label: 'Hatch a resolution →', href: '/hatch' },
        { label: 'Preview funeral →', href: '/funeral/pip' },
        { label: '3D spike →', href: '/spike-3d' },
      ]}
    />
  );
}
