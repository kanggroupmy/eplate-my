import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffApp } from "@/app/admin/StaffApp";
export const metadata: Metadata = { title: "Installation | eplate.my", robots: { index: false, follow: false } };
export default function InstallerPage() { return <main className="section staff"><Suspense><StaffApp mode="installer" /></Suspense></main>; }
