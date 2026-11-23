export interface CompressedImageResult {
  dataUrl: string;
  sizeKB: number;
  originalSizeKB: number;
  width: number;
  height: number;
}

/**
 * Kompresi & resize gambar di sisi klien ke format WebP (maks 600x600px)
 * agar hemat penyimpanan (>95% lebih kecil) dan loading katalog sangat cepat.
 */
export async function compressProductImage(
  file: File,
  maxDimension = 600,
  quality = 0.78
): Promise<CompressedImageResult> {
  const originalSizeKB = Math.round(file.size / 1024);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('File gambar tidak valid'));
      image.src = String(e.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');
  ctx.drawImage(img, 0, 0, width, height);

  let dataUrl = canvas.toDataURL('image/webp', quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  const sizeKB = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
  return { dataUrl, sizeKB, originalSizeKB, width, height };
}

