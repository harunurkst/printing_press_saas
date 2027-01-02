/** The same limits as the backend (website/serializers.py), checked before uploading. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** The message key under `website.photo` for a file that won't be accepted, else null. */
export function photoProblem(file: File): "type" | "size" | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "type";
  if (file.size > MAX_PHOTO_BYTES) return "size";
  return null;
}
