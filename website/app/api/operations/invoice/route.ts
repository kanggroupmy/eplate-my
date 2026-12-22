import { requireOperations, authorizeOrder, operationFailure, OperationError, requireUuid } from "@/lib/operations";
import { invoicePdf } from "@/lib/invoice-pdf";
import { auditOnly } from "@/lib/orders";
import { sql } from "@/lib/db";
import { itemTitle, PLATE_MYR } from "@/lib/domain";
import { site } from "@/data/site";
function escape(value: unknown) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c)); }
export async function GET(request: Request) {
  try {
    const context = await requireOperations();
    if (context.role === "installer") throw new OperationError("Access denied.",403);
    const id = requireUuid(new URL(request.url).searchParams.get("id"));
    const [invoices] = await context.db.batch([sql("SELECT i.*,p.status AS payment_status FROM invoices i LEFT JOIN payments p ON p.order_id=i.order_id AND p.kind='order' WHERE i.id=?", id)]);
    const invoice = invoices[0];
    if (!invoice) throw new OperationError("Invoice unavailable.", 404);
    const order = await authorizeOrder(context, String(invoice.order_id));
    const paid = invoice.payment_status === "verified";
    await context.db.batch([auditOnly(order.id, context.user.id, "invoice_access", { invoice_id: id })]);
    const company = `${site.workshop.name} ${site.workshop.registration}`;
    const title = paid ? "Receipt" : "Invoice";
    const money = (sen: number) => new Intl.NumberFormat("en-MY",{style:"currency",currency:"MYR"}).format(sen / 100).replace(/[^0-9.,RM ]/g, " ");
    const total = Number(invoice.amount_sen), amount = money(total);
    const items: [string, string][] = order.item !== "set" ? [[`${itemTitle(order.item)}, fitting included`, amount]] : [["Official JPJePlate set", money(PLATE_MYR * 100)], ["Service and fitting", money(total - PLATE_MYR * 100)]];
    if (new URL(request.url).searchParams.get("format") !== "html") {
      const pdf = invoicePdf({ number: String(invoice.invoice_number), orderId: order.id, registration: order.vehicle_registration, date: new Date(String(invoice.created_at)).toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur" }), items, amount, paid: paid, company, workshop: site.workshop.name, address: site.workshop.address });
      return new Response(new Uint8Array(pdf).buffer, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="eplate-${id}.pdf"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
    }
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title} ${escape(invoice.invoice_number)}</title><style>body{font:16px system-ui;max-width:760px;margin:48px auto;padding:24px;color:#142436}h1{border-bottom:3px solid #142436;padding-bottom:20px}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:16px 0;border-bottom:1px solid #ddd}@media print{button{display:none}}</style><h1>ePlate.my · ${title}</h1><p>${escape(invoice.invoice_number)}<br>${escape(new Date(String(invoice.created_at)).toLocaleDateString("en-MY",{timeZone:"Asia/Kuala_Lumpur"}))}<br>Issued by: ${escape(company)}</p><p>${order.owner_name ? `Customer: ${escape(order.owner_name)}<br>` : ""}Vehicle: ${escape(order.vehicle_registration)}<br>Order: ${escape(order.id)}</p><table><tr><th>Description</th><th>Amount</th></tr>${items.map(([description, value]) => `<tr><td>${escape(description)}</td><td>${escape(value)}</td></tr>`).join("")}<tr><th>Total (MYR)</th><th>${escape(amount)}</th></tr></table><p>${paid ? "Payment confirmed." : "Payment status is available in your account."}</p><p>Installation: ${escape(site.workshop.name)}<br>${escape(site.workshop.address)}</p><p>Keep this document for your records. Use your browser’s Print command to save a PDF.</p></html>`;
    return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8","Content-Disposition":`attachment; filename="eplate-${id}.html"`,"Cache-Control":"private, no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox","X-Content-Type-Options":"nosniff"}});
  } catch(error) { return operationFailure(error); }
}
