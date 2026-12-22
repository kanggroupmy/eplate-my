import type { SectionTable } from "@/components/ArticleSection";
import { ITEMS } from "@/lib/domain";
import { priceQuestion } from "./faq";
import { site } from "./site";

const price = `RM${site.pricing.packagePrice}`;

export type BlogPost = {
  slug: string;
  category: string;
  title: string;
  description: string;
  /** One line for guide cards. */
  summary: string;
  /** The answer in a sentence or two, shown at the top of the guide. */
  answer: string;
  datePublished: string;
  dateModified: string;
  sections: Array<{ heading?: string; body: string; bullets?: string[]; table?: SectionTable; link?: { href: string; label: string } }>;
  /** Shows the sample plate under the short answer. */
  plate?: boolean;
  citation?: string;
  citationLabel?: string;
  secondaryCitation?: string;
  secondaryCitationLabel?: string;
  moreSources?: Array<{ url: string; label: string }>;
  image?: { src: string; alt: string; caption: string; width: number; height: number };
  faqs?: Array<{ question: string; answer: string }>;
};

export const blogPosts: BlogPost[] = [
  {
    slug: "ev-number-plate-malaysia",
    category: "Rules",
    title: "EV number plate in Malaysia: rules, price and how to get one",
    description: `EV number plate rules in Malaysia: which cars need the white JPJePlate, the RM${site.pricing.officialPlatePrice} official price, EV series numbers and how to get one fitted.`,
    summary: "Who needs one, what it costs and what “EV” numbers are.",
    answer: `Malaysia’s EV number plate is called JPJePlate. Battery-electric and hydrogen cars registered from 9 September 2024 must have it, and older ones can switch if the owner wants to. The official plate set is RM${site.pricing.officialPlatePrice}, and an authorised installer has to fit it.`,
    datePublished: "2026-12-23",
    dateModified: "2026-12-23",
    plate: true,
    citation: "https://jpjeplate.jpj.gov.my/faqs/",
    citationLabel: "JPJePlate official questions and answers",
    secondaryCitation: "https://soyacincau.com/2024/09/09/jpj-malaysia-ev-series-number-plate-jpjebid-2024/",
    secondaryCitationLabel: "SoyaCincau on the EV number series",
    moreSources: [
      { url: "https://paultan.org/2024/10/04/remainder-of-ev-special-number-plates-now-available-from-rm310-each-at-jpj-putrajaya-and-state-hqs/", label: "Paul Tan on EV number prices" },
      { url: "https://paultan.org/2026/12/10/new-licence-plate-design-for-evs-phevs-in-singapore-from-march-1-2027-also-mandatory-for-existing-owners/", label: "Paul Tan on Singapore’s EV plates" }
    ],
    sections: [
      { heading: "Which cars need an EV number plate?", body: "The rule depends on what powers your car and when it was registered.", bullets: ["Battery-electric or hydrogen car, registered on or after 9 September 2024: JPJePlate is compulsory.", "Battery-electric or hydrogen car, registered before that date: optional until further notice.", "Petrol, diesel, hybrid and plug-in hybrid cars: not available yet.", "Electric motorcycles: not included in this first phase."], link: { href: "/blog/jpjeplate-ice-hybrid-malaysia-rollout/", label: "What JPJ has said about petrol and hybrid cars" } },
      { heading: "What does an EV plate look like?", body: "It is a white aluminium plate with raised black characters and a green strip on the left. The green strip shows that the car is a zero-emission vehicle. The plate also has:", bullets: ["The Malaysian flag and the letters MAL.", "An RFID chip inside the plate.", "A QR code and a laser-engraved serial number.", "A reflective surface that is easier to see at night.", "Security screws, so it is harder to steal."], link: { href: "/blog/jpjeplate-features-rfid-safety/", label: "What each JPJePlate feature is for" } },
      { heading: "How much is an EV number plate?", body: `The official price is RM${site.pricing.officialPlatePrice} for a set: front plate, rear plate, RFID windscreen sticker and screws. Installers charge for fitting on top of that, so ask for the full price before you agree. With eplate.my the total is ${price} per car, including handling your order and fitting in Johor Bahru.`, link: { href: "/jpjeplate-price-malaysia/", label: `What our ${price} covers` } },
      { heading: "Is an “EV” number the same as an EV plate?", body: "No. People use “EV number” for two different things.", bullets: ["The EV plate (JPJePlate) is the white plate itself. It shows whatever registration number your car already has.", "The EV number series, EV 1 to EV 9999, is a special set of registration numbers for electric cars. JPJ opened it for bidding in September 2024."] },
      { heading: "Do you need an EV series number?", body: "No, it is optional. Your electric car can keep its normal number, such as a Johor J number, and still use the white plate. In 2024, EV numbers started from RM300 at the JPJeBid auction, and leftover numbers were later sold at JPJ offices from RM310. Check with JPJ or JPJeBid for what is available today. We supply and fit the plates, but we don’t sell registration numbers." },
      { heading: "How do you get an EV plate?", body: "You can’t buy one directly from JPJ. An authorised installer orders it for you and fits it. For a new car, ask your dealer first, because the plates are normally fitted before you collect it. For a car already on the road:", bullets: ["Choose an authorised installer from JPJ’s list.", "Send your VOC (Geran) so your car can be checked.", "Pay, then wait for the plates to be made and delivered.", "Bring the car in. The old plates come off and the new ones go on."], link: { href: "/blog/documents-needed-for-jpjeplate/", label: "What to prepare before you order" } },
      { heading: "Getting an EV plate in Johor Bahru", body: `We are One Auto Motoring in Permas Jaya, and we are on JPJ’s list of JPJePlate authorised installers. You order and pay online, and plates usually reach our workshop 3 to 7 working days after we submit your order. Then you choose a time and make one trip for fitting.`, link: { href: site.workshop.jpjListUrl, label: "See JPJ’s list of authorised installers" } },
      { heading: "If a plate is lost or damaged", body: "You don’t always need a whole new set. A front plate, rear plate or RFID sticker can be replaced on its own. JPJ asks for a police report if a plate is lost or stolen, and a photo if it is damaged.", link: { href: "/blog/lost-damaged-jpjeplate-replacement/", label: "Replacement steps and prices" } },
      { heading: "Are Singapore’s EV plates the same?", body: "No. Singapore is bringing in its own plate, with white characters on dark blue, for electric cars and plug-in hybrids registered from 1 March 2027. Owners of existing cars there have until 29 February 2028. It is a separate rule for Singapore-registered cars, and we don’t supply those plates." }
    ],
    faqs: [
      { question: "Is the EV plate compulsory in Malaysia?", answer: "Yes for battery-electric and hydrogen cars registered on or after 9 September 2024. For those registered earlier, it is optional until further notice." },
      { question: "Can I keep my current registration number?", answer: "Yes. The new plates are made with the number your car already has." },
      { question: "Can a hybrid car use an EV number plate?", answer: "No. Hybrids and plug-in hybrids can’t use JPJePlate yet." },
      { question: "Can I fit an EV plate myself?", answer: "No. JPJePlate has to be ordered and fitted by an authorised installer." }
    ]
  },
  {
    slug: "jpjeplate-ice-hybrid-malaysia-rollout",
    category: "News",
    title: "JPJePlate for petrol, diesel and hybrid cars: what the new JPJ RFP means",
    description: "JPJ is seeking proposals for special plates covering ICE, hybrid, ZEV, OKU and trade vehicles. Here is what is confirmed, what remains unknown and when a wider JPJePlate rollout could happen.",
    summary: "JPJ is looking at more vehicle types. There is no public launch date yet.",
    answer: "Not yet. JPJ has asked companies for proposals covering petrol, diesel, hybrid and other vehicles, but it has not announced a start date, price or ordering process.",
    datePublished: "2026-09-04",
    dateModified: "2026-09-04",
    citation: "https://www.facebook.com/share/p/19U51VF8TS/",
    citationLabel: "Official JPJ RFP announcement on Facebook",
    secondaryCitation: "https://paultan.org/2026/09/03/jpj-eplate-new-request-for-proposal-rfp-issued-for-ice-hybrid-oku-and-trade-vehicle-licence-plates/",
    secondaryCitationLabel: "Paul Tan's Automotive News report",
    image: {
      src: "/images/blog/jpj-rfp-special-plates-2026.png",
      alt: "Official JPJ 2026 request for proposal notice for special number plates covering ZEV, ICE, hybrid, OKU and trade plate vehicles",
      caption: "JPJ's official RFP notice for the proposed Rekaan Plat Khas programme. Image: Jabatan Pengangkutan Jalan Malaysia.",
      width: 1179,
      height: 725
    },
    sections: [
      {
        body: "JPJePlate may be moving beyond battery-electric vehicles. JPJ has opened a request for proposal (RFP) for a wider Rekaan Plat Khas, or special plate design, covering zero-emission vehicles, internal-combustion vehicles, hybrids, vehicles used by people with disabilities (OKU) and trade plates. This is a procurement step, not a public launch, but it is the clearest sign yet that Malaysia is preparing a standardised plate system for more vehicle categories."
      },
      {
        heading: "What JPJ has confirmed",
        body: "The RFP scope is wider than the current EV-focused JPJePlate programme. JPJ's official notice states that the advertisement runs from 1 to 11 September 2026, eligible companies must attend a briefing at 10am on 10 September, and proposals are due by 12 noon on 30 October 2026. JPJ has not announced a consumer launch date, final design, retail price or ordering process for non-EV vehicles.",
        bullets: [
          "The proposed scope includes ICE, hybrid, ZEV, OKU and trade-plate categories.",
          "The exercise is for qualified companies to propose how the programme could be developed and operated.",
          "An RFP does not by itself make the new plate available or compulsory for motorists."
        ]
      },
      {
        heading: "Which cars could receive the expanded JPJePlate?",
        body: "If the programme proceeds as reported, future coverage could include newly registered petrol and diesel cars, hybrid vehicles and other defined vehicle-use categories. Battery EVs already use the current JPJePlate, while the broader ZEV wording may also accommodate technologies such as hydrogen fuel-cell vehicles. The exact eligibility rules must still come from JPJ."
      },
      {
        heading: "Will every existing car need to change its number plate?",
        body: "There is no announcement requiring owners of existing petrol, diesel or hybrid cars to replace their current plates. Earlier statements about national plate standardisation pointed to a gradual rollout for newly registered vehicles, allowing vehicles already on the road to retain their existing plates. Motorcycles were also not part of the earlier expansion plan. Motorists should wait for JPJ's final rules before making any purchase decision."
      },
      {
        heading: "What might the new plate look like?",
        body: "The current EV JPJePlate uses an aluminium plate with embossed black characters on a white background and a green identifier strip. The Teksi Madani plate suggests that the same broad format can be adapted for other vehicle classes. Reports have mentioned possible silver, black or yellow identifiers for different powertrains, but JPJ has not confirmed those colours. Treat all proposed colour combinations as speculation until official specifications are published."
      },
      {
        heading: "When could JPJePlate become available for all new cars?",
        body: "Our best estimate is that 2027 is the earliest realistic watch window, not a confirmed launch date. The first JPJePlate procurement exercise began in 2023 and the EV plate launched in September 2024, roughly a year later. If the new RFP follows a similar path after proposals close in October 2026, a phased introduction during 2027 is plausible. A broader programme is more complex, however, so testing, supplier selection, dealer readiness, production capacity and final regulations could push implementation later."
      },
      {
        heading: "Why Malaysia is standardising vehicle plates",
        body: "A consistent plate format can improve legibility and enforcement while reducing non-compliant decorative plates and opportunities for vehicle cloning. The current JPJePlate also combines controlled production with security and identification features. Expanding that framework would give JPJ a common standard across more newly registered vehicles."
      },
      {
        heading: "Can you order an ICE or hybrid JPJePlate from eplate.my now?",
        body: "Not yet. eplate.my is an independent service and is not JPJ or a government website. We currently accept orders only for eligible ZEV/EV vehicles under the existing JPJePlate programme. We will update this guide when JPJ confirms the launch date, eligibility, pricing and ordering rules for petrol, diesel and hybrid vehicles."
      }
    ],
    faqs: [
      {
        question: "Is JPJePlate available for petrol or diesel cars in Malaysia now?",
        answer: "No public ordering launch has been announced for petrol or diesel cars. JPJ's RFP is an early procurement step for a possible wider rollout."
      },
      {
        question: "When will JPJePlate be available for hybrid cars?",
        answer: "JPJ has not confirmed a date. Based on the earlier EV rollout, 2027 is a plausible earliest watch window, but this is only an estimate and implementation could take longer."
      },
      {
        question: "Will existing cars have to replace their current number plates?",
        answer: "No such requirement has been announced. Earlier government statements indicated that standardisation would focus on newly registered vehicles and existing vehicles could retain their current plates."
      },
      {
        question: "Is eplate.my an official JPJ website?",
        answer: "No. eplate.my is an independent service that helps eligible customers order a JPJePlate and have it fitted."
      }
    ]
  },
  {
    slug: "how-unique-tid-secures-jpjeplate-rfid",
    category: "Basics",
    title: "How a unique TID secures JPJePlate RFID",
    description: "Learn how JPJePlate RFID security uses a unique TID, EPC data, and official enrolment to reduce cloning and improve vehicle identification.",
    summary: "How a chip’s own identity makes a copied plate easier to spot.",
    answer: "Every RFID chip carries its own fixed identity, called a TID. When that identity is matched to the plate and vehicle record, copying the printed number alone is not enough.",
    datePublished: "2026-05-19",
    dateModified: "2026-05-19",
    citation: "https://www.timeteccloud.com/blog/how-the-unique-tid-secures-jpj-eplate-rfid-technology/",
    sections: [
      { body: "JPJePlate is not only a different-looking plate. Its security model depends on a controlled plate set, RFID identity, QR-linked serial information, and installation through the official channel." },
      { heading: "What TID means", body: "TID is a chip identity used in RFID systems. For drivers, the practical point is that the plate identity should match the vehicle record rather than being treated as a decorative accessory." },
      { heading: "Why authorised installation matters", body: "A plate that looks right can still fail the official process if the RFID and records are not correctly matched. Avoid unofficial replacements or shortcuts." }
    ]
  },
  {
    slug: "jpjeplate-johor-bahru-guide",
    category: "Local",
    title: "JPJePlate in Johor Bahru: what drivers need to know",
    description: "A Johor Bahru driver guide to ordering a JPJePlate, the documents to prepare, the price and fitting in Permas Jaya.",
    summary: "How ordering online and fitting in Permas Jaya works.",
    answer: `Order online from anywhere in Johor, then visit our Permas Jaya workshop once for fitting. It costs ${price} per car.`,
    datePublished: "2026-05-03",
    dateModified: "2026-12-22",
    sections: [
      { heading: "One visit only", body: "You don’t need to come in to order. Your plates are delivered to our workshop, and we contact you when they arrive." },
      { heading: "How to order", body: "Enter your email, upload your VOC (Geran), fill in your car details and pay online. If it is not with you, pay first and upload it later. We check everything against it before we submit your order." },
      { heading: "What to have ready", body: "Keep these beside you when you order:", bullets: ["Your plate number.", "A clear photo or PDF of your VOC (Geran).", "The owner’s IC or company (SSM) number."] },
      { heading: "Where to go", body: "One Auto Motoring Sdn. Bhd., 34 Jalan Permas 9/7, Permas Jaya, 81750 Johor Bahru. We open Monday to Friday 9am to 6pm and Saturday 9am to 1pm." }
    ]
  },
  {
    slug: "eplate-price-malaysia-rm150",
    category: "Price",
    title: "How much does an eplate cost in Malaysia?",
    description: `What an installed JPJePlate costs in Johor Bahru, what ${price} covers and what to check before you pay any installer.`,
    summary: "What you pay, what it covers and what to check first.",
    answer: `With eplate.my you pay ${price} per car. That covers front and rear plates, order handling, delivery to our workshop, fitting and an invoice.`,
    datePublished: "2026-05-03",
    dateModified: "2026-12-22",
    sections: [
      { heading: `What ${price} covers`, body: "The price is for one car and includes everything from order to fitting.", bullets: ["Front and rear plates for your number, an RFID windscreen sticker and security screws.", "A check of your details against your VOC (Geran).", "Your order submitted to JPJePlate.", "Delivery to our workshop in Permas Jaya.", "Fitting of both plates.", "An invoice for your records."], link: { href: "/jpjeplate-price-malaysia/", label: "Price breakdown and replacement prices" } },
      { heading: "Why prices differ between installers", body: "The plate set has an official price. Installers then set their own fee for handling and fitting, so two workshops can quote different totals for the same plates." },
      { heading: "What to ask before you pay", body: "Check what the total includes before comparing prices.", bullets: ["Is fitting included?", "Are both plates included?", "Is delivery extra?", "Will I get an invoice?", "Is my car eligible?"] },
      { heading: "When you pay", body: "You pay on this website when you order, by online banking or DuitNow QR. We submit your order within 1 working day of having your payment and correct details." }
    ],
    faqs: [priceQuestion]
  },
  {
    slug: "documents-needed-for-jpjeplate",
    category: "Ordering",
    title: "Documents needed to order a JPJePlate",
    description: "The documents and car details you need to order a JPJePlate in Malaysia, why each one is needed and how to take a clear photo.",
    summary: "One document and one number to have ready before you start.",
    answer: "Have a clear photo or PDF of your VOC (Geran) ready, plus the owner’s IC or company (SSM) number. With us, you don’t need to send a copy of your MyKad.",
    datePublished: "2026-05-03",
    dateModified: "2026-12-22",
    sections: [
      { heading: "Why each one is needed", body: "Every detail ties the plates to the right car and owner.", bullets: ["VOC (Geran): confirms the plate number, owner and car.", "IC or SSM number: JPJePlate checks it against the registered owner."] },
      { heading: "Taking a clear photo", body: "Lay the document flat in good light. Avoid glare and check that every word is readable. Blurry photos are a common cause of delay." },
      { heading: "Sharing your documents safely", body: "Only send your MyKad and grant to an installer you have chosen, and only when they ask for them to place your order. With us, you upload your VOC (Geran) in the order form, or through a link we email you. Only you and our authorised staff can open it, and we never ask for a copy of your MyKad." },
      { heading: "Keep records", body: "Keep your invoice and our emails in one place. They help if you ever need a replacement." }
    ]
  },
  {
    slug: "what-is-jpjeplate",
    category: "Basics",
    title: "What is JPJePlate? Malaysia’s electronic number plate",
    description: "JPJePlate is JPJ’s standard number plate for electric cars. See what the parts are for, its size and warranty, and which cars must have it.",
    summary: "Malaysia’s standard electronic number plate, in plain words.",
    answer: "JPJePlate is JPJ’s standard number plate, with an RFID chip built in. Today it is only for battery-electric and hydrogen cars. Many people call it an eplate, a JPJ plate or an EV plate.",
    datePublished: "2026-05-03",
    dateModified: "2026-12-23",
    plate: true,
    citation: "https://jpjeplate.jpj.gov.my/faqs/",
    citationLabel: "JPJePlate official questions and answers",
    sections: [
      { heading: "Which cars use JPJePlate?", body: "It depends on what powers your car and when it was registered.", table: { head: ["Your car", "JPJePlate"], rows: [["Battery-electric or hydrogen, registered on or after 9 September 2024", "Compulsory"], ["Battery-electric or hydrogen, registered before that date", "Optional until further notice"], ["Petrol, diesel, hybrid and plug-in hybrid", "Not available yet"], ["Electric motorcycles", "Not included yet"]] } },
      { heading: "How is it different from an ordinary plate?", body: "Ordinary plates come from many shops, so the lettering and spacing can vary. JPJePlate has one fixed format, which is easier to read and harder to copy.", table: { head: ["Ordinary plate", "JPJePlate"], rows: [["Black, with white characters", "White, with raised black characters and a green strip"], ["Made by many plate shops", "Ordered and fitted by an authorised installer"], ["No electronic chip", "RFID chip built in"], ["No standard security features", "QR code, hologram strip and laser-engraved serial number"]] } },
      { heading: "What are the RFID chip and QR code for?", body: "They help show that a plate is genuine. The RFID chip lets the car be identified electronically, and the serial number and QR code tie each plate to its record. A set also comes with an RFID sticker for your windscreen.", link: { href: "/blog/jpjeplate-features-rfid-safety/", label: "Every JPJePlate feature explained" } },
      { heading: "Is it the same as the Touch ’n Go RFID sticker?", body: "No. The sticker in a JPJePlate set is for identifying your car. A Touch ’n Go RFID tag is a separate product for paying tolls, so keep it if you use one." },
      { heading: "What size is it?", body: "About 52 cm by 11 cm, for both the front and the rear. There is no square version. Long registration numbers use smaller lettering on the same size of plate." },
      { heading: "Will my registration number change?", body: "No. Your new plates carry the number your car already has. An “EV” series number is a separate thing that you can choose to buy, and you don’t need one.", link: { href: "/blog/ev-number-plate-malaysia/", label: "EV plates and EV numbers explained" } },
      { heading: "How long is the warranty?", body: "JPJePlate gives these official warranty periods:", table: { head: ["Problem", "Warranty"], rows: [["Rust", "10 years"], ["Loss of RFID data", "10 years"], ["RFID stops working", "7 years"], ["Peeling or fading", "5 years"]] } },
      { heading: "How do you get one?", body: `You can’t buy it directly from JPJ. An authorised installer orders the plates and fits them. The official set is RM${site.pricing.officialPlatePrice}, and installers charge for their service on top. With eplate.my the total is ${price}, fitted in Permas Jaya, Johor Bahru.`, link: { href: "/jpjeplate-price-malaysia/", label: "See the full price breakdown" } }
    ],
    faqs: [
      { question: "Is an eplate the same as JPJePlate?", answer: "Yes. JPJePlate is the official name. Eplate, JPJ plate and EV plate are everyday names for it." },
      { question: "Can a petrol or hybrid car get JPJePlate?", answer: "Not yet. JPJ is looking at plates for more vehicle types, but it has not announced a start date." },
      { question: "Can I fit JPJePlate myself?", answer: "No. An authorised installer has to order and fit it." }
    ]
  },
  {
    slug: "jpjeplate-features-rfid-safety",
    category: "Basics",
    title: "JPJePlate features: RFID, safety and anti-counterfeit design",
    description: "The security features on a JPJePlate, from the RFID chip and QR code to one-way screws, and what each one is for.",
    summary: "What each part of the plate is for.",
    answer: "The front plate and windscreen sticker carry RFID. The plates also have a QR code, a laser-engraved serial number, a holographic strip and one-way screws.",
    datePublished: "2026-05-03",
    dateModified: "2026-12-16",
    sections: [
      { heading: "Features you can see", body: "Look closely at a real JPJePlate and you will find:", bullets: ["The Malaysian flag and MAL mark on a green band.", "A holographic strip beside the band.", "Embossed characters, raised from the plate.", "A laser-engraved serial number and QR code.", "One-way security screws at each end."] },
      { heading: "Features you can’t see", body: "An RFID chip sits inside the front plate, and another in the windscreen sticker. They let the car be identified electronically." },
      { heading: "What it means for you", body: "The surface reflects headlights, so the number is clearer at night. The characters can’t peel off like glued letters. And a simple copy of your number is easier to spot." }
    ]
  },
  {
    slug: "jpjeplate-delivery-installation-timeline",
    category: "Ordering",
    title: "JPJePlate delivery and installation timeline",
    description: "How long a JPJePlate takes from order to fitting in Johor Bahru, and what can slow it down.",
    summary: "What happens after you order, and what can slow it down.",
    answer: "We submit within 1 working day of having your payment and documents. Plates usually reach our workshop 3 to 7 working days later, and fitting takes minutes.",
    datePublished: "2026-05-03",
    dateModified: "2026-12-22",
    sections: [
      { heading: "What can cause a delay", body: "Most delays happen before the order is submitted.", bullets: ["Blurry or missing documents.", "A detail that doesn’t match the grant.", "Public holidays and weekends.", "Payment not yet confirmed."] },
      { heading: "When your plates arrive", body: "We email you to choose a fitting time during workshop hours. Bring the car the plates were ordered for." },
      { heading: "While you wait", body: "Keep driving with your current plates. You don’t need to leave the car with us." }
    ]
  },
  {
    slug: "lost-damaged-jpjeplate-replacement",
    category: "After fitting",
    title: "Lost or damaged JPJePlate: what should you do?",
    description: "What to do if your JPJePlate is lost, stolen, loose or damaged, and what not to try yourself.",
    summary: "What to do first, and what not to try yourself.",
    answer: "Take photos, keep your vehicle grant nearby and contact the installer who fitted your plates.",
    datePublished: "2026-05-03",
    dateModified: "2026-12-22",
    sections: [
      { heading: "If it is loose or cracked", body: "Don’t drill, cut or repaint it. Bring the car in so the mounting can be checked." },
      { heading: "If it is lost or stolen", body: "Act quickly, because someone else could use your number. Ask your installer or JPJ whether your case needs a police report before you order a replacement. Have your car details ready." },
      { heading: "What a replacement costs", body: "Order the part you need on this website. Fitting at our workshop in Permas Jaya is included.", bullets: [`Rear plate: RM${ITEMS.rear.price}.`, `Front plate: RM${ITEMS.front.price}.`, `Front and rear plates: RM${ITEMS.both.price}.`, `RFID sticker: RM${ITEMS.rfid.price}.`, `RFID sticker and rear plate: RM${ITEMS.rfid_rear.price}.`, `RFID sticker and front plate: RM${ITEMS.rfid_front.price}.`] },
      { heading: "Avoid unofficial copies", body: "A copy from a plate shop won’t carry the RFID chip or the serial number linked to your car." }
    ]
  },
  {
    slug: "authorised-jpjeplate-installer-malaysia",
    category: "Ordering",
    title: "How to choose a JPJePlate installer in Malaysia",
    description: "Questions to ask before you choose a JPJePlate installer in Malaysia, from price and documents to fitting and support.",
    summary: "The questions worth asking before you pay.",
    answer: "Choose an installer who checks your car first, gives one clear total, says where fitting happens and gives you an invoice.",
    datePublished: "2026-05-03",
    dateModified: "2026-12-16",
    sections: [
      { heading: "Questions to ask", body: "You should get a straight answer to each of these:", bullets: ["What is included in the price?", "Is my car eligible today?", "How will you handle my grant and MyKad?", "Where are the plates fitted, and by whom?", "How will I know when they arrive?"] },
      { heading: "Warning signs", body: "Be careful if someone offers a JPJePlate for a petrol, diesel or hybrid car, or offers to post you plates to fit yourself." },
      { heading: "Keep proof", body: "Keep your payment receipt, invoice and messages about the fitting." }
    ]
  }
];

export function getBlogPost(slug: string) {
  return blogPosts.find((post) => post.slug === slug);
}
