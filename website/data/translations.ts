import type { BlogPost } from "./blog";
import { ITEMS } from "@/lib/domain";
import { site } from "./site";

/* Malay and Chinese guides. Prices come from lib/domain.ts, like the English pages. */
export type Language = "en" | "ms" | "zh";
export type TranslatedPost = Omit<BlogPost, "category"> & {
  language: "ms" | "zh";
  /** Which page this is. Pages with the same topic are translations of each other. */
  topic: Topic;
};
export type Topic = "what" | "price" | "ev";

/** hreflang value and the name shown in the language links. */
export const LANGUAGES: Record<Language, { tag: string; name: string }> = {
  en: { tag: "en", name: "English" },
  ms: { tag: "ms", name: "Bahasa Melayu" },
  zh: { tag: "zh-Hans", name: "中文" }
};
const ENGLISH: Record<Topic, string> = { what: "/blog/what-is-jpjeplate/", price: "/jpjeplate-price-malaysia/", ev: "/blog/ev-number-plate-malaysia/" };

export const LABELS = {
  ms: { locale: "ms-MY", home: "Laman utama", updated: "Dikemas kini", illustration: "Gambar contoh sahaja. Plat sebenar mengikut format JPJ.", questions: "Soalan lazim", source: "Sumber", next: "Baca seterusnya", contents: "Kandungan", language: "Bahasa", order: "Pesan plat saya", support: "Tanya di WhatsApp", note: "Borang pesanan adalah dalam bahasa Inggeris." },
  zh: { locale: "zh-CN", home: "首页", updated: "更新于", illustration: "图片仅供参考，实际车牌以 JPJ 规格为准。", questions: "常见问题", source: "资料来源", next: "继续阅读", contents: "本页内容", language: "语言", order: "订购车牌", support: "WhatsApp 咨询", note: "订购表格目前只有英文版。" }
} as const;

const price = `RM${site.pricing.packagePrice}`;
const official = `RM${site.pricing.officialPlatePrice}`;
const service = `RM${site.pricing.packagePrice - site.pricing.officialPlatePrice}`;
const rm = (item: keyof typeof ITEMS) => `RM${ITEMS[item].price}`;
const list = site.workshop.jpjListUrl;
const jpj = "https://jpjeplate.jpj.gov.my/faqs/";
const soyacincau = "https://soyacincau.com/2024/09/09/jpj-malaysia-ev-series-number-plate-jpjebid-2024/";
const leftovers = "https://paultan.org/2024/10/04/remainder-of-ev-special-number-plates-now-available-from-rm310-each-at-jpj-putrajaya-and-state-hqs/";
const singapore = "https://paultan.org/2026/12/10/new-licence-plate-design-for-evs-phevs-in-singapore-from-march-1-2027-also-mandatory-for-existing-owners/";
const dates = { datePublished: "2026-12-23", dateModified: "2026-12-23" };
const ms = { ...dates, language: "ms" as const, citation: jpj, citationLabel: "Soalan lazim rasmi JPJePlate" };
const zh = { ...dates, language: "zh" as const, citation: jpj, citationLabel: "JPJePlate 官方常见问题" };

export const translatedPosts: TranslatedPost[] = [
  {
    ...ms, topic: "what", slug: "apa-itu-jpjeplate", plate: true,
    title: "Apa itu JPJePlate? Plat nombor EV Malaysia",
    description: "JPJePlate ialah plat nombor standard JPJ untuk kereta elektrik. Ketahui rupa, fungsi RFID, saiz, waranti dan kereta yang wajib memakainya.",
    summary: "Rupa, saiz, waranti dan kereta yang wajib memakainya.",
    answer: "JPJePlate ialah plat nombor standard daripada JPJ yang mempunyai cip RFID. Bagi kereta persendirian, buat masa ini ia hanya untuk kereta elektrik bateri dan kereta hidrogen. Ramai orang memanggilnya eplate atau plat EV.",
    sections: [
      { heading: "Siapa yang perlu memakai JPJePlate?", body: "Ia bergantung pada jenis kereta dan tarikh pendaftaran.", table: { head: ["Kereta anda", "JPJePlate"], rows: [["Elektrik atau hidrogen, didaftarkan pada atau selepas 9 September 2024", "Wajib"], ["Elektrik atau hidrogen, didaftarkan sebelum tarikh itu", "Pilihan, sehingga diberitahu kelak"], ["Petrol, diesel, hibrid dan hibrid plug-in", "Belum boleh"], ["Motosikal elektrik", "Belum termasuk"]] } },
      { heading: "Apa bezanya dengan plat biasa?", body: "Plat biasa dibuat oleh banyak kedai, jadi tulisan dan jaraknya boleh berbeza. JPJePlate mempunyai satu format yang tetap.", bullets: ["Plat aluminium putih dengan huruf hitam timbul.", "Jalur hijau yang menunjukkan kereta itu tidak mengeluarkan asap.", "Bendera Malaysia dan tulisan MAL.", "Permukaan yang memantulkan cahaya, jadi nombor lebih jelas pada waktu malam."] },
      { heading: "Apa ciri keselamatannya?", body: "Ciri-ciri ini menjadikan plat lebih sukar ditiru atau dicuri.", bullets: ["Cip RFID pada plat dan pelekat RFID pada cermin depan.", "Kod QR dan nombor siri yang diukir dengan laser.", "Jalur hologram.", "Skru keselamatan."] },
      { heading: "Berapakah saiznya?", body: "Plat ini berukuran kira-kira 52 cm x 11 cm, untuk bahagian depan dan belakang. Tiada versi petak. Nombor yang panjang menggunakan huruf yang lebih kecil pada plat yang sama saiz." },
      { heading: "Adakah nombor pendaftaran saya berubah?", body: "Tidak. Plat baharu dibuat dengan nombor yang sudah ada pada kereta anda. Nombor siri EV pula ialah nombor pendaftaran khas yang berasingan, dan anda tidak perlu memilikinya.", link: { href: "/ms/nombor-plat-ev-malaysia/", label: "Beza plat EV dengan nombor siri EV" } },
      { heading: "Berapa lama warantinya?", body: "Menurut JPJePlate, tempoh waranti rasmi ialah:", table: { head: ["Masalah", "Waranti"], rows: [["Karat", "10 tahun"], ["Kehilangan data RFID", "10 tahun"], ["RFID tidak berfungsi", "7 tahun"], ["Mengelupas atau pudar", "5 tahun"]] } },
      { heading: "Bagaimana hendak mendapatkannya?", body: `Anda tidak boleh membelinya terus daripada JPJ. Pemasang sah perlu membuat pesanan dan memasangnya. Set plat rasmi berharga ${official}. Dengan eplate.my, jumlahnya ${price} termasuk pemasangan di Permas Jaya, Johor Bahru.`, link: { href: "/ms/harga-jpjeplate/", label: "Lihat pecahan harga" } }
    ],
    faqs: [
      { question: "Adakah eplate dan JPJePlate sama?", answer: "Ya. JPJePlate ialah nama rasminya. Eplate, plat EV dan plat JPJ ialah nama yang biasa digunakan orang." },
      { question: "Bolehkah kereta petrol atau hibrid memakai JPJePlate?", answer: "Belum boleh. JPJ sedang mengkaji plat untuk lebih banyak jenis kenderaan, tetapi belum mengumumkan tarikh mula." },
      { question: "Bolehkah saya memasangnya sendiri?", answer: "Tidak. JPJePlate perlu dipesan dan dipasang oleh pemasang sah." }
    ]
  },
  {
    ...ms, topic: "price", slug: "harga-jpjeplate",
    title: `Harga JPJePlate: ${price} siap pasang di Johor Bahru`,
    description: `Harga rasmi set JPJePlate ialah ${official}. Dengan eplate.my, jumlahnya ${price} siap pasang di Johor Bahru. Lihat pecahan harga dan harga plat ganti.`,
    summary: "Harga rasmi, harga siap pasang dan harga plat ganti.",
    answer: `Harga rasmi satu set JPJePlate ialah ${official}. Pemasang mengenakan bayaran perkhidmatan secara berasingan. Dengan eplate.my, anda membayar ${price} untuk sebuah kereta, termasuk plat dan pemasangan.`,
    sections: [
      { heading: `Apa yang termasuk dalam ${price}?`, body: "Harga ini untuk sebuah kereta.", table: { head: ["Perkara", "Harga"], rows: [["Set plat rasmi: plat depan, plat belakang, pelekat RFID dan skru", official], ["Perkhidmatan kami: semakan butiran, pesanan, pemasangan dan sokongan", service], ["Jumlah", price]] } },
      { heading: "Mengapa harga pemasang berbeza?", body: `Harga rasmi set plat ialah ${official}, tetapi setiap pemasang menetapkan bayaran perkhidmatannya sendiri. Tanya soalan ini sebelum membayar:`, bullets: ["Adakah harga ini termasuk plat depan dan belakang?", "Adakah pemasangan termasuk?", "Adakah penghantaran dikenakan bayaran tambahan?", "Adakah saya akan menerima invois?"] },
      { heading: "Berapakah harga plat ganti?", body: "Jika kereta anda sudah memakai JPJePlate, anda boleh menggantikan bahagian yang rosak atau hilang sahaja. Harga kami termasuk pemasangan.", table: { head: ["Bahagian", "Harga siap pasang"], rows: [["Plat belakang", rm("rear")], ["Plat depan", rm("front")], ["Plat depan dan belakang", rm("both")], ["Pelekat RFID", rm("rfid")], ["Pelekat RFID dan plat belakang", rm("rfid_rear")], ["Pelekat RFID dan plat depan", rm("rfid_front")]] } },
      { heading: "Bila dan bagaimana saya membayar?", body: "Anda membayar di laman web ini semasa membuat pesanan, melalui perbankan dalam talian atau DuitNow QR. Kami menghantar pesanan anda dalam 1 hari bekerja selepas menerima bayaran dan dokumen yang betul." },
      { heading: "Berapa lama perlu menunggu?", body: "Plat biasanya sampai ke bengkel kami dalam 3 hingga 7 hari bekerja. Kemudian, anda memilih masa untuk pemasangan di Permas Jaya, Johor Bahru." },
      { heading: "Adakah kami pemasang sah?", body: "Ya. One Auto Motoring Sdn. Bhd., Permas Jaya, berada dalam senarai pemasang sah JPJePlate di laman web JPJ. Cari “One Auto” untuk menyemaknya.", link: { href: list, label: "Buka senarai JPJ" } }
    ],
    faqs: [
      { question: `Mengapa ${price} jika harga rasmi ialah ${official}?`, answer: `${official} ialah harga rasmi set plat dan kami tidak menambah apa-apa pada harga itu. Baki ${service} ialah bayaran perkhidmatan dan pemasangan kami.` },
      { question: "Adakah nombor pendaftaran EV termasuk dalam harga ini?", answer: "Tidak. Harga ini untuk plat sahaja. Nombor siri EV dibeli secara berasingan melalui JPJ." }
    ]
  },
  {
    ...ms, topic: "ev", slug: "nombor-plat-ev-malaysia", plate: true,
    secondaryCitation: soyacincau, secondaryCitationLabel: "SoyaCincau tentang nombor siri EV",
    moreSources: [{ url: leftovers, label: "Paul Tan tentang harga nombor EV" }, { url: singapore, label: "Paul Tan tentang plat EV Singapura" }],
    title: "Nombor plat EV Malaysia: syarat, harga dan cara memohon",
    description: `Kereta elektrik mana yang wajib memakai plat EV, harga rasmi ${official}, beza dengan nombor siri EV, dan cara mendapatkannya di Johor Bahru.`,
    summary: "Siapa yang wajib, harganya dan apa itu nombor “EV”.",
    answer: `Plat nombor EV Malaysia dipanggil JPJePlate. Kereta elektrik bateri dan hidrogen yang didaftarkan mulai 9 September 2024 wajib memakainya. Kereta yang lebih lama boleh menukar jika pemilik mahu. Harga rasmi satu set ialah ${official}.`,
    sections: [
      { heading: "Kereta mana yang wajib?", body: "Syaratnya bergantung pada jenis kereta dan tarikh pendaftaran.", bullets: ["Elektrik bateri atau hidrogen, didaftarkan pada atau selepas 9 September 2024: wajib.", "Elektrik bateri atau hidrogen, didaftarkan sebelum tarikh itu: pilihan, sehingga diberitahu kelak.", "Petrol, diesel, hibrid dan hibrid plug-in: belum boleh.", "Motosikal elektrik: belum termasuk."], link: { href: "/ms/apa-itu-jpjeplate/", label: "Apa itu JPJePlate?" } },
      { heading: "Adakah nombor “EV” sama dengan plat EV?", body: "Tidak. Kedua-duanya berbeza.", bullets: ["Plat EV (JPJePlate) ialah plat putih itu sendiri. Ia memaparkan nombor yang sudah ada pada kereta anda.", "Nombor siri EV, iaitu EV 1 hingga EV 9999, ialah nombor pendaftaran khas untuk kereta elektrik. JPJ membukanya untuk bidaan pada September 2024."] },
      { heading: "Perlukah saya membeli nombor siri EV?", body: "Tidak, ia pilihan. Nombor biasa, seperti nombor J Johor, juga boleh digunakan pada plat putih. Pada tahun 2024, bidaan nombor EV di JPJeBid bermula daripada RM300, dan baki nombor kemudiannya dijual di pejabat JPJ daripada RM310. Semak dengan JPJ atau JPJeBid untuk nombor yang masih ada. Kami membekalkan dan memasang plat, tetapi tidak menjual nombor pendaftaran." },
      { heading: "Berapakah harganya?", body: `Harga rasmi ialah ${official} untuk plat depan, plat belakang, pelekat RFID cermin depan dan skru. Pemasang mengenakan bayaran perkhidmatan secara berasingan. Dengan eplate.my, jumlahnya ${price} siap pasang di Johor Bahru.`, link: { href: "/ms/harga-jpjeplate/", label: "Lihat pecahan harga" } },
      { heading: "Bagaimana hendak mendapatkannya?", body: "Untuk kereta baharu, tanya pengedar kereta anda dahulu, kerana plat biasanya dipasang sebelum anda mengambil kereta. Untuk kereta yang sudah di jalan raya:", bullets: ["Pilih pemasang daripada senarai pemasang sah JPJ.", "Hantar VOC (Geran) supaya butiran boleh disemak.", "Buat bayaran dan tunggu plat siap.", "Bawa kereta ke bengkel untuk pemasangan."] },
      { heading: "Pemasangan di Johor Bahru", body: "Kami ialah One Auto Motoring di Permas Jaya, dan kami berada dalam senarai pemasang sah JPJePlate. Plat biasanya sampai dalam 3 hingga 7 hari bekerja selepas pesanan dihantar. Anda hanya perlu datang sekali untuk pemasangan.", link: { href: list, label: "Lihat senarai pemasang sah JPJ" } },
      { heading: "Jika plat hilang atau rosak", body: "Anda boleh menggantikan plat depan, plat belakang atau pelekat RFID sahaja. JPJ meminta laporan polis jika plat hilang atau dicuri, dan gambar jika plat rosak." },
      { heading: "Adakah plat EV Singapura sama?", body: "Tidak. Singapura memperkenalkan platnya sendiri, dengan huruf putih pada latar biru tua, untuk kereta elektrik dan hibrid plug-in yang didaftarkan mulai 1 Mac 2027. Pemilik kereta sedia ada di sana diberi masa sehingga 29 Februari 2028. Kami tidak membekalkan plat Singapura." }
    ],
    faqs: [
      { question: "Adakah plat EV wajib di Malaysia?", answer: "Ya, untuk kereta elektrik bateri dan hidrogen yang didaftarkan pada atau selepas 9 September 2024. Bagi kereta yang didaftarkan lebih awal, ia pilihan sehingga diberitahu kelak." },
      { question: "Bolehkah saya mengekalkan nombor sekarang?", answer: "Boleh. Plat baharu dibuat dengan nombor yang sudah ada pada kereta anda." }
    ]
  },
  {
    ...zh, topic: "what", slug: "what-is-jpjeplate", plate: true,
    title: "什么是 JPJePlate？马来西亚电动车车牌",
    description: "JPJePlate 是马来西亚陆路交通局（JPJ）的标准电子车牌。了解它的外观、RFID 功能、尺寸、保修，以及哪些电动车必须安装。",
    summary: "外观、尺寸、保修，以及哪些车必须安装。",
    answer: "JPJePlate 是陆路交通局（JPJ）推出的标准车牌，内置 RFID 芯片。私家车方面，目前只适用于纯电动车和氢能车。很多人也叫它 eplate、电子车牌或 EV 车牌。",
    sections: [
      { heading: "哪些车需要安装 JPJePlate？", body: "这取决于车辆类型和注册日期。", table: { head: ["您的车", "JPJePlate"], rows: [["纯电动车或氢能车，2024 年 9 月 9 日或之后注册", "必须安装"], ["纯电动车或氢能车，在该日期之前注册", "自愿安装，直到另行通知"], ["汽油车、柴油车、混合动力车和插电式混合动力车", "暂时不能使用"], ["电动摩托车", "暂不包括"]] } },
      { heading: "它和普通车牌有什么不同？", body: "普通车牌由不同店铺制作，字体和间距可能不一样。JPJePlate 只有一种统一格式。", bullets: ["白色铝制车牌，配凸起的黑色字体。", "左侧绿色条纹，表示零排放车辆。", "印有马来西亚国旗和 MAL 字样。", "表面会反光，晚上更容易看清。"] },
      { heading: "有哪些防伪功能？", body: "这些设计让车牌更难被仿造或偷走。", bullets: ["车牌内置 RFID 芯片，挡风玻璃上另有 RFID 贴纸。", "二维码和激光刻印的序列号。", "全息防伪条。", "防盗螺丝。"] },
      { heading: "车牌尺寸是多少？", body: "前后车牌都是约 52 厘米 x 11 厘米的长形，没有方形版本。较长的车牌号码会用较小的字体，但车牌尺寸不变。" },
      { heading: "我的车牌号码会改变吗？", body: "不会。新车牌使用您现有的号码。“EV”系列号码是另外购买的特别号码，不是必需的。", link: { href: "/zh/ev-number-plate-malaysia/", label: "EV 车牌和 EV 系列号码的分别" } },
      { heading: "保修期多久？", body: "根据 JPJePlate 官方资料，保修期如下：", table: { head: ["问题", "保修期"], rows: [["生锈", "10 年"], ["RFID 数据丢失", "10 年"], ["RFID 失效", "7 年"], ["脱落或褪色", "5 年"]] } },
      { heading: "怎样取得 JPJePlate？", body: `车主不能直接向 JPJ 购买，必须由授权安装商订购和安装。官方车牌套装价格是 ${official}。通过 eplate.my 订购，总价是 ${price}，包括在新山百万镇（Permas Jaya）安装。`, link: { href: "/zh/jpjeplate-price/", label: "查看价格明细" } }
    ],
    faqs: [
      { question: "eplate 和 JPJePlate 是一样的吗？", answer: "是的。JPJePlate 是官方名称，eplate、电子车牌和 EV 车牌都是常见的叫法。" },
      { question: "汽油车或混合动力车可以用吗？", answer: "暂时不可以。JPJ 正在研究让更多车辆使用，但还没有公布开始日期。" },
      { question: "我可以自己安装吗？", answer: "不可以。JPJePlate 必须由授权安装商订购和安装。" }
    ]
  },
  {
    ...zh, topic: "price", slug: "jpjeplate-price",
    title: `JPJePlate 价格：在新山安装 ${price}`,
    description: `JPJePlate 官方套装价格是 ${official}。通过 eplate.my 在新山订购和安装，总价 ${price}。查看价格明细和更换车牌的价格。`,
    summary: "官方价格、安装总价和更换价格。",
    answer: `JPJePlate 官方套装价格是 ${official}，安装商会另外收取服务费。通过 eplate.my，每辆车总价是 ${price}，包括车牌和安装。`,
    sections: [
      { heading: `${price} 包括什么？`, body: "这是每辆车的价格。", table: { head: ["项目", "价格"], rows: [["官方车牌套装：前车牌、后车牌、RFID 贴纸和螺丝", official], ["我们的服务：核对资料、订购、安装和售后支援", service], ["总价", price]] } },
      { heading: "为什么各家价格不同？", body: `官方车牌套装是 ${official}，但每家安装商会自行决定服务费。付款前，请先问清楚：`, bullets: ["价格包括前后两块车牌吗？", "包括安装吗？", "运费要另外付吗？", "会提供发票吗？"] },
      { heading: "更换车牌要多少钱？", body: "如果您的车已经安装 JPJePlate，可以只更换损坏或遗失的部分。以下价格包括安装。", table: { head: ["更换项目", "价格（包括安装）"], rows: [["后车牌", rm("rear")], ["前车牌", rm("front")], ["前后车牌", rm("both")], ["RFID 贴纸", rm("rfid")], ["RFID 贴纸和后车牌", rm("rfid_rear")], ["RFID 贴纸和前车牌", rm("rfid_front")]] } },
      { heading: "什么时候付款？怎样付款？", body: "订购时在本网站付款，可使用网上银行或 DuitNow QR。收到付款和正确文件后，我们会在 1 个工作日内提交订单。" },
      { heading: "需要等多久？", body: "车牌通常在 3 至 7 个工作日内送到我们的车间。之后您可以选择时间，到新山百万镇安装。" },
      { heading: "你们是授权安装商吗？", body: "是的。One Auto Motoring Sdn. Bhd.（百万镇）在 JPJ 网站的 JPJePlate 授权安装商名单上。您可以搜索“One Auto”自行查看。", link: { href: list, label: "打开 JPJ 名单" } }
    ],
    faqs: [
      { question: `官方价格是 ${official}，为什么总价是 ${price}？`, answer: `${official} 是官方车牌套装的价格，我们没有加价。其余 ${service} 是我们的服务和安装费。` },
      { question: "价格包括 EV 系列号码吗？", answer: "不包括。这只是车牌的价格。EV 系列号码需要另外向 JPJ 购买。" }
    ]
  },
  {
    ...zh, topic: "ev", slug: "ev-number-plate-malaysia", plate: true,
    secondaryCitation: soyacincau, secondaryCitationLabel: "SoyaCincau：EV 系列号码",
    moreSources: [{ url: leftovers, label: "Paul Tan：EV 号码价格" }, { url: singapore, label: "Paul Tan：新加坡电动车车牌" }],
    title: "马来西亚 EV 车牌：规定、价格和申请方法",
    description: `哪些电动车必须安装 EV 车牌、官方价格 ${official}、和 EV 系列号码的分别，以及怎样在新山安装。`,
    summary: "谁需要安装、价格多少、什么是“EV”号码。",
    answer: `马来西亚的电动车车牌叫 JPJePlate。2024 年 9 月 9 日起注册的纯电动车和氢能车必须安装，较早注册的车可以自愿更换。官方套装价格是 ${official}。`,
    sections: [
      { heading: "哪些车必须安装？", body: "规定取决于车辆类型和注册日期。", bullets: ["纯电动车或氢能车，2024 年 9 月 9 日或之后注册：必须安装。", "纯电动车或氢能车，在该日期之前注册：自愿安装，直到另行通知。", "汽油车、柴油车、混合动力车和插电式混合动力车：暂时不能使用。", "电动摩托车：暂不包括。"], link: { href: "/zh/what-is-jpjeplate/", label: "什么是 JPJePlate？" } },
      { heading: "“EV”号码就是 EV 车牌吗？", body: "不是，这是两样不同的东西。", bullets: ["EV 车牌（JPJePlate）是指白色车牌本身，上面显示您现有的车牌号码。", "EV 系列号码（EV 1 至 EV 9999）是给电动车的特别注册号码。JPJ 在 2024 年 9 月开放竞标。"] },
      { heading: "一定要买 EV 系列号码吗？", body: "不需要。普通号码，例如柔佛的 J 字头号码，也可以用在白色车牌上。2024 年，JPJeBid 的 EV 号码由 RM300 起标，剩余号码之后在 JPJ 办事处以 RM310 起出售。目前还有哪些号码，请向 JPJ 或 JPJeBid 查询。我们供应和安装车牌，但不出售车牌号码。" },
      { heading: "EV 车牌多少钱？", body: `官方价格是 ${official}，包括前车牌、后车牌、挡风玻璃 RFID 贴纸和螺丝。安装商会另外收取服务费。通过 eplate.my，总价是 ${price}，包括在新山安装。`, link: { href: "/zh/jpjeplate-price/", label: "查看价格明细" } },
      { heading: "怎样取得 EV 车牌？", body: "如果是新车，请先问您的车行，因为车牌通常会在交车前装好。如果车已经上路：", bullets: ["从 JPJ 名单中选择授权安装商。", "提交车辆注册证（VOC / Geran），以便核对资料。", "付款，然后等待车牌制作和送达。", "把车开到车间安装。"] },
      { heading: "在新山安装", body: "我们是位于百万镇（Permas Jaya）的 One Auto Motoring，在 JPJ 的 JPJePlate 授权安装商名单上。提交订单后，车牌通常在 3 至 7 个工作日内送到。您只需要来一趟安装。", link: { href: list, label: "查看 JPJ 授权安装商名单" } },
      { heading: "车牌遗失或损坏怎么办？", body: "可以只更换前车牌、后车牌或 RFID 贴纸。如果遗失或被偷，JPJ 要求提供警方报案书；如果损坏，则需要提供照片。" },
      { heading: "新加坡的电动车车牌一样吗？", body: "不一样。新加坡会推出自己的车牌，深蓝色底配白色字体，适用于 2027 年 3 月 1 日起注册的电动车和插电式混合动力车。当地现有车主的期限是 2028 年 2 月 29 日。我们不供应新加坡车牌。" }
    ],
    faqs: [
      { question: "在马来西亚，EV 车牌是强制的吗？", answer: "2024 年 9 月 9 日或之后注册的纯电动车和氢能车必须安装。较早注册的车可以自愿安装，直到另行通知。" },
      { question: "可以保留现在的车牌号码吗？", answer: "可以。新车牌使用您现有的号码。" }
    ]
  }
];

export const translatedPath = (post: TranslatedPost) => `/${post.language}/${post.slug}/`;
export const getTranslatedPost = (language: "ms" | "zh", slug: string) => translatedPosts.find((post) => post.language === language && post.slug === slug);

/** Address of every language version of a topic. */
export function versions(topic: Topic): Record<Language, string> {
  const path = (language: "ms" | "zh") => translatedPath(translatedPosts.find((post) => post.language === language && post.topic === topic)!);
  return { en: ENGLISH[topic], ms: path("ms"), zh: path("zh") };
}
/** The translated topic an English page belongs to, if it has one. */
export const topicOf = (path: string) => (Object.keys(ENGLISH) as Topic[]).find((topic) => ENGLISH[topic] === path);
