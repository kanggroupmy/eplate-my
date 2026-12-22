import { ITEMS } from "@/lib/domain";
import { site } from "./site";

/* The official plate-only price is mentioned in FAQs only; everywhere else on the public pages shows the installed price. */
export const priceQuestion = {
  question: `Why is it RM${site.pricing.packagePrice} when the official plate is RM${site.pricing.officialPlatePrice}?`,
  answer: `RM${site.pricing.officialPlatePrice} is the official price for the plate set, and we add nothing to it. The other RM${site.pricing.packagePrice - site.pricing.officialPlatePrice} is our fee for service and fitting: checking and placing your order, fitting at our workshop, and support.`
};

export const homeFaqs = [
  { question: "What is an eplate?", answer: "An eplate, officially JPJePlate, is Malaysia’s electronic number plate for electric cars. It has embossed numbers, an RFID chip and a reflective surface." },
  { question: "Can my car use JPJePlate?", answer: "Yes, if it is a battery-electric or hydrogen car. Petrol, diesel and hybrid cars, including plug-in hybrids, can’t use it yet. Eligible cars registered from 9 September 2024 must have it. Older ones can switch through an authorised installer." },
  { question: "How do I order?", answer: "Enter your email, upload your VOC (Geran), fill in your car details and pay online. No VOC (Geran) with you? Pay first and upload it later from any phone. We check everything against your VOC (Geran) before we submit it, and email you at each step." },
  { question: "What documents do I need?", answer: "A clear photo or PDF of your VOC (Geran), and the owner’s IC or company (SSM) number. You can send them after you pay. We don’t need a copy of your MyKad." },
  { question: "How long does it take?", answer: "We submit your order within 1 working day of having your payment and documents. Plates usually reach our workshop 3 to 7 working days later, then you choose a fitting time." },
  { question: "How do I pay?", answer: `Pay on this website by online banking or DuitNow QR when you order. The price is RM${site.pricing.packagePrice} per car, and you get an invoice.` },
  priceQuestion,
  { question: "Where can I get an eplate fitted in Johor Bahru?", answer: "At One Auto Motoring in Permas Jaya, Johor Bahru. Drivers from Skudai, Tebrau, Pasir Gudang and Iskandar Puteri come to the same workshop." },
  { question: "Can I get a square plate?", answer: "No. JPJePlate comes in one long shape, 52 cm by 11 cm, for the front and rear. Long numbers with 9 to 13 characters use smaller lettering on the same plate." },
  { question: "Can I fit the plates myself?", answer: "No. An authorised installer needs to fit them. Fitting is already included in your price." },
  { question: "Can I replace just one plate or the RFID sticker?", answer: `Yes, if your car already has JPJePlate. A rear plate is RM${ITEMS.rear.price}, a front plate is RM${ITEMS.front.price} and an RFID sticker is RM${ITEMS.rfid.price}, with fitting included. Order on this website and upload your VOC (Geran).` },
  { question: "What if there is a problem after fitting?", answer: "Email us a photo, or call the workshop. We will arrange a follow-up visit or replacement at no extra charge." }
];
