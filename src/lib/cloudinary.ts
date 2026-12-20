// رفع مباشر من المتصفح إلى Cloudinary (Upload preset غير موقَّع). لا تضع هنا API Secret أبداً.
export const CLOUD_NAME = 'dt4f1p6v';
export const UPLOAD_PRESET = 'ananas';
export type Uploaded = { url: string; type: string; name: string; bytes: number };
export async function uploadToCloudinary(file: File): Promise<Uploaded> {
  const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', UPLOAD_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`, { method: 'POST', body: fd });
  const j = await res.json();
  if (!res.ok) throw new Error(j?.error?.message || 'فشل الرفع');
  return { url: j.secure_url, type: j.resource_type, name: file.name, bytes: j.bytes };
}
