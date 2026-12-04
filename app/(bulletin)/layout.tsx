import type { ReactNode } from 'react';
import Bulletin from '../Bulletin';

export default function BulletinLayout({ children }: { children: ReactNode }) {
  return <><Bulletin />{children}</>;
}
