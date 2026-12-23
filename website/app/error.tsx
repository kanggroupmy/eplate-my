'use client';
import { SupportLink } from '@/components/Support';
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="section narrow"><h1>We couldn’t load this page.</h1><p>Please try again. If it still doesn’t work, please message <SupportLink />.</p><button className="btn" onClick={reset}>Try again</button></main>;
}
