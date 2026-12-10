import { Message, MessageReaction } from '@prisma/client';
import { prisma } from '../config/database';

export const messageInclude = {
    sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
    reactions: { select: { userId: true, type: true } },
    // Mensaje citado (réplica). Se sanea en serializeMessage si fue borrado
    replyTo: {
        select: {
            id: true,
            content: true,
            deletedAt: true,
            senderId: true,
            sender: { select: { id: true, username: true, displayName: true } }
        }
    }
} as const;

type ReplyPreview = {
    id: string;
    content: string;
    deletedAt: Date | null;
    senderId: string;
    sender?: { id: string; username: string; displayName: string | null; };
};

type MessageWithRelations = Message & {
    sender?: { id: string; username: string; displayName: string | null; avatarUrl: string | null; };
    reactions?: Pick<MessageReaction, 'userId' | 'type'>[];
    replyTo?: ReplyPreview | null;
};

// El contenido del mensaje citado tampoco se expone si fue borrado
const serializeReplyTo = (replyTo: ReplyPreview | null | undefined) => {
    if (!replyTo) return null;
    const isDeleted = !!replyTo.deletedAt;
    return { ...replyTo, content: isDeleted ? '' : replyTo.content };
};

// userId -> tiene activado el "visto" (cada persona decide por sí misma)
export type ReceiptSettings = Record<string, boolean>;

export const toReceiptSettings = (
    participants: { userId: string; user: { readReceiptsEnabled: boolean; }; }[]
): ReceiptSettings =>
    Object.fromEntries(participants.map(p => [p.userId, p.user.readReceiptsEnabled]));

/**
 * Formato público de un mensaje:
 * - Un mensaje borrado nunca expone su contenido ni sus reacciones.
 * - `isRead` solo se expone si la persona que LEYÓ el mensaje tiene activado el "visto".
 *   Así el remitente ve "Visto" únicamente cuando el otro decidió compartirlo.
 */
export const serializeMessage = (message: MessageWithRelations, receipts: ReceiptSettings) => {
    const isDeleted = !!message.deletedAt;
    const readers = Object.keys(receipts).filter(id => id !== message.senderId);
    const readerShares = readers.length > 0 && readers.every(id => receipts[id]);
    return {
        ...message,
        content: isDeleted ? '' : message.content,
        reactions: isDeleted ? [] : (message.reactions ?? []),
        replyTo: serializeReplyTo(message.replyTo),
        isRead: readerShares ? message.isRead : undefined,
    };
};

// Quita `clearedAt` de los participantes: es privado de cada usuario
export const publicParticipants = <T extends { clearedAt?: unknown; }>(participants: T[]) =>
    participants.map(({ clearedAt, ...rest }) => rest);

export const getConversationParticipantIds = async (conversationId: string) => {
    const participants = await prisma.participant.findMany({
        where: { conversationId },
        select: { userId: true }
    });
    return participants.map(p => p.userId);
};

export const getReceiptSettings = async (conversationId: string): Promise<ReceiptSettings> => {
    const participants = await prisma.participant.findMany({
        where: { conversationId },
        select: { userId: true, user: { select: { readReceiptsEnabled: true } } }
    });
    return toReceiptSettings(participants);
};

// Momento desde el que este usuario ve la conversación ("Borrar chat" solo para mí)
export const getClearedAt = async (conversationId: string, userId: string) => {
    const participant = await prisma.participant.findUnique({
        where: { conversationId_userId: { conversationId, userId } },
        select: { clearedAt: true }
    });
    return participant?.clearedAt ?? null;
};

// Una réplica solo puede citar un mensaje de la MISMA conversación (evita filtrar contenido ajeno)
export const isValidReplyTarget = async (replyToId: string, conversationId: string) => {
    const target = await prisma.message.findFirst({
        where: { id: replyToId, conversationId },
        select: { id: true }
    });
    return !!target;
};

// Marca como leídos los mensajes que recibió `readerId`. Devuelve cuántos cambiaron.
export const markConversationRead = async (conversationId: string, readerId: string) => {
    const { count } = await prisma.message.updateMany({
        where: {
            conversationId,
            senderId: { not: readerId },
            isRead: false
        },
        data: { isRead: true }
    });
    return count;
};
