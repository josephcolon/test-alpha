/**
 * Photo badges: a picked image is cropped to its centre square and shrunk to
 * a small JPEG on the device. Only that small copy is kept (in local storage,
 * via setPhoto); the original file is never stored and nothing is uploaded.
 */
import { coverCrop } from './edit';

/** Edge of the stored badge image, in pixels. */
export const BADGE_PX = 160;

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    // A blob: URL points at the file in memory on this device; nothing is fetched from anywhere.
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('not an image'));
    };
    img.src = url;
  });
}

/** Read an image file and return a small square JPEG data URL, or null if it cannot be read. */
export async function badgeFromFile(file: Blob): Promise<string | null> {
  try {
    const img = await loadImage(file);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return null;
    const { sx, sy, size } = coverCrop(w, h);
    const canvas = document.createElement('canvas');
    canvas.width = BADGE_PX;
    canvas.height = BADGE_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, BADGE_PX, BADGE_PX);
    ctx.drawImage(img, sx, sy, size, size, 0, 0, BADGE_PX, BADGE_PX);
    const url = canvas.toDataURL('image/jpeg', 0.82);
    // Free the canvas memory at once (iOS keeps a tight budget for canvases).
    canvas.width = canvas.height = 0;
    return url.startsWith('data:image/') ? url : null;
  } catch {
    return null;
  }
}
