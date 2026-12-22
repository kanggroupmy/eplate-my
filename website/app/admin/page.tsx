import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffApp } from "./StaffApp";
export const metadata: Metadata = { title: "Orders | eplate.my", robots: { index: false, follow: false } };
export default function AdminPage() { return <main className="section staff"><Suspense><StaffApp mode="admin" /></Suspense></main>; }
