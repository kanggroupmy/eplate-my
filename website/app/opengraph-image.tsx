import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "eplate.my: JPJePlate ordering and fitting in Johor Bahru";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

/* public/images/og.jpg is a capture of the home page hero. */
export default async function OpenGraphImage() {
  const photo = await readFile(path.join(process.cwd(), "public/images/og.jpg"));
  // eslint-disable-next-line @next/next/no-img-element
  return new ImageResponse(<img alt="" width={1200} height={630} src={`data:image/jpeg;base64,${photo.toString("base64")}`} />, size);
}
