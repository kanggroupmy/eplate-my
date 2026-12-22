import { requireOperations, authorizeOrder, limitDaily, operationFailure, OperationError, isStaff } from "@/lib/operations";
import { getFiles } from "@/lib/dataApi";
import { newId } from "@/lib/db";
import { geranType, MAX_GERAN_BYTES } from "@/lib/details";
import { auditOnly, hidesPapers, setGeran } from "@/lib/orders";
import { boundedBody } from "@/lib/security";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const find = (request: Request) => new URL(request.url).searchParams.get("id") || "";

/* Installers are refused by authorizeOrder: a geran shows the owner's IC number. */
export async function GET(request: Request) {
  try {
    const context = await requireOperations();
    const order = await authorizeOrder(context, find(request));
    if (hidesPapers(context.actor, order)) throw new OperationError("This VOC (Geran) is not available.", 404);
    const file = order.geran_key && order.geran_type ? await getFiles()?.get(order.geran_key) : null;
    if (!file) throw new OperationError("This VOC (Geran) is not available.", 404);
    if (isStaff(context)) await context.db.batch([auditOnly(order.id, context.user.id, "geran_opened")]);
    return new Response(file.body, { headers: { "Content-Type": order.geran_type!, "Content-Disposition": "inline", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) { return operationFailure(error); }
}

export async function POST(request: Request) {
  try {
    const context = await requireOperations(request);
    const order = await authorizeOrder(context, find(request));
    await limitDaily(context, "upload", 30, 60);
    const files = getFiles();
    if (!files) throw new OperationError("Ordering is temporarily unavailable.", 503);
    if (Number(request.headers.get("content-length")) > MAX_GERAN_BYTES) throw new OperationError("That file is too big. Use one under 4 MB, or take a photo instead.");
    const bytes = await boundedBody(request, MAX_GERAN_BYTES);
    const type = geranType(bytes);
    if (!type) throw new OperationError("Use a photo (JPG or PNG) or a PDF of your VOC (Geran).");
    const key = `geran/${order.id}/${newId()}`;
    await files.put(key, bytes, type);
    await setGeran(context.db, order.id, context.actor, key, type);
    return Response.json({ result: null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return operationFailure(error); }
}
