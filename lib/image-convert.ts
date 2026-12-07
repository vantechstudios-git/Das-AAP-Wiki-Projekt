/**
 * Helper to convert raster images (PNG, JPG, BMP, GIF) into optimized WebP
 * directly in the browser via HTML5 Canvas before uploading or saving.
 * Vector SVGs remain untouched to preserve scalable sharpness.
 */
export interface WebPConvertResult {
  dataUrl: string;
  blob: Blob;
  mimeType: 'image/webp' | 'image/svg+xml';
  filename: string;
  fileSizeBytes: number;
}

export async function convertImageFileOrUrlToWebp(
  input: File | Blob | string,
  preferredName?: string,
  quality = 0.88
): Promise<WebPConvertResult> {
  // If it's already an SVG file or data URL, do not rasterize it
  if (
    (typeof input === 'string' && (input.includes('image/svg+xml') || input.toLowerCase().endsWith('.svg'))) ||
    (typeof input === 'object' && input.type === 'image/svg+xml')
  ) {
    let dataUrl = '';
    let size = 0;
    let blob: Blob;

    if (typeof input === 'string') {
      dataUrl = input;
      blob = new Blob([input], { type: 'image/svg+xml' });
      size = blob.size;
    } else {
      blob = input;
      size = input.size;
      dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(input);
      });
    }

    const baseName = (preferredName || 'artwork').replace(/\.[^.]+$/, '');
    return {
      dataUrl,
      blob,
      mimeType: 'image/svg+xml',
      filename: `${baseName}.svg`,
      fileSizeBytes: size,
    };
  }

  // Convert File / Blob / DataURL / URL to an Image Element
  return new Promise((resolve, reject) => {
    let objectUrlToRevoke: string | null = null;
    let imgSrc = '';

    if (typeof input === 'string') {
      imgSrc = input;
    } else {
      objectUrlToRevoke = URL.createObjectURL(input);
      imgSrc = objectUrlToRevoke;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          throw new Error('2D Canvas Context nicht verfügbar.');
        }

        ctx.drawImage(img, 0, 0);

        canvas.toBlob(
          (blob) => {
            if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);

            if (!blob) {
              reject(new Error('WebP-Konvertierung im Browser fehlgeschlagen.'));
              return;
            }

            const reader = new FileReader();
            reader.onloadend = () => {
              const dataUrl = reader.result as string;
              const baseName = (
                preferredName ||
                (typeof input === 'object' && 'name' in input ? input.name : 'archiv-bild')
              )
                .replace(/\.[^.]+$/, '')
                .toLowerCase()
                .replace(/[^a-z0-9_-]+/g, '-');

              resolve({
                dataUrl,
                blob,
                mimeType: 'image/webp',
                filename: `${baseName}.webp`,
                fileSizeBytes: blob.size,
              });
            };
            reader.readAsDataURL(blob);
          },
          'image/webp',
          quality
        );
      } catch (err) {
        if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
        reject(err);
      }
    };

    img.onerror = () => {
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
      reject(new Error('Bild konnte nicht geladen werden zur WebP-Konvertierung.'));
    };

    img.src = imgSrc;
  });
}
