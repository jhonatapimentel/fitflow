// ---------------------------------------------------------------------------
// Cache local de GIFs usando expo-file-system
// Download na primeira visualização, serve do cache nas próximas
// ---------------------------------------------------------------------------
import * as FileSystem from 'expo-file-system/legacy';

const CACHE_DIR = `${FileSystem.cacheDirectory}exercise_gifs/`;

function gifFileName(url: string): string {
  // Usa hash simples da URL como nome do arquivo
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    hash = ((hash << 5) - hash + url.charCodeAt(i)) | 0;
  }
  return `gif_${Math.abs(hash)}.gif`;
}

async function ensureCacheDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(CACHE_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
  }
}

// Retorna URI local se cacheado, senão faz download e retorna local URI
// Em caso de erro, retorna a URL original (fallback para rede)
export async function getCachedGifUri(url: string): Promise<string> {
  if (!url) return url;

  try {
    await ensureCacheDir();
    const fileName = gifFileName(url);
    const localUri = `${CACHE_DIR}${fileName}`;

    const info = await FileSystem.getInfoAsync(localUri);
    if (info.exists) {
      return localUri;
    }

    const result = await FileSystem.downloadAsync(url, localUri);
    if (result.status === 200) {
      return result.uri;
    }
    return url;
  } catch {
    return url;
  }
}

// Verifica se o GIF já está em cache (sem baixar)
export async function isGifCached(url: string): Promise<boolean> {
  if (!url) return false;
  try {
    await ensureCacheDir();
    const fileName = gifFileName(url);
    const info = await FileSystem.getInfoAsync(`${CACHE_DIR}${fileName}`);
    return info.exists;
  } catch {
    return false;
  }
}

// Remove todos os GIFs em cache
export async function clearGifCache(): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(CACHE_DIR);
    if (info.exists) {
      await FileSystem.deleteAsync(CACHE_DIR, { idempotent: true });
    }
  } catch {
    // silencia erros
  }
}
