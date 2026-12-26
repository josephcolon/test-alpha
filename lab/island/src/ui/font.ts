/**
 * Andika, the letters children learn at school: a and g with one storey (licence beside the files).
 * The page is one single file and may be shown where fonts from an address are not allowed, not even
 * from one inside the page. So the letters are handed over as bytes.
 */
import plain from '../assets/fonts/andika-latin-400-normal.woff2?inline';
import bold from '../assets/fonts/andika-latin-700-normal.woff2?inline';

const bytes = (data: string): ArrayBuffer => {
  const text = atob(data.slice(data.indexOf(',') + 1)), out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out.buffer;
};

export function loadFont(): void {
  for (const [data, weight] of [[plain, '400'], [bold, '700']] as const) {
    const face = new FontFace('Andika', bytes(data), { weight });
    document.fonts.add(face);
    // Without it the letters of the device are shown.
    void face.load().catch(() => {});
  }
}
