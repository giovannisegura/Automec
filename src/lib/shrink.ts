import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export type Picked = { uri: string; mimeType?: string | null; width?: number; height?: number };

/**
 * Reduce una foto antes de subirla: las cámaras actuales generan archivos de varios MB,
 * y así cada una ocupa unas diez veces menos en el servidor y sube más rápido.
 * Si algo falla, se sube la foto original.
 */
export async function shrink(asset: Picked, maxSide: number, compress: number): Promise<Picked> {
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    const { width = 0, height = 0 } = asset;
    if (Math.max(width, height) > maxSide) {
      context.resize(width >= height ? { width: maxSide } : { height: maxSide });
    }
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ compress, format: SaveFormat.JPEG });
    return { uri: saved.uri, mimeType: 'image/jpeg', width: saved.width, height: saved.height };
  } catch {
    return asset;
  }
}
