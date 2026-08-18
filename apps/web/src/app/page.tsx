import { redirect } from 'next/navigation';

/** Root → dashboard home (DS-DASH-HOME). */
export default function RootPage() {
  redirect('/dashboard');
}
