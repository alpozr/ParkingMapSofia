import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloud =
  url && key?.startsWith("sb_publishable_")
    ? createClient(url, key, { auth: { storageKey: "parking-map-sofia-auth" } })
    : null;
export const redirect = new URL(import.meta.env.BASE_URL, location.origin).href;
export async function photo(file: File, user: string) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5242880
  )
    throw Error();
  let bitmap = await createImageBitmap(file),
    canvas = document.createElement("canvas");
  let ratio = Math.min(
    1,
    (user ? 1200 : 600) / Math.max(bitmap.width, bitmap.height),
  );
  canvas.width = bitmap.width * ratio;
  canvas.height = bitmap.height * ratio;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let uri = canvas.toDataURL("image/jpeg", 0.78);
  if (!user) return uri;
  const path = user + "/" + crypto.randomUUID() + ".jpg";
  const { error } = await cloud!.storage
    .from("parking")
    .upload(path, await (await fetch(uri)).blob());
  if (error) throw error;
  return path;
}
