import { redirect } from "next/navigation";
/* Staff emails link here. */
export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(/^[a-f0-9-]{36}$/i.test(id) ? `/admin/?order=${id}` : "/admin/");
}
