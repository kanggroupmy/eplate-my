import { READER, readVocWords, type Read, type VocDetails, type Word } from "@/lib/voc";

/* Reads the VOC (geran) inside the customer's own browser. The reader comes from our own site and is loaded only when a
 * file is being chosen. The picture is not sent anywhere to be read. */
export type VocField = keyof VocDetails;
/** Each detail, with a picture of the spot it was read from so the customer can compare the two. */
export type VocReading = Partial<Record<VocField, { value: string; picture: string }>>;
/* The reader works on a page this many dots long. More are kept, to look closer when the letters are small. */
const LONGEST = 2200, KEPT = 3500;

/* Darker than INK is print, lighter than PAPER is the page or its pattern. */
const INK = 80, PAPER = 200;

const blank = (width: number, height: number) => { const canvas = document.createElement("canvas"); canvas.width = Math.round(width); canvas.height = Math.round(height); return canvas; };
const paint = (canvas: HTMLCanvasElement) => canvas.getContext("2d", { willReadFrequently: true })!;

/** Grey, with the paper made evenly white, so shadows, a dark table and the pattern behind the words do not hide the letters. */
function flatten(page: HTMLCanvasElement): HTMLCanvasElement {
  const { width, height } = page, image = paint(page).getImageData(0, 0, width, height), { data } = image;
  /* The brightest value around each spot is the paper there. */
  const columns = Math.ceil(width / 16), rows = Math.ceil(height / 16), brightest = new Uint8Array(columns * rows);
  for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
    const spot = (y >> 4) * columns + (x >> 4), grey = (data[at] * 77 + data[at + 1] * 150 + data[at + 2] * 29) >> 8;
    data[at] = grey;
    if (grey > brightest[spot]) brightest[spot] = grey;
  }
  const small = blank(columns, rows), paper = paint(small).createImageData(columns, rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    let most = 0;
    for (let up = Math.max(0, y - 2); up <= Math.min(rows - 1, y + 2); up++) for (let left = Math.max(0, x - 2); left <= Math.min(columns - 1, x + 2); left++) most = Math.max(most, brightest[up * columns + left]);
    paper.data.set([most, most, most, 255], (y * columns + x) * 4);
  }
  paint(small).putImageData(paper, 0, 0);
  const result = blank(width, height), context = paint(result);
  context.imageSmoothingQuality = "high";
  context.drawImage(small, 0, 0, columns * 16, rows * 16);
  const around = context.getImageData(0, 0, width, height).data;
  for (let at = 0; at < data.length; at += 4) data[at] = data[at + 1] = data[at + 2] = ((data[at] * 255) / Math.max(40, around[at]) - INK) * 255 / (PAPER - INK);
  context.putImageData(image, 0, 0);
  return result;
}

function turned(page: HTMLCanvasElement, quarters: number): HTMLCanvasElement {
  if (!quarters) return page;
  const result = quarters % 2 ? blank(page.height, page.width) : blank(page.width, page.height), context = paint(result);
  context.translate(result.width / 2, result.height / 2);
  context.rotate(quarters * Math.PI / 2);
  context.drawImage(page, -page.width / 2, -page.height / 2);
  return result;
}

/** The spot on the page, with enough beside it to show a letter or word that was missed. */
type Area = { x0: number; y0: number; x1: number; y1: number };
function cut(page: HTMLCanvasElement, { x0, y0, x1, y1 }: Area): string {
  const tall = Math.max(16, y1 - y0), space = tall * 0.6, left = Math.max(0, x0 - tall * 2), top = Math.max(0, y0 - space);
  const width = Math.min(page.width, x1 + tall * 7) - left, height = Math.min(page.height, y1 + space) - top, piece = blank(width, height);
  paint(piece).drawImage(page, left, top, width, height, 0, 0, piece.width, piece.height);
  return piece.toDataURL("image/jpeg", 0.85);
}

async function photoPage(file: Blob): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(file), longest = Math.max(picture.width, picture.height), scale = Math.min(KEPT, Math.max(LONGEST, longest)) / longest, page = blank(picture.width * scale, picture.height * scale);
  paint(page).drawImage(picture, 0, 0, page.width, page.height);
  picture.close();
  return page;
}
/** A PDF from JPJ holds real words, which need no guessing. A scanned one is only a picture and is read like a photo. */
async function pdfPage(file: Blob): Promise<{ page: HTMLCanvasElement; words: Word[] }> {
  const pdf: typeof import("pdfjs-dist") = await import(/* webpackIgnore: true */ `${READER}/pdf.min.mjs`);
  pdf.GlobalWorkerOptions.workerSrc = `${READER}/pdf.worker.min.mjs`;
  const task = pdf.getDocument({ data: await file.arrayBuffer(), standardFontDataUrl: `${READER}/fonts/`, wasmUrl: `${READER}/wasm/` });
  try {
    const sheet = await (await task.promise).getPage(1), size = sheet.getViewport({ scale: 1 }), view = sheet.getViewport({ scale: KEPT / Math.max(size.width, size.height) }), page = blank(view.width, view.height);
    await sheet.render({ canvas: page, viewport: view }).promise;
    const words = (await sheet.getTextContent()).items.flatMap((item): Word[] => {
      if (!("str" in item) || !item.str.trim()) return [];
      const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5]), width = item.width * view.scale, height = Math.hypot(item.transform[2], item.transform[3]) * view.scale;
      return [...item.str.matchAll(/\S+/g)].map((found) => ({ text: found[0], confidence: 100, x0: x + width * found.index / item.str.length, x1: x + width * (found.index + found[0].length) / item.str.length, y0: y - height, y1: y }));
    });
    return { page, words };
  } finally { void task.destroy(); }
}

const start = async (watch: (part: number) => void) => {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng", OEM.LSTM_ONLY, { workerPath: `${READER}/worker.min.js`, corePath: READER, langPath: READER, workerBlobURL: false, errorHandler: () => {}, logger: ({ status, progress }) => { if (status === "recognizing text") watch(progress); } });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
  return worker;
};

/** Finds what it can. Never throws: with nothing found, the customer types the details as before. */
export async function readVoc(file: Blob, watch: (part: number) => void, signal: AbortSignal): Promise<VocReading> {
  let worker: Awaited<ReturnType<typeof start>> | undefined;
  const stop = () => { void worker?.terminate(); worker = undefined; };
  const stopped = new Promise<never>((_, reject) => signal.addEventListener("abort", () => { stop(); reject(new Error("stopped")); }, { once: true }));
  const show = (page: HTMLCanvasElement, found: VocDetails): VocReading => Object.fromEntries(Object.entries(found).map(([name, { value, box }]) => [name, { value, picture: cut(page, box) }]));
  const read = async (): Promise<VocReading> => {
    let page: HTMLCanvasElement;
    if (file.type === "application/pdf") {
      const pdf = await pdfPage(file), found = readVocWords(pdf.words);
      if (Object.keys(found).length) return show(pdf.page, found);
      page = pdf.page;
    } else page = await photoPage(file);
    signal.throwIfAborted();
    worker = await start(watch);
    if (signal.aborted) { stop(); return {}; }
    /* Reads one part of the page. The words come back in the page's own dots. */
    const look = async (sheet: HTMLCanvasElement, area: Area) => {
      const wide = area.x1 - area.x0, tall = area.y1 - area.y0, scale = LONGEST / Math.max(wide, tall), part = blank(wide * scale, tall * scale), context = paint(part);
      context.imageSmoothingQuality = "high";
      context.drawImage(sheet, area.x0, area.y0, wide, tall, 0, 0, part.width, part.height);
      const { data } = await worker!.recognize(flatten(part), {}, { blocks: true, text: false });
      return (data.blocks || []).flatMap(({ paragraphs }) => paragraphs).flatMap(({ lines }) => lines).flatMap(({ words }) => words).map(({ text, confidence, bbox: { x0, y0, x1, y1 } }): Word => ({ text, confidence, x0: area.x0 + x0 / scale, x1: area.x0 + x1 / scale, y0: area.y0 + y0 / scale, y1: area.y0 + y1 / scale }));
    };
    /* A page the right way up has many real words on it. If not, it is turned until it has. */
    let best: { sheet: HTMLCanvasElement; words: Word[]; real: Word[] } | undefined;
    for (const quarters of [0, 1, 3, 2]) {
      const sheet = turned(page, quarters), words = await look(sheet, { x0: 0, y0: 0, x1: sheet.width, y1: sheet.height }), real = words.filter(({ text, confidence }) => confidence > 70 && /[A-Za-z]{4}/.test(text));
      if (!best || real.length > best.real.length) best = { sheet, words, real };
      if (real.length >= 12) break;
    }
    const { sheet, words, real } = best!, found = readVocWords(words);
    /* A certificate that fills only part of the page is read again, closer. */
    if (real.length > 3 && Object.keys(found).length < 5) {
      const edge = 0.04 * Math.max(sheet.width, sheet.height), area = { x0: Math.max(0, Math.min(...real.map(({ x0 }) => x0)) - edge), y0: Math.max(0, Math.min(...real.map(({ y0 }) => y0)) - edge), x1: Math.min(sheet.width, Math.max(...real.map(({ x1 }) => x1)) + edge * 3), y1: Math.min(sheet.height, Math.max(...real.map(({ y1 }) => y1)) + edge) };
      if (Math.max(area.x1 - area.x0, area.y1 - area.y0) < 0.8 * Math.max(sheet.width, sheet.height)) for (const [name, closer] of Object.entries(readVocWords(await look(sheet, area))) as [VocField, Read][]) {
        /* Two different readings of one detail: leave it for the customer to type. */
        if (found[name] && found[name].value !== closer.value) delete found[name]; else found[name] = closer;
      }
    }
    return show(sheet, found);
  };
  try { return await Promise.race([read(), stopped]); } catch { return {}; } finally { stop(); }
}
/** Fetches the reader while the customer is still taking the photo, so there is less to wait for after. */
export const warmUp = () => { for (const name of ["eng.traineddata.gz", "worker.min.js"]) void fetch(`${READER}/${name}`).catch(() => {}); };
