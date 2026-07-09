const MAX_DIMENSION = 1280;
const MAX_BYTES = 4_000_000;
const INITIAL_QUALITY = 0.8;
const MIN_QUALITY = 0.45;
const QUALITY_STEP = 0.08;
const SCALE_STEP = 0.85;
const MIN_SCALE = 0.45;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`No se pudo leer la imagen ${file.name}.`));
    };

    image.src = objectUrl;
  });
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo procesar la imagen."));
          return;
        }

        resolve(blob);
      },
      "image/webp",
      quality,
    );
  });
}

function buildWebpFileName(fileName: string) {
  const dotIndex = fileName.lastIndexOf(".");
  const baseName = dotIndex > 0 ? fileName.slice(0, dotIndex) : fileName;
  return `${baseName || "evidencia"}.webp`;
}

export async function compressImageToEvidenceFile(file: File): Promise<File> {
  const image = await loadImage(file);
  const baseScale = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
  let scale = baseScale;

  while (scale >= MIN_SCALE) {
    const canvas = createCanvas(image.naturalWidth * scale, image.naturalHeight * scale);
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("No se pudo preparar la imagen para subirla.");
    }

    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    for (let quality = INITIAL_QUALITY; quality >= MIN_QUALITY; quality -= QUALITY_STEP) {
      const blob = await toBlob(canvas, quality);

      if (blob.size <= MAX_BYTES) {
        return new File([blob], buildWebpFileName(file.name), {
          type: "image/webp",
          lastModified: Date.now(),
        });
      }
    }

    scale *= SCALE_STEP;
  }

  throw new Error(`La imagen ${file.name} sigue siendo demasiado pesada incluso después de comprimirla. Intenta subir una foto más ligera o con menos resolución (máximo 4 MB).`);
}

export async function compressEvidenceFiles(files: File[]): Promise<File[]> {
  return Promise.all(files.map((file) => compressImageToEvidenceFile(file)));
}

export function formatFileSize(sizeBytes: number) {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }

  const sizeKb = sizeBytes / 1024;
  if (sizeKb < 1024) {
    return `${sizeKb.toFixed(sizeKb >= 100 ? 0 : 1)} KB`;
  }

  return `${(sizeKb / 1024).toFixed(1)} MB`;
}
