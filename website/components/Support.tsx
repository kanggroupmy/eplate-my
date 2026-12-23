import type { ReactNode } from "react";

/* The number stays off the page, at the owner's request: /whatsapp/ sends people to the chat (app/whatsapp/route.ts).
 * It opens beside the page, so nobody loses a half-filled order. */
const link = { href: "/whatsapp/", target: "_blank", rel: "nofollow noopener" };

export const SupportButton = ({ children = "WhatsApp support" }: { children?: ReactNode }) => <a className="btn alt" {...link}>{children}</a>;
export const SupportLink = ({ children = "WhatsApp support" }: { children?: ReactNode }) => <a {...link}>{children}</a>;
