/* WhatsApp support. The number is only here and on the privacy and refund pages, never beside the button. */
const chat = `https://wa.me/60107607333?text=${encodeURIComponent("Hi, I have a question about JPJePlate.")}`;

export const GET = () => new Response(null, { status: 307, headers: { Location: chat, "X-Robots-Tag": "noindex" } });
