import { READER, readVocWords, type VocDetails, type Word } from "@/lib/voc";

/* Reads the VOC (geran) inside the customer's own browser. The reader comes from our own site and is loaded only when a
 * file is being chosen. The picture is not sent anywhere to be read. */
export type VocField = keyof VocDetails;
/** Each detail, with a picture of the spot it was read from so the customer can compare the two. */
export type VocReading = Partial<Record<VocField, { value: string; picture: string }>>;
const LONGEST = 2200;

const blank = (width: number, height: number) => { const canvas = document.createElement("canvas"); canvas.width = Math.round(width); canvas.height = Math.round(height); return canvas; };
const paint = (canvas: HTMLCanvasElement) => canvas.getContext("2d", { willReadFrequently: true })!;

/** Grey, with the paper made evenly white, so shadows and a dark table do not hide the letters. */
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
  for (let at = 0; at < data.length; at += 4) data[at] = data[at + 1] = data[at + 2] = Math.min(255, (data[at] * 255) / Math.max(40, around[at]));
  context.putImageData(image, 0, 0);
  return result;
}

function turned(page: HTMLCanvasElement, clockwise: boolean): HTMLCanvasElement {
  const result = blank(page.height, page.width), context = paint(result);
  context.translate(result.width / 2, result.height / 2);
  context.rotate((clockwise ? 1 : -1) * Math.PI / 2);
  context.drawImage(page, -page.width / 2, -page.height / 2);
  return result;
}

/** The spot on the page, with enough beside it to show a letter or word that was missed. */
function cut(page: HTMLCanvasElement, { x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }): string {
  const tall = Math.max(16, y1 - y0), space = tall * 0.6, left = Math.max(0, x0 - tall * 2), top = Math.max(0, y0 - space);
  const width = Math.min(page.width, x1 + tall * 7) - left, height = Math.min(page.height, y1 + space) - top, piece = blank(width, height);
  paint(piece).drawImage(page, left, top, width, height, 0, 0, piece.width, piece.height);
  return piece.toDataURL("image/jpeg", 0.85);
}

async function photoPage(file: Blob): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(file), scale = LONGEST / Math.max(picture.width, picture.height), page = blank(picture.width * scale, picture.height * scale);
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
    const sheet = await (await task.promise).getPage(1), size = sheet.getViewport({ scale: 1 }), view = sheet.getViewport({ scale: LONGEST / Math.max(size.width, size.height) }), page = blank(view.width, view.height);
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
    const look = async (sheet: HTMLCanvasElement) => {
      const { data } = await worker!.recognize(flatten(sheet), {}, { blocks: true, text: false });
      return readVocWords((data.blocks || []).flatMap(({ paragraphs }) => paragraphs).flatMap(({ lines }) => lines).flatMap(({ words }) => words).map(({ text, confidence, bbox }) => ({ text, confidence, ...bbox })));
    };
    /* With nothing found, the photo may be sideways. */
    for (const sheet of [() => page, () => turned(page, true), () => turned(page, false)]) {
      const now = sheet(), found = await look(now);
      if (Object.keys(found).length) return show(now, found);
    }
    return {};
  };
  try { return await Promise.race([read(), stopped]); } catch { return {}; } finally { stop(); }
}
/** Fetches the reader while the customer is still taking the photo, so there is less to wait for after. */
export const warmUp = () => { for (const name of ["eng.traineddata.gz", "worker.min.js"]) void fetch(`${READER}/${name}`).catch(() => {}); };
