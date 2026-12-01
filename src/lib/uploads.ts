import { ApiError } from "@/lib/api";

export async function assertFileSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const startsWith = (signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);

  const valid = file.type === "image/jpeg"
    ? startsWith([0xff, 0xd8, 0xff])
    : file.type === "image/png"
      ? startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      : file.type === "image/webp"
        ? startsWith([0x52, 0x49, 0x46, 0x46]) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
        : file.type === "application/pdf"
          ? startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])
          : false;

  if (!valid) throw new ApiError("The uploaded file content does not match its allowed file type.", 400);
}
