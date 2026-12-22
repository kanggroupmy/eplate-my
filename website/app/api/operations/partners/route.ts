import { OperationError, operationFailure, requireOperations, requireUuid } from "@/lib/operations";
import { listApplications, markContacted, removeApplication } from "@/lib/partners";
import { boundedBody } from "@/lib/security";
export const dynamic = "force-dynamic";
const json = (body: unknown) => Response.json(body, { headers: { "Cache-Control": "no-store" } });

async function requireAdmin(request: Request) {
  const { db, role } = await requireOperations(request);
  if (role !== "admin") throw new OperationError("Access denied.", 403);
  return db;
}

export async function GET(request: Request) {
  try { return json({ applications: await listApplications(await requireAdmin(request)) }); }
  catch (error) { return operationFailure(error); }
}

export async function POST(request: Request) {
  try {
    const db = await requireAdmin(request);
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(request, 1024))) as { id?: unknown; action?: unknown } | null;
    const id = requireUuid(data?.id);
    if (data?.action === "remove") await removeApplication(db, id);
    else if (data?.action === "contacted" || data?.action === "new") await markContacted(db, id, data.action === "contacted");
    else throw new OperationError("Unknown action.");
    return json({ saved: true });
  } catch (error) { return operationFailure(error); }
}
