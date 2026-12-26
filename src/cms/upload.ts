import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PDFDocument, PDFDict, PDFName } from "pdf-lib";
import { assetFields, ensure, InputError } from "./validation";
import type { Asset } from "./model";

export async function prepare(form: FormData) {
  const file = form.get("file");
  ensure(
    file instanceof File && file.size > 0 && file.size <= 10 * 1024 * 1024,
    "Choose a file of up to 10 MB.",
  );
  const meta = assetFields.parse(Object.fromEntries(form));
  const type = file.type;
  const ext = /\.([a-z]+)$/i.exec(file.name)?.[1].toLowerCase();
  ensure(ext && ["jpg", "png", "jpeg", "webp", "pdf"].includes(ext), "Choose a supported file extension.");
  let body = Buffer.from(await file.arrayBuffer());
  let name = file.name.replace(/[^\p{L}\d _().-]/gu, "_").slice(0, 150);
  let mime = type;
  try {
    if (type === "application/pdf") {
      ensure(
        ext === "pdf" && body.subarray(0, 5).toString() === "%PDF-" && body.subarray(-1024).includes("%%EOF"),
        "Invalid PDF.",
      );
      const pdf = await PDFDocument.load(body, { throwOnInvalidObject: true });
      ensure(pdf.getPageCount() > 0 && pdf.getPageCount() <= 200, "Choose a PDF with 1–200 pages.");
      for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
        const dict = obj instanceof PDFDict ? obj : "dict" in obj ? obj.dict : null;
        if (dict instanceof PDFDict) {
          for (const key of [
            "JS",
            "JavaScript",
            "AA",
            "OpenAction",
            "EmbeddedFiles",
            "RichMedia",
            "XFA",
            "AcroForm",
            "Launch",
            "EF",
          ])
            ensure(!dict.has(PDFName.of(key)), "Active PDF content is not allowed.");
          ensure(
            !["JavaScript", "Launch", "GoToR", "SubmitForm", "ImportData"].includes(
              String(dict.get(PDFName.of("S"))).slice(1),
            ),
            "Active PDF content is not allowed.",
          );
        }
      }
    } else {
      const parser = sharp(body, { limitInputPixels: 24000000, failOn: "warning" });
      const { format, pages } = await parser.metadata();
      ensure(
        ["jpeg", "webp", "png"].includes(format) &&
          type === "image/" + format &&
          format === (ext === "jpg" ? "jpeg" : ext) &&
          (!pages || pages === 1),
        "Use a single JPEG, PNG or WebP with a matching extension.",
      );
      body = Buffer.from(
        await parser
          .rotate()
          .resize({ width: 3200, height: 3200, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 92 })
          .toBuffer(),
      );
      name = name.replace(/\.[^.]+$/, "") + ".webp";
      mime = "image/webp";
    }
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError("Invalid image or PDF. Check the file and size.");
  }
  ensure(body.length <= 10485760, "The processed file exceeds 10 MB.");
  const id = randomUUID(),
    now = new Date().toISOString();
  const asset: Asset = {
    ...meta,
    id,
    name,
    src: "/api/media/" + id,
    type: mime,
    size: body.length,
    created: now,
    updated: now,
  };
  return { asset, body };
}
