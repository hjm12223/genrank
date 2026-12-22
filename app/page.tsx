import type { Metadata } from 'next';
import Landing from '@/components/landing/Landing';
import './landing.css';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function Home() {
  return <Landing />;
}
