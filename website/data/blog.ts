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
  sections: Array<{ heading?: string; body: string; bullets?: string[]; table?: SectionTable; link?: { href: string; label: string }; /** Our view, not something JPJ has said. */ opinion?: boolean }>;
  /** The guide is about cars we can’t take orders for, so the order button says who it is for. */
  notOrderable?: boolean;
  /** Shows the sample plate, or the taxi plate, under the short answer. */
  plate?: boolean | "taxi";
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
    slug: "handal-ceria-jpjeplate",
    category: "Basics",
    title: "Handal Ceria: the company that supplies JPJePlate",
    description: "Handal Ceria Sdn. Bhd. is the company appointed to supply JPJePlate in Malaysia. See what it does, how orders reach it and who to contact for help.",
    summary: "What the company does, and who to contact.",
    answer: "Handal Ceria Sdn. Bhd. is the Malaysian company appointed to supply JPJePlate and handle its orders. It makes the plates and sends them to authorised installers. Car owners order through an installer, not from the company.",
    datePublished: "2027-01-01",
    dateModified: "2027-01-01",
    citation: "https://jpjeplate.jpj.gov.my/faqs/",
    citationLabel: "JPJePlate official questions and answers",
    secondaryCitation: "https://jpjeplate.jpj.gov.my/terma-penggunaan/",
    secondaryCitationLabel: "JPJePlate website terms",
    moreSources: [
      { url: "https://jpjeplate.jpj.gov.my/polisi-privasi/", label: "JPJePlate website privacy policy" },
      { url: "https://paultan.org/2024/09/09/jpjeplate-for-evs-launched-euro-style-embossed-design-with-malaysia-flag-embedded-rfid-rm98/", label: "Paul Tan on the JPJePlate launch" },
      { url: "https://handalceria.com.my/contact-us/", label: "Handal Ceria contact page" },
      { url: "https://soyacincau.com/2026/07/03/malaysia-taxi-jpjeplate-standard-design/", label: "SoyaCincau on the taxi plate" }
    ],
    sections: [
      { heading: "Handal Ceria at a glance", body: "These details come from the official JPJePlate website, Handal Ceria’s own website and news reports.", table: { head: ["Company", "Handal Ceria Sdn. Bhd."], rows: [["Registration number", "200401035161 (673670-K)"], ["Business address", "Tebrau IV industrial area, Johor Bahru"], ["Plate production", "Jalan 51A/225, Petaling Jaya"], ["Technology", "Tönnjes, Germany"]] } },
      { heading: "What does Handal Ceria do?", body: "It looks after JPJePlate from order to delivery:", bullets: ["Runs the official JPJePlate website, where installers place orders.", "Makes the plates with each car’s number.", "Sends them to installers across Malaysia."] },
      { heading: "Is Handal Ceria part of JPJ?", body: "No. It is a private company. JPJ is the government department that sets the number plate rules, and Handal Ceria is its appointed supplier." },
      { heading: "Why is there only one supplier?", body: "The official website says JPJePlate began as a pilot project for new electric and hydrogen cars, and one company was chosen to keep it controlled and organised. It also says more suppliers will be considered later." },
      { heading: "Does it make the taxi plates too?", body: "Yes. SoyaCincau reported in July 2026 that Handal Ceria also makes the JPJePlate with red letters for the new taxis.", link: { href: "/blog/taxi-jpjeplate-get-number-plate/", label: "About the taxi plate" } },
      { heading: "Can you buy a plate from Handal Ceria directly?", body: "No. The official website says car owners must go through an authorised installer, who places the order and fits the plates. For a new car, that is often your dealer.", link: { href: "/blog/authorised-jpjeplate-installer-malaysia/", label: "How to choose an installer" } },
      { heading: "How does a shop become an authorised installer?", body: "Registered vehicle dealers, car makers and accessories shops can apply on the official website. They then attend training and pass a quiz." },
      { heading: "Who should you contact?", body: "It depends on what you need.", bullets: ["Your order or fitting: the installer you ordered from.", "Questions about JPJePlate itself: supportjpjeplate@jpj.gov.my, the official support email."], link: { href: site.workshop.jpjListUrl, label: "See the official list of authorised installers" } },
      { heading: "Is eplate.my part of Handal Ceria?", body: "No. eplate.my is run by One Auto Motoring Sdn. Bhd., an authorised installer in Permas Jaya, Johor Bahru. We are a separate company, and this guide was not written or approved by Handal Ceria or JPJ." }
    ],
    faqs: [
      { question: "Who makes JPJePlate in Malaysia?", answer: "Handal Ceria Sdn. Bhd., the company appointed to supply it." },
      { question: "Can I collect my plates from Handal Ceria?", answer: "Self-collection is offered to installers, not car owners. Your installer receives the plates and fits them." }
    ]
  },
  {
    slug: "how-to-spot-fake-jpjeplate",
    category: "Basics",
    title: "How to tell if a JPJePlate is genuine or fake",
    description: "Fake JPJePlates have been sold in Malaysia. Check these simple signs, from the QR code to who fitted it, before you pay for a plate or buy a used EV.",
    summary: "Simple checks before you pay, or when you buy a used EV.",
    answer: "Start with who is selling it. A genuine JPJePlate is ordered and fitted by an authorised installer. Then look for raised letters, a holographic stripe, a laser-engraved serial number and a QR code.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    plate: true,
    citation: "https://jpjeplate.jpj.gov.my/faqs/",
    citationLabel: "JPJePlate official questions and answers",
    secondaryCitation: "https://malaymail.com/news/malaysia/2025/12/29/counterfeit-jpjeplates-hit-the-streets-throwing-jpjs-standardisation-drive-into-chaos/203632",
    secondaryCitationLabel: "Malay Mail on fake plates, December 2025",
    moreSources: [
      { url: "https://paultan.org/2025/02/07/jpjeplate-for-evs-plate-design-being-replicated-and-used-on-ice-vehicles-which-is-not-legally-allowed/", label: "Paul Tan on a copied plate" }
    ],
    sections: [
      { heading: "Are there fake JPJePlates?", body: "Yes. In December 2025, Malay Mail carried a SoyaCincau report that some accessory shops were offering copies in aluminium or acrylic. It said the copies did not have the security features or RFID chip of the real plate." },
      { heading: "What to look for on the plate", body: "A genuine set has all of these:", bullets: ["Letters and numbers raised from the metal, not glued or printed on.", "The Malaysian flag and MAL on a green strip.", "A holographic stripe beside the strip.", "A laser-engraved serial number.", "A QR code near the bottom right corner.", "An RFID sticker on the windscreen."], link: { href: "/blog/jpjeplate-features-rfid-safety/", label: "What each feature is for" } },
      { heading: "Signs that it is a copy", body: "Be careful if you see any of these:", bullets: ["The plate is acrylic, or has a mirror finish.", "It is a square plate with two rows. JPJePlate doesn’t come in that shape.", "There is no QR code or serial number.", "It is on a private petrol, diesel or hybrid car.", "The seller will post it to you to fit yourself."] },
      { heading: "Small letters don’t mean it is fake", body: "Longer numbers are made with a smaller letter size, and that is allowed.", link: { href: "/blog/jpjeplate-saman-small-letters/", label: "Why some plates have small letters" } },
      { heading: "Can you check the RFID chip or QR code yourself?", body: "Not the chip. It can only be read with special equipment. The QR code holds the registration number and the serial number, so both should match the plate. A match is a good sign, but it is not proof by itself." },
      { heading: "Check before you pay", body: "This is the safest check, because it doesn’t depend on how the plate looks.", bullets: ["Find the shop on the official list of authorised installers.", "Ask for an invoice with your registration number.", "Make sure they will fit the plates for you."], link: { href: site.workshop.jpjListUrl, label: "See the official list of authorised installers" } },
      { heading: "Buying a used EV?", body: "Check that the number on the plates matches the VOC (Geran). Ask the seller for the plate invoice, and look for the RFID sticker on the windscreen." },
      { heading: "What if you already have a copy?", body: "Take it off the road and get a genuine set. A copy doesn’t follow the plate rules, so you could get a saman. If your car is electric, an authorised installer can order the right plates for you.", link: { href: "/blog/ev-number-plate-malaysia/", label: "How to get an EV number plate" } }
    ],
    faqs: [
      { question: "Can I buy a JPJePlate on Shopee or Lazada?", answer: "A genuine one can’t be bought by itself and posted to you. An authorised installer has to order it and fit it." },
      { question: "How do I know if my installer is authorised?", answer: "Search for the shop’s name on the official JPJePlate website." },
      { question: "Who can I ask if I’m not sure?", answer: "Email supportjpjeplate@jpj.gov.my, the official support address." }
    ]
  },
  {
    slug: "jpjeplate-saman-small-letters",
    category: "Rules",
    title: "Can you get a saman for a genuine JPJePlate?",
    description: "An EV owner got a saman because the letters on a genuine JPJePlate looked too small. See why two letter sizes are allowed and what to do if it happens to you.",
    summary: "Why some plates have small letters, and what to do about a saman.",
    answer: "It has happened. In March 2026 an EV owner said they got a saman because the letters on their original JPJePlate were too small. But JPJePlate comes in two approved letter sizes, so small letters alone don’t make a plate illegal.",
    datePublished: "2026-12-25",
    dateModified: "2026-12-25",
    citation: "https://paultan.org/2026/03/18/ev-owner-gets-saman-for-small-font-jpjeplate-but-its-legal-two-font-sizes-are-in-use-for-the-dedicated-plate/",
    citationLabel: "Paul Tan on the saman, March 2026",
    secondaryCitation: "https://jpjeplate.jpj.gov.my/faqs/",
    secondaryCitationLabel: "JPJePlate official questions and answers",
    moreSources: [
      { url: "https://paultan.org/2024/10/24/jpjeplate-to-have-small-font-version-for-9-13-chars-future-special-number-plates-will-not-exceed-13-chars/", label: "Paul Tan on the two letter sizes" },
      { url: "https://paultan.org/2025/01/22/honda-city-driver-using-non-standard-number-plate-to-spell-her-name-receives-jpj-saman/", label: "Paul Tan on the number plate rule" }
    ],
    sections: [
      { heading: "What happened?", body: "The owner shared the story on Facebook, and Paul Tan’s Automotive News reported it on 18 March 2026. The saman said the plate did not follow the specifications because the lettering was too small. The owner said it was an original plate. They went to the police station to cancel the saman, but were told they would have to take it to court." },
      { heading: "Which letter sizes are allowed?", body: "There are two. The plate itself is the same size, 52 cm by 11 cm.", table: { head: ["Length of the number", "Letter size"], rows: [["Up to 8 characters", "Normal"], ["9 to 13 characters", "Small"]] } },
      { heading: "Do spaces count?", body: "Yes. The official website says the letter size depends on the total number of characters, including spaces. So a number can need small letters even when it has only 8 letters and digits." },
      { opinion: true, heading: "Why this plate had small letters", body: "The report says the number had 8 letters and digits, set out like XXX XXXX X. With the two spaces, that makes 10. We think this is why it was made with small letters, but nobody has confirmed it." },
      { heading: "How did it end?", body: "We don’t know. Handal Ceria, which supplies the plates, told Paul Tan that the matter had been passed to JPJ. We found no later report on the result." },
      { heading: "What should you do if it happens to you?", body: "Stay calm and polite, and collect your proof. This is general information, not legal advice.", bullets: ["Take clear photos of both plates, including the QR code and serial number.", "Find your invoice or order record for the plates.", "Ask the installer who fitted them to confirm the order.", "Email supportjpjeplate@jpj.gov.my and explain what happened.", "Check the date on the saman, and ask the office that issued it how to dispute it."] },
      { heading: "When can a plate really get you a saman?", body: "When it doesn’t follow the rules. The rule JPJ used in a 2025 case in Kedah covers plates that are not displayed properly or not clear to read, with a compound of up to RM300. Don’t change the spacing, paint the letters or cover any part of the plate." }
    ],
    faqs: [
      { question: "Are small letters on a JPJePlate legal?", answer: "Yes, if the plate is genuine and was made that way. The small size is meant for numbers with 9 to 13 characters, counting spaces." },
      { question: "Can I choose the letter size?", answer: "No. It depends on the length of your number." },
      { question: "Does JPJePlate protect me from a number plate saman?", answer: "Not always, as this case shows. Keep your invoice so you can show that the plate is genuine." }
    ]
  },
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
    slug: "taxi-jpjeplate-get-number-plate",
    notOrderable: true,
    category: "News",
    title: "Taxi JPJePlate: Malaysia’s new plate with red letters",
    description: "Malaysia’s new taxis use a white JPJePlate with red letters, a grey strip and GET numbers. See what it means and which taxis have it.",
    summary: "What the red letters and GET numbers mean.",
    answer: "Malaysia’s new taxi plate is a JPJePlate with red letters on a white background and a grey strip. It launched on 3 July 2026 with the Teksi Madani programme, on numbers that start with GET.",
    datePublished: "2026-12-23",
    dateModified: "2026-12-23",
    plate: "taxi",
    citation: "https://paultan.org/2026/07/03/teksi-madani-gets-new-ev-style-jpjeplate-get-series-with-white-plate-red-lettering-and-grey-tag/",
    citationLabel: "Paul Tan on the taxi plate",
    secondaryCitation: "https://soyacincau.com/2026/07/03/malaysia-taxi-jpjeplate-standard-design/",
    secondaryCitationLabel: "SoyaCincau on the design",
    moreSources: [
      { url: "https://autobuzz.my/2026/07/03/after-evs-taxis-are-next-to-get-the-jpjeplate/", label: "AutoBuzz on taxis getting JPJePlate" },
      { url: "https://www.malaymail.com/news/malaysia/2026/08/07/taxi-drivers-can-replace-vehicles-with-models-other-than-proton-s70-says-apad/230497", label: "Malay Mail on existing taxis" }
    ],
    sections: [
      { heading: "Is the taxi plate red?", body: "The letters and the edge are red, but the plate itself is white. The first Teksi Madani cars are also painted red, which may be why it gets called the red plate." },
      { heading: "How is it different from the EV plate?", body: "The size, lettering style and format are the same. The colours tell you what kind of vehicle it is.", table: { head: ["", "Taxi plate", "EV plate"], rows: [["Background", "White", "White"], ["Letters", "Red", "Black"], ["Strip on the left", "Grey", "Green"], ["Numbers", "Start with GET", "The car’s own number"]] } },
      { heading: "What does GET mean?", body: "News reports say it stands for Gabungan E-hailing dan Teksi, or combined e-hailing and taxi. Older taxis have black letters on a white plastic plate, with numbers that start with H." },
      { heading: "Which taxis have it?", body: "It was launched on the Proton S70 used for Teksi Madani, the government’s taxi renewal programme. The programme reached Sarawak and Sabah in September 2026. Taxi drivers may also pick other car models, but we found no news on whether those cars get GET numbers too." },
      { heading: "Do older taxis have to change plates?", body: "We found no rule that says so. The transport agency APAD says taxis that are not replaced can keep running until they reach their age limit." },
      { heading: "How much does it cost?", body: "No price for taxis had been announced when the plate launched. The RM98 official price is for the EV plate set." },
      { heading: "Can a private car use this plate?", body: "No. It is made for taxis. Private electric cars use the version with black letters and a green strip.", link: { href: "/blog/ev-number-plate-malaysia/", label: "EV number plate rules and price" } },
      { heading: "What does it mean for petrol cars?", body: "The Teksi Madani Proton S70 runs on petrol, so JPJePlate is no longer only for electric cars. Private petrol, diesel and hybrid cars still can’t get one.", link: { href: "/blog/jpjeplate-ice-hybrid-malaysia-rollout/", label: "When normal cars could get JPJePlate" } }
    ],
    faqs: [
      { question: "Can I order a taxi JPJePlate from eplate.my?", answer: "No. We only take orders for battery-electric and hydrogen cars. Taxi drivers should ask APAD or their Teksi Madani dealer." },
      { question: "Do e-hailing cars need the GET plate?", answer: "We found no rule that says private cars used for e-hailing must change to it." }
    ]
  },
  {
    slug: "jpjeplate-ice-hybrid-malaysia-rollout",
    notOrderable: true,
    category: "News",
    title: "JPJePlate for petrol, diesel and hybrid cars: what we know and what we expect",
    description: "Can normal cars get JPJePlate? Not yet. See what JPJ has confirmed for petrol, diesel and hybrid cars, and our view on dates, colours and price.",
    summary: "What is confirmed for normal cars, and our guess at what comes next.",
    answer: "Not yet. JPJ plans to add more vehicle types, and asked companies for proposals in September 2026. It has not announced a start date, price or design for petrol, diesel or hybrid cars.",
    datePublished: "2026-09-04",
    dateModified: "2026-12-23",
    citation: "https://www.facebook.com/share/p/19U51VF8TS/",
    citationLabel: "JPJ’s request for proposals on Facebook",
    secondaryCitation: "https://jpjeplate.jpj.gov.my/faqs/",
    secondaryCitationLabel: "JPJePlate official questions and answers",
    moreSources: [
      { url: "https://paultan.org/2026/09/03/jpj-eplate-new-request-for-proposal-rfp-issued-for-ice-hybrid-oku-and-trade-vehicle-licence-plates/", label: "Paul Tan on the plan for all new cars" },
      { url: "https://paultan.org/2025/02/07/jpjeplate-for-evs-plate-design-being-replicated-and-used-on-ice-vehicles-which-is-not-legally-allowed/", label: "Paul Tan on copied plates" }
    ],
    image: {
      src: "/images/blog/jpj-rfp-special-plates-2026.png",
      alt: "Official JPJ 2026 request for proposal notice for special number plates covering ZEV, ICE, hybrid, OKU and trade plate vehicles",
      caption: "JPJ's official notice for the proposed Rekaan Plat Khas programme. Image: Jabatan Pengangkutan Jalan Malaysia.",
      width: 1179,
      height: 725
    },
    sections: [
      { heading: "What is confirmed", body: "These points come from JPJ or from plates already on the road.", bullets: ["JPJ says other types of vehicles will be added, and it will announce when.", "Its September 2026 notice covers petrol, diesel, hybrid, electric, OKU and trade plate vehicles.", "Companies had until 30 October 2026 to send proposals.", "The colour on the left of the plate shows what the vehicle runs on.", "New Teksi Madani taxis, which run on petrol, already use a JPJePlate."], link: { href: "/blog/taxi-jpjeplate-get-number-plate/", label: "The taxi plate with red letters" } },
      { heading: "Will older cars have to change plates?", body: "No such rule has been announced. The transport minister has said cars already on the road can keep their plates, so owners don’t pay extra. Motorcycles are not part of the plan." },
      { heading: "Can I put an EV-style plate on a petrol car now?", body: "No. The current plate with a green strip is only for electric and hydrogen cars. Copies on petrol cars are not legal, and they don’t have a real RFID chip or serial number." },
      { opinion: true, heading: "When could normal cars get it?", body: "Our guess is late 2027 at the earliest. JPJ’s first request to companies came out in 2023, and the EV plate launched in September 2024, about a year later. This plan covers many more cars, so it could easily run into 2028." },
      { opinion: true, heading: "What could it look like?", body: "We expect the same white plate with black letters, and a different strip colour for each type of car. Only the first two rows are in use today. The rest are rumours in news reports.", table: { head: ["Vehicle", "Strip", "Status"], rows: [["Electric and hydrogen", "Green", "In use"], ["Teksi Madani taxi", "Grey, with red letters", "In use"], ["Petrol", "Silver", "Rumour"], ["Hybrid", "Yellow", "Rumour"], ["Diesel", "Black", "Rumour"]] } },
      { opinion: true, heading: "How much could it cost?", body: "The EV set is RM98 today, so we would expect something close to that. More suppliers could change the price. JPJ has not said anything about it." },
      { opinion: true, heading: "Who would get it first?", body: "Most likely newly registered cars, fitted by the dealer before you collect the car. That is how the EV plate started. Owners of older cars could get the choice later, as EV owners did in November 2024." },
      { heading: "What should you do now?", body: "Keep your current plates. Don’t pay anyone a deposit for a petrol, diesel or hybrid JPJePlate, because nobody can supply one yet. We don’t take orders or bookings for them either." }
    ],
    faqs: [
      { question: "Is JPJePlate available for petrol or diesel cars in Malaysia now?", answer: "Not for private cars. Only the new Teksi Madani taxis use it so far." },
      { question: "When will JPJePlate be available for hybrid cars?", answer: "JPJ has not given a date. Our own guess is late 2027 at the earliest." },
      { question: "Will existing cars have to replace their current number plates?", answer: "No such rule has been announced. The transport minister has said cars already on the road can keep their plates." },
      { question: "Is eplate.my an official JPJ website?", answer: "No. eplate.my is an independent service that helps owners of electric and hydrogen cars order a JPJePlate and have it fitted." }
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
    dateModified: "2026-12-23",
    citation: "https://www.timeteccloud.com/blog/how-the-unique-tid-secures-jpj-eplate-rfid-technology/",
    sections: [
      { body: "A JPJePlate set has an RFID chip, a QR code and a serial number. All of them must match your car's record." },
      { heading: "What TID means", body: "TID is the RFID chip's own number, set when the chip is made. Copying a plate doesn't copy this number." },
      { heading: "Why authorised installation matters", body: "A plate can look right and still fail a check if its chip doesn't match your car's record. Only an authorised installer can order a genuine set." }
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
      { heading: "How to order", body: "Upload your VOC (Geran), fill in your car details and pay online." },
      { heading: "What to have ready", body: "Keep these beside you when you order:", bullets: ["Your plate number.", "A clear photo or PDF of your VOC (Geran).", "The owner’s IC or company (SSM) number."] },
      { heading: "Where to go", body: "One Auto Motoring Sdn. Bhd., 34 Jalan Permas 9/7, Permas Jaya, 81750 Johor Bahru. We open Monday to Friday 9am to 6pm and Saturday 9am to 1pm." }
    ]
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
      { heading: "Why each one is needed", body: "JPJePlate needs to know the plates belong to your car.", bullets: ["VOC (Geran): confirms the plate number, owner and car.", "IC or SSM number: JPJePlate checks it against the registered owner."] },
      { heading: "Taking a clear photo", body: "Lay the document flat in good light. Avoid glare and check that every word is readable. Blurry photos are a common cause of delay." },
      { heading: "Sharing your documents safely", body: "Only send your MyKad and grant to an installer you have chosen, and only when they ask for them to place your order. With us, you upload your VOC (Geran) on this website, and we never ask for a copy of your MyKad." },
      { heading: "Keep records", body: "Keep your invoice and our emails in one place. They help if you ever need a replacement." }
    ]
  },
  {
    slug: "what-is-jpjeplate",
    category: "Basics",
    title: "What is JPJePlate? Malaysia’s electronic number plate",
    description: "JPJePlate is JPJ’s standard number plate for electric cars. See what the parts are for, its size and warranty, and which cars must have it.",
    summary: "What it looks like, its size and warranty, and which cars need it.",
    answer: "JPJePlate is JPJ’s standard number plate, with an RFID chip built in. For private cars, it is only for battery-electric and hydrogen models today. Many people call it an eplate, a JPJ plate or an EV plate.",
    datePublished: "2026-05-03",
    dateModified: "2026-12-23",
    plate: true,
    citation: "https://jpjeplate.jpj.gov.my/faqs/",
    citationLabel: "JPJePlate official questions and answers",
    sections: [
      { heading: "Which cars use JPJePlate?", body: "It depends on what powers your car and when it was registered.", table: { head: ["Your car", "JPJePlate"], rows: [["Battery-electric or hydrogen, registered on or after 9 September 2024", "Compulsory"], ["Battery-electric or hydrogen, registered before that date", "Optional until further notice"], ["New Teksi Madani taxis", "Their own version, with red letters"], ["Private petrol, diesel, hybrid and plug-in hybrid", "Not available yet"], ["Electric motorcycles", "Not included yet"]] } },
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
      { heading: "Questions to ask", body: "Ask these before you pay:", bullets: ["What is included in the price?", "Is my car eligible today?", "How will you handle my grant and MyKad?", "Where are the plates fitted, and by whom?", "How will I know when they arrive?"] },
      { heading: "Warning signs", body: "Be careful if someone offers a JPJePlate for a petrol, diesel or hybrid car, or offers to post you plates to fit yourself." },
      { heading: "Keep proof", body: "Keep your payment receipt, invoice and messages about the fitting." }
    ]
  }
];

export function getBlogPost(slug: string) {
  return blogPosts.find((post) => post.slug === slug);
}
