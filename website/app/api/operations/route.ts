import { cleanEmail, isEmail } from "@/lib/email-address";
import { canReceiveEmail } from "@/lib/email-domain";
import { cleanName, saveGuestEmail, saveName } from "@/lib/accounts";
import { requireOperations, authorizeOrder, isStaff, limitDaily, operationFailure, OperationError, orderFields, requireUuid, orderFilters, type OperationsContext } from "@/lib/operations";
import { addNote, addSlot, awaitsPapers, bookFitting, closeDay, closeSlot, findForInstaller, getOrder, hidesPapers, issueInvoice, listOrders, markFitted, orderDetail, orderForInstaller, remindGeran, requestReplacement, saveDraft, transition } from "@/lib/orders";
import { ORDER_STATUSES, type CanonicalOrderStatus } from "@/lib/domain";
import { sql } from "@/lib/db";
import { boundedBody } from "@/lib/security";
import { dispatchSoon } from "@/lib/notifications";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const PAGE = 25;
const json = (body: unknown) => Response.json(body, { headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  try {
    const context = await requireOperations();
    const { db, role, actor } = context;
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (id) {
      const order = await authorizeOrder(context, id, true);
      return json({ role, ...(role === "installer" ? await orderForInstaller(db, order) : await orderDetail(db, id, isStaff(context), hidesPapers(actor, order))) });
    }
    const { search, status } = orderFilters(url);
    if (role === "installer") {
      const orders = await findForInstaller(db, search);
      return json({ role, orders, count: orders.length });
    }
    const page = Math.max(0, Math.min(10000, Math.floor(Number(url.searchParams.get("page")) || 0)));
    return json({ role, page, name: context.user.name, email: context.user.email, guest: context.user.guest, ...await listOrders(db, actor, { search, status, limit: PAGE, offset: page * PAGE }) });
  } catch (error) { return operationFailure(error); }
}

const text = (value: unknown) => typeof value === "string" ? value : "";
async function act(context: OperationsContext, action: string, id: string | null, data: Record<string, unknown>): Promise<unknown> {
  const { db, actor, user } = context;
  if (action === "draft") {
    const fields = orderFields(data);
    if (!id) await limitDaily(context, "order", 10, 30);
    return saveDraft(db, actor, id, fields);
  }
  if (action === "name") {
    const name = cleanName(data.name);
    if (!name) throw new OperationError("Use letters only, up to 40 characters.");
    await saveName(db, user.id, name);
    return { name };
  }
  if (action === "email") {
    const email = cleanEmail(data.email);
    // A checked address is how that customer signs in, so only a guest can change theirs here.
    if (!user.guest || !isEmail(email)) throw new OperationError("Enter a valid email.");
    await limitDaily(context, "email", 5, 30);
    if (!await canReceiveEmail(email)) throw new OperationError("We can’t send email there. Check the part after @.");
    await saveGuestEmail(db, actor.id!, email);
    // The upload link went to the old address and no longer works.
    const [owed] = await db.batch([sql("SELECT id FROM orders WHERE user_id=? AND status='details_needed'", actor.id)]);
    for (const { id: order } of owed) if (awaitsPapers((await getOrder(db, String(order)))!)) await remindGeran(db, String(order), actor);
    return { email };
  }
  if (action === "close_day") return closeDay(db, actor, text(data.date));
  if (action === "slot") return data.slot_id ? closeSlot(db, actor, requireUuid(data.slot_id)) : addSlot(db, actor, text(data.starts_at), Number(data.capacity));
  if (!id) throw new OperationError("Choose an order first.");
  switch (action) {
    case "transition": {
      if (!ORDER_STATUSES.some(status => status === data.status)) throw new OperationError("Unknown status.");
      return transition(db, id, actor, data.status as CanonicalOrderStatus, text(data.note), { correction: data.correction === true, geranMatches: data.geran_matches === true, recheckFee: data.recheck_fee === "on" });
    }
    case "fitted": return markFitted(db, id, actor, data.matched === true, text(data.note));
    case "note": return addNote(db, id, actor, text(data.note), data.customer_visible === true);
    case "remind": {
      if (!isStaff(context)) throw new OperationError("Access denied.", 403);
      return remindGeran(db, id, actor);
    }
    case "book": return bookFitting(db, id, actor, requireUuid(data.slot_id));
    case "invoice": return issueInvoice(db, id, actor);
    case "replacement": return requestReplacement(db, id, actor, data.item);
    default: throw new OperationError("Unknown action.");
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireOperations(request);
    const body = JSON.parse(new TextDecoder().decode(await boundedBody(request, 12000))) as { action?: unknown; orderId?: unknown; data?: unknown };
    const id = body.orderId ? requireUuid(body.orderId) : null;
    if (id) await authorizeOrder(context, id, body.action === "fitted");
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) throw new OperationError("Invalid information.");
    const result = await act(context, text(body.action), id, body.data as Record<string, unknown>) ?? null;
    if (["transition", "fitted", "book", "remind", "email"].includes(text(body.action))) dispatchSoon();
    return json({ result });
  } catch (error) { return operationFailure(error); }
}
