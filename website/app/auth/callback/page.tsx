import type { Metadata } from "next";
import { SignIn } from "./SignIn";
export const metadata: Metadata = { title: "Sign in | eplate.my", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function CallbackPage() { return <main className="section"><h1>Sign in to eplate.my</h1><SignIn /></main>; }
