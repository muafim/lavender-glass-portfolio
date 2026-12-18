import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { projects } from "@/content/projects";

// The server only serves exact gallery filenames on visible preview records.
const files = [...new Set(projects.filter(item => item.status === "preview")
  .flatMap(item => item.gallery.map(image => image.src))
  .filter(path => /^\/images\/preview\/[a-z0-9-]+\.(webp|svg)$/.test(path))
  .map(path => path.split("/").at(-1)!))];

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return files.map(file => ({file}));
}

export async function GET(_: Request, {params}: {params: Promise<{file:string}>}) {
  const { file } = await params;
  if (!files.includes(file)) return new Response(null, { status:404 });
  const data = await readFile(join(process.cwd(),"artwork","preview",file));
  return new Response(new Uint8Array(data), {headers:{
    "Content-Type": file.endsWith(".svg") ? "image/svg+xml" : "image/webp",
    "X-Robots-Tag":"noindex, noimageindex",
    "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox",
  }});
}
