import fs from 'fs/promises';
import path from 'path';
import { prisma } from '../config/database';
import { supabase } from './imageHelper';

const STORAGE_BUCKET = 'chelinstagram-images';
const LOCAL_URL_PREFIX = '/uploads/';
const UPLOADS_DIR = path.join(__dirname, '../../uploads');
const BATCH_SIZE = 100;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

let running = false;

/**
 * Borra el archivo de una historia (disco local o Supabase).
 * Devuelve false si no se pudo: la fila se conserva para reintentar en el siguiente ciclo.
 */
const deleteStoryFile = async (mediaUrl: string): Promise<boolean> => {
    try {
        if (mediaUrl.startsWith(LOCAL_URL_PREFIX)) {
            await fs.unlink(path.join(UPLOADS_DIR, path.basename(mediaUrl)));
            return true;
        }

        const marker = `/${STORAGE_BUCKET}/`;
        const index = mediaUrl.indexOf(marker);
        if (index === -1) {
            // URL que no reconocemos: no podemos tocar el archivo, pero la fila sí se borra
            console.warn('[Story cleanup] URL de medio no reconocida, se omite el archivo');
            return true;
        }

        const filePath = decodeURIComponent(mediaUrl.slice(index + marker.length).split('?')[0]);
        const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([filePath]);
        if (error) throw new Error(error.message);
        return true;
    } catch (error: any) {
        // Archivo ya inexistente: el objetivo ya se cumplió
        if (error?.code === 'ENOENT') return true;
        console.error('[Story cleanup] No se pudo borrar el archivo:', error?.message ?? error);
        return false;
    }
};

/**
 * Elimina las historias vencidas: primero el archivo, luego la fila (las vistas se van en cascada).
 * Así no queda rastro de una historia que ya expiró. Corre al arrancar y cada 5 minutos.
 */
export const cleanupExpiredStories = async (): Promise<number> => {
    if (running) return 0;
    running = true;
    let removed = 0;

    try {
        while (true) {
            const expired = await prisma.story.findMany({
                where: { expiresAt: { lt: new Date() } },
                select: { id: true, mediaUrl: true },
                take: BATCH_SIZE
            });
            if (expired.length === 0) break;

            const deletedIds: string[] = [];
            for (const story of expired) {
                if (await deleteStoryFile(story.mediaUrl)) deletedIds.push(story.id);
            }
            if (deletedIds.length > 0) {
                await prisma.story.deleteMany({ where: { id: { in: deletedIds } } });
                removed += deletedIds.length;
            }

            // Si algún archivo falló, cortamos: se reintenta en el siguiente ciclo
            if (deletedIds.length < expired.length) break;
        }
    } catch (error) {
        console.error('[Story cleanup] Error:', error);
    } finally {
        running = false;
    }

    if (removed > 0) console.log(`[Story cleanup] ${removed} historia(s) vencida(s) eliminada(s)`);
    return removed;
};

export const startStoryCleanup = () => {
    void cleanupExpiredStories();
    setInterval(() => { void cleanupExpiredStories(); }, CLEANUP_INTERVAL_MS);
};
