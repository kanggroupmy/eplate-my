import type { SectionTable } from "@/components/ArticleSection";
import { ITEMS, RECHECK_FEE_MYR } from "@/lib/domain";
import { priceQuestion } from "./faq";
import { site } from "./site";

export type LandingPage = {
  slug: string;
  /** Short name used in links. */
  name: string;
  kind: "area" | "service";
  title: string;
  description: string;
  h1: string;
  intro: string;
  /** Ticked list beside the plate picture. */
  points: Array<{ title: string; body: string }>;
  sections: Array<{ title: string; body: string; bullets?: string[]; table?: SectionTable; link?: { href: string; label: string } }>;
  faqs?: Array<{ question: string; answer: string }>;
  /** Blog slugs shown under "Helpful guides". */
  guides: string[];
  priority: number;
};

const price = `RM${site.pricing.packagePrice}`;
const waiting = { title: "Wait 3 to 7 working days", body: "That is the usual time for plates to reach us. We email you when they arrive." };
const fitting = { title: "Fit in Permas Jaya", body: `${site.workshop.address}.` };
const areaGuides = ["jpjeplate-johor-bahru-guide", "documents-needed-for-jpjeplate", "jpjeplate-delivery-installation-timeline"];

export const landingPages: LandingPage[] = [
  {
    slug: "johor-bahru", name: "Johor Bahru", kind: "area", priority: 0.9,
    title: "JPJePlate Johor Bahru: Order and Fitting | eplate.my",
    description: `Order a JPJePlate for your electric car in Johor Bahru. ${price} installed at One Auto Motoring in Permas Jaya.`,
    h1: "JPJePlate for Johor Bahru drivers",
    intro: "Live or work in the city? Order on your phone, then come to Permas Jaya when your plates arrive.",
    points: [{ title: "Order from anywhere in JB", body: "Fill in your car details, upload your VOC (Geran) and pay online." }, waiting, fitting],
    sections: [
      { title: "One visit, not three", body: "You don’t need to come in to order or to drop off documents. The plates are delivered to our workshop, so the only trip you make is for fitting." },
      { title: "Who can order", body: "JPJePlate is for battery-electric and hydrogen cars today. Petrol, diesel and hybrid cars can’t use it yet. We check your car before we accept an order." }
    ],
    guides: areaGuides
  },
  {
    slug: "skudai", name: "Skudai", kind: "area", priority: 0.8,
    title: "JPJePlate Skudai: Order Online, Fit in JB | eplate.my",
    description: `JPJePlate for Skudai EV drivers. Order first, then make one trip to our Permas Jaya workshop. ${price} installed.`,
    h1: "JPJePlate for Skudai drivers",
    intro: "Skudai drivers order online first, so the drive across to Permas Jaya is only needed once.",
    points: [{ title: "Order from Skudai", body: "Fill in your car details, upload your VOC (Geran) and pay online." }, waiting, fitting],
    sections: [{ title: "Before you drive over", body: "Wait for our message that your plates are in, and agree a time with us first. Saturday hours are shorter, so a weekday gives you more choice.", bullets: ["Bring the car the plates were ordered for.", "Keep your VOC (Geran) with you.", `Check our hours: ${site.workshop.hours}.`] }],
    guides: areaGuides
  },
  {
    slug: "tebrau", name: "Tebrau", kind: "area", priority: 0.8,
    title: "JPJePlate Tebrau: Order and Fitting in JB | eplate.my",
    description: `JPJePlate for Tebrau EV drivers. ${price} covers both plates, order handling and fitting in nearby Permas Jaya.`,
    h1: "JPJePlate for Tebrau drivers",
    intro: "From Tebrau, order online and choose a weekday or Saturday morning for fitting in Permas Jaya.",
    points: [{ title: "Order from Tebrau", body: "Fill in your car details, upload your VOC (Geran) and pay online." }, waiting, fitting],
    sections: [{ title: `What your ${price} covers`, body: "The price is for one car, from order to fitting.", bullets: ["Front and rear plates, RFID sticker and security screws.", "A check of your car details and documents.", "Delivery to our workshop.", "Fitting and an invoice."] }],
    guides: ["eplate-price-malaysia-rm150", "documents-needed-for-jpjeplate", "jpjeplate-delivery-installation-timeline"]
  },
  {
    slug: "pasir-gudang", name: "Pasir Gudang", kind: "area", priority: 0.8,
    title: "JPJePlate Pasir Gudang: Order and Fitting | eplate.my",
    description: `JPJePlate for Pasir Gudang EV drivers. Order online and plan one stop in Permas Jaya for fitting. ${price} installed.`,
    h1: "JPJePlate for Pasir Gudang drivers",
    intro: "Working in Pasir Gudang? Order online and plan one stop at Permas Jaya for fitting.",
    points: [{ title: "Order from Pasir Gudang", body: "Fill in your car details, upload your VOC (Geran) and pay online." }, waiting, fitting],
    sections: [{ title: "Company cars", body: "Each car needs its own plates and its own order. If you look after several electric cars, email us the list and we will tell you what we need for each one." }],
    guides: areaGuides
  },
  {
    slug: "iskandar-puteri", name: "Iskandar Puteri", kind: "area", priority: 0.8,
    title: "JPJePlate Iskandar Puteri: Order Online | eplate.my",
    description: `JPJePlate for Iskandar Puteri EV drivers. Sort the order from home, then one trip to Permas Jaya. ${price} installed.`,
    h1: "JPJePlate for Iskandar Puteri drivers",
    intro: "Iskandar Puteri drivers can finish the paperwork at home and make one trip for fitting.",
    points: [{ title: "Order from Iskandar Puteri", body: "Fill in your car details, upload your VOC (Geran) and pay online." }, waiting, fitting],
    sections: [{ title: "Your car doesn’t wait here", body: "We only need the car once the plates have arrived. Until then, keep driving with your current plates." }],
    guides: areaGuides
  },
  {
    slug: "jpjeplate-price-malaysia", name: "Price", kind: "service", priority: 0.9,
    title: `JPJePlate Price Malaysia: RM${site.pricing.officialPlatePrice} Plates, ${price} Fitted | eplate.my`,
    description: `The official JPJePlate set is RM${site.pricing.officialPlatePrice}. With eplate.my you pay ${price} per car, fitted in Johor Bahru. See the breakdown and replacement prices.`,
    h1: "JPJePlate price in Malaysia",
    intro: `With us you pay ${price} per car. That covers both plates, order handling, delivery to our workshop, fitting and an invoice.`,
    points: [{ title: "Full JPJePlate set", body: "Front and rear plates, RFID sticker and security screws." }, { title: "Order handling and delivery", body: "We submit the order and receive the plates for you." }, { title: "Fitting and invoice", body: "Done at our Permas Jaya workshop." }],
    sections: [
      { title: `What makes up the ${price}`, body: "This is the price for one car, for the front and rear plates and the windscreen sticker.", table: { head: ["Item", "Price"], rows: [["Official plate set: front plate, rear plate, RFID sticker and screws", `RM${site.pricing.officialPlatePrice}`], ["Our service: checking your details, placing your order, fitting and support", `RM${site.pricing.packagePrice - site.pricing.officialPlatePrice}`], ["Total", price]] } },
      { title: "Replacement plate and sticker prices", body: "If your car already has JPJePlate, you can replace only the part that is lost or damaged. These prices include fitting at our workshop.", table: { head: ["Part", "Price, fitted"], rows: [["Rear plate", `RM${ITEMS.rear.price}`], ["Front plate", `RM${ITEMS.front.price}`], ["Front and rear plates", `RM${ITEMS.both.price}`], ["RFID sticker", `RM${ITEMS.rfid.price}`], ["RFID sticker and rear plate", `RM${ITEMS.rfid_rear.price}`], ["RFID sticker and front plate", `RM${ITEMS.rfid_front.price}`]] }, link: { href: "/blog/lost-damaged-jpjeplate-replacement/", label: "What to do if a plate is lost or damaged" } },
      { title: "Why prices differ between installers", body: "The plate set has an official price. Installers then set their own fee for handling and fitting, so two workshops can quote different totals for the same plates. Ask these before you pay anyone:", bullets: ["Is fitting included?", "Are both plates included?", "Is delivery extra?", "Will I get an invoice?", "Have you checked that my car is eligible?"] },
      { title: "What the price doesn’t include", body: "It covers the plates, not a new registration number. An “EV” series number is a separate purchase through JPJ, and you don’t need one to use JPJePlate.", link: { href: "/blog/ev-number-plate-malaysia/", label: "EV numbers and EV plates explained" } },
      { title: "When and how you pay", body: "You pay on this website when you order, by online banking or DuitNow QR. We check your details against your VOC (Geran), then submit your order within 1 working day of having your payment and correct documents." },
      { title: "How long it takes", body: "Plates usually reach our workshop 3 to 7 working days after we submit your order. We email you when they arrive, and you choose a fitting time." }
    ],
    faqs: [
      priceQuestion,
      { question: "Is the price the same for every electric car?", answer: `Yes. It is ${price} for any eligible battery-electric or hydrogen car, whatever the brand or model.` },
      { question: "Does a long registration number cost more?", answer: "No. Longer numbers use smaller lettering on the same size of plate, at the same price." },
      { question: "Is there a charge if my details are wrong?", answer: `We compare your details with your VOC (Geran) first. If JPJ’s check still fails because of a detail you gave, our recheck fee is RM${RECHECK_FEE_MYR}. It is our own fee, not a JPJ charge.` }
    ],
    guides: ["eplate-price-malaysia-rm150", "authorised-jpjeplate-installer-malaysia", "documents-needed-for-jpjeplate"]
  },
  {
    slug: "jpjeplate-installation-johor-bahru", name: "Installation", kind: "service", priority: 0.9,
    title: "JPJePlate Installation Johor Bahru | eplate.my",
    description: "How JPJePlate installation works in Johor Bahru: order, submit, delivery and fitting at One Auto Motoring in Permas Jaya.",
    h1: "JPJePlate installation in Johor Bahru",
    intro: "We order your plates, receive them at our workshop and fit them for you. Fitting takes minutes.",
    points: [{ title: "We submit within 1 working day", body: "Once we have your payment and documents." }, waiting, fitting],
    sections: [
      { title: "What happens at your visit", body: "Come at the time we agreed, with the car the plates were ordered for.", bullets: ["We match the plates to your car.", "We remove the old plates and fit the new front and rear plates.", "The RFID sticker goes on your windscreen.", "You check the number before you leave."] },
      { title: "Why you shouldn’t fit them yourself", body: "JPJePlate uses one-way security screws, and it needs to be fitted by an authorised installer. Fitting is already part of our price." }
    ],
    guides: ["jpjeplate-delivery-installation-timeline", "lost-damaged-jpjeplate-replacement", "documents-needed-for-jpjeplate"]
  },
  {
    slug: "eplate-installer-johor-bahru", name: "Installer", kind: "service", priority: 0.9,
    title: "Authorised JPJePlate Installer Johor Bahru | eplate.my",
    description: "One Auto Motoring in Permas Jaya is on JPJ’s list of JPJePlate authorised installers. See who we are and what to ask before you choose.",
    h1: "Eplate installer in Johor Bahru",
    intro: `eplate.my is run by ${site.workshop.name} from one workshop in Permas Jaya. The people who take your order also fit your plates.`,
    points: [{ title: "One price", body: `${price} per car, with fitting and an invoice.` }, { title: "One place", body: `${site.workshop.address}.` }, { title: "One number to call", body: `${site.phoneDisplay}, before and after fitting.` }],
    sections: [{ title: "On JPJ’s authorised installer list", body: "One Auto Motoring Sdn. Bhd., Permas Jaya, is on JPJ’s list of JPJePlate authorised installers for new and on-the-road vehicles. You can check it yourself: open the list and search for “One Auto”.", link: { href: site.workshop.jpjListUrl, label: "Open JPJ’s list" } }, { title: "Before you choose any installer", body: "Good answers to these questions save trouble later:", bullets: ["What exactly does the price include?", "Is my car eligible today?", "Where will the plates be fitted?", "How will you use my grant and MyKad?", "Who do I call if a plate comes loose?"] }],
    guides: ["authorised-jpjeplate-installer-malaysia", "eplate-price-malaysia-rm150", "what-is-jpjeplate"]
  },
  {
    slug: "jpjeplate-permas-jaya", name: "Permas Jaya workshop", kind: "service", priority: 0.85,
    title: "JPJePlate Permas Jaya Workshop | eplate.my",
    description: "Where to get your JPJePlate fitted in Permas Jaya: address, map and opening hours for One Auto Motoring.",
    h1: "JPJePlate fitting in Permas Jaya",
    intro: "All our fittings are done here. Come after we confirm that your plates have arrived.",
    points: [{ title: site.workshop.name, body: `${site.workshop.address}.` }, { title: "Monday to Friday", body: "9am to 6pm." }, { title: "Saturday", body: "9am to 1pm. Closed on Sunday." }],
    sections: [{ title: "Please don’t walk in to buy", body: "Plates are made for your number, so we don’t keep them in stock. Order first, then visit once they are here." }],
    guides: areaGuides
  },
  {
    slug: "jpjeplate-near-me", name: "Service areas", kind: "service", priority: 0.85,
    title: "JPJePlate Near Me in Johor | eplate.my",
    description: "Find JPJePlate ordering and fitting near you in Johor. We serve Johor Bahru, Skudai, Tebrau, Pasir Gudang and Iskandar Puteri.",
    h1: "JPJePlate near you in Johor",
    intro: "Order from anywhere in Johor. Fitting is at one workshop, in Permas Jaya.",
    points: [{ title: "Order from where you are", body: "Fill in your car details, upload your VOC (Geran) and pay online." }, waiting, fitting],
    sections: [{ title: "Coming from further away?", body: "You only need to visit once. Tell us how far you are travelling and we will agree a time before you set off." }],
    guides: areaGuides
  }
];

export function getLandingPage(slug: string) {
  return landingPages.find((page) => page.slug === slug);
}
