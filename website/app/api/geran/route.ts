import { getDb, getFiles } from "@/lib/dataApi";
import { newId, sql, type Db } from "@/lib/db";
import { geranType, MAX_GERAN_BYTES } from "@/lib/details";
import { withinLimit } from "@/lib/accounts";
import { dispatchSoon } from "@/lib/notifications";
import { OperationError, operationFailure, orderFields, requireUuid } from "@/lib/operations";
import { awaitsPapers, getOrder, readDetails, sendPapers, type Order } from "@/lib/orders";
import { boundedBody, fingerprint, geranToken, requireOrigin, safeEqual } from "@/lib/security";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* For the upload link we email to customers who paid before sending their geran. It needs no sign-in, so it shows
 * nothing private and can only add what is missing. */
async function open(request: Request): Promise<{ db: Db; order: Order }> {
  const db = getDb();
  if (!db) throw new OperationError("Ordering is temporarily unavailable.", 503);
  const address = request.headers.get("x-real-ip") || "unknown";
  if (!await withinLimit(db, fingerprint(`geran-link:${address}`), 60, 900)) throw new OperationError("Please wait 15 minutes, then try again.", 429);
  const unavailable = new OperationError("This link no longer works.", 404);
  const order = await getOrder(db, requireUuid(new URL(request.url).searchParams.get("id")));
  if (!order) throw unavailable;
  const [users] = await db.batch([sql("SELECT coalesce(guest_email,email) AS email FROM users WHERE id=?", order.user_id)]);
  if (!safeEqual(request.headers.get("x-geran-link") || "", geranToken(order.id, String(users[0].email)))) throw unavailable;
  return { db, order };
}

export async function GET(request: Request) {
  try {
    const { order } = await open(request);
    if (order.status === "cancelled") throw new OperationError("This order was cancelled.", 409);
    return Response.json({ due: awaitsPapers(order), plate: order.vehicle_registration, item: order.item, price: order.price_sen / 100 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return operationFailure(error); }
}

export async function POST(request: Request) {
  try {
    requireOrigin(request);
    const { db, order } = await open(request);
    if (!awaitsPapers(order)) throw new OperationError("We already have your VOC (Geran).", 409);
    if (!await withinLimit(db, fingerprint(`geran-upload:${order.id}`), 10, 86400)) throw new OperationError("Please try again tomorrow, or call us.", 429);
    const files = getFiles();
    if (!files) throw new OperationError("Ordering is temporarily unavailable.", 503);
    const body = await boundedBody(request, MAX_GERAN_BYTES + 20000);
    const form = await new Response(new Uint8Array(body).buffer, { headers: { "Content-Type": request.headers.get("content-type") || "" } }).formData();
    const file = form.get("geran");
    const data = orderFields(JSON.parse(String(form.get("details"))) as Record<string, unknown>);
    // Before the file is stored, so a mistake leaves nothing behind.
    readDetails({ ...data, owner_phone: data.owner_phone || order.owner_phone }, "paid");
    const bytes = file instanceof Blob && file.size <= MAX_GERAN_BYTES ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array();
    const type = geranType(bytes);
    if (!type) throw new OperationError("Use a photo (JPG or PNG) or a PDF of your VOC (Geran), under 4 MB.");
    const key = `geran/${order.id}/${newId()}`;
    await files.put(key, bytes, type);
    await sendPapers(db, order.id, data, key, type);
    dispatchSoon();
    return Response.json({ result: null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return operationFailure(error); }
}
