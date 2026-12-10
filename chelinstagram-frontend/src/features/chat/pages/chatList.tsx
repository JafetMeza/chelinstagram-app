import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { GetApi, PostApi } from "@/redux/middleware/httpMethod.mid";
import { ClearConversationApi, DeleteConversationApi, GetConversationsApi, GetFollowingApi, StartConversationApi } from "@/service/api.service";
import { ResponseStatus } from "@/service/helpers/serviceConstants";
import { Conversation, SearchUser, Participant, Message } from "@/types/schema";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEllipsisVertical, faSearch } from '@fortawesome/free-solid-svg-icons';
import BridgeWidget from "../components/bridgeWidget";
import ChatSettingsSheet from "../components/chatSettingsSheet";
import ClearChatModal from "../components/clearChatModal";
import { ChatListSkeleton } from "../components/chatSkeleton";
import { getAvatarSrc } from "@/helpers/imageUtils";
import { ROUTES } from "@/routes";

// 1. Importar el socket
import { useSocket } from '@/components/context/socketContext';

const ChatList = () => {
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const { user: currentUser } = useAppSelector(state => state.authData);
    const { ok, data, apiMethod, loading } = useAppSelector(state => state.apiData);

    // 2. Extraer el socket y crear el estado de usuarios online
    const { socket, onlineUsers } = useSocket();

    const [conversations, setConversations] = useState<Conversation[]>([]);
    // El flag global "loading" lo pisan otras peticiones (p. ej. el clima), así que el
    // skeleton depende de si ya llegó (o falló) la lista de conversaciones
    const [hasLoadedConversations, setHasLoadedConversations] = useState(false);
    const [following, setFollowing] = useState<SearchUser[]>([]);
    const [searchQuery, setSearchQuery] = useState("");

    // Panel de ajustes de una conversación y confirmación de "Borrar chat"
    const [selectedChat, setSelectedChat] = useState<Conversation | null>(null);
    const [showSettings, setShowSettings] = useState(false);
    const [showClearModal, setShowClearModal] = useState(false);
    const [clearBusy, setClearBusy] = useState(false);

    const [typingConversations, setTypingConversations] = useState<Record<string, boolean>>({});
    const typingTimeouts = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

    useEffect(() => {
        if (!socket) return;

        const upsertConversationPreview = (message: Message) => {
            setConversations(prev => {
                const idx = prev.findIndex(c => c.id === message.conversationId);
                if (idx === -1) return prev; // conversation not loaded yet, ignore

                const updated = [...prev];
                const conv = { ...updated[idx], messages: [message] };
                updated.splice(idx, 1);
                return [conv, ...updated]; // move to top like a real inbox
            });
        };

        const handleReceiveMessage = (incomingMessage: Message) => {
            upsertConversationPreview(incomingMessage);
        };

        const handleMessageSent = (savedMessage: Message) => {
            upsertConversationPreview(savedMessage);
        };

        // Edición/borrado: solo actualiza el preview si es el último mensaje, sin reordenar
        const handleMessageUpdated = (updatedMessage: Message) => {
            setConversations(prev => prev.map(c =>
                c.id === updatedMessage.conversationId && c.messages?.[0]?.id === updatedMessage.id
                    ? { ...c, messages: [updatedMessage] }
                    : c
            ));
        };

        // 🟢 LÓGICA DE TYPING EN LISTA DE CHATS
        const handleUserTyping = (payload: { conversationId: string; userId: string; }) => {
            // Marcamos como escribiendo esta conversación
            setTypingConversations(prev => ({ ...prev, [payload.conversationId]: true }));

            // Watchdog por seguridad (si se pierde el stop_typing, lo apagamos a los 3s)
            if (typingTimeouts.current[payload.conversationId]) {
                clearTimeout(typingTimeouts.current[payload.conversationId]);
            }
            typingTimeouts.current[payload.conversationId] = setTimeout(() => {
                setTypingConversations(prev => ({ ...prev, [payload.conversationId]: false }));
            }, 3000);
        };

        const handleUserStopTyping = (payload: { conversationId: string; userId: string; }) => {
            if (typingTimeouts.current[payload.conversationId]) {
                clearTimeout(typingTimeouts.current[payload.conversationId]);
            }
            setTypingConversations(prev => ({ ...prev, [payload.conversationId]: false }));
        };

        socket.on('receive_message', handleReceiveMessage);
        socket.on('message_sent', handleMessageSent);
        socket.on('message_updated', handleMessageUpdated);
        socket.on('user_typing', handleUserTyping);
        socket.on('user_stop_typing', handleUserStopTyping);

        const timeouts = typingTimeouts.current;

        return () => {
            socket.off('receive_message', handleReceiveMessage);
            socket.off('message_sent', handleMessageSent);
            socket.off('message_updated', handleMessageUpdated);
            socket.off('user_typing', handleUserTyping);
            socket.off('user_stop_typing', handleUserStopTyping);
            Object.values(timeouts).forEach(clearTimeout);
        };
    }, [socket]);

    useEffect(() => {
        dispatch(GetApi([], GetConversationsApi));
        if (currentUser?.username) {
            dispatch(GetApi([currentUser.username], GetFollowingApi));
        }
    }, [dispatch, currentUser]);

    useEffect(() => {
        if (!ok && !loading && apiMethod === GetConversationsApi.name) {
            const onFailConversations = () => setHasLoadedConversations(true);
            onFailConversations();
        }
        if (ok) {
            if (apiMethod === GetConversationsApi.name) {
                const onSetConversations = () => {
                    setConversations(data as Conversation[]);
                    setHasLoadedConversations(true);
                };
                onSetConversations();
            }
            if (apiMethod === GetFollowingApi.name) {
                const onSetFollowing = () => {
                    setFollowing(data as SearchUser[]);
                };
                onSetFollowing();
            }

            if (apiMethod === StartConversationApi.name) {
                const newChat = data as Conversation;
                const partnerUser = newChat.participants?.find(p => p.userId !== currentUser?.id)?.user;
                navigate(`/chat/${newChat.id}`, { state: { partner: partnerUser } });
            }

        }
    }, [ok, data, apiMethod, loading, currentUser?.id, navigate, dispatch]);

    const handleStartChat = (recipientId: string) => {
        dispatch(PostApi([recipientId], StartConversationApi));
    };

    const openSettings = (e: React.MouseEvent, chat: Conversation) => {
        e.stopPropagation();
        setSelectedChat(chat);
        setShowSettings(true);
    };

    // "Borrar solo para mí": el servidor oculta lo anterior; refrescamos la vista previa
    const clearForMe = async () => {
        if (!selectedChat?.id || clearBusy) return;
        setClearBusy(true);
        const result = await ClearConversationApi(selectedChat.id);
        setClearBusy(false);
        if (result.status !== ResponseStatus.OK) return;
        setShowClearModal(false);
        dispatch(GetApi([], GetConversationsApi));
    };

    // "Borrar para ambos": la conversación desaparece de la lista
    const deleteForBoth = async () => {
        if (!selectedChat?.id || clearBusy) return;
        const id = selectedChat.id;
        setClearBusy(true);
        const result = await DeleteConversationApi(id);
        setClearBusy(false);
        if (result.status !== ResponseStatus.OK) return;
        setShowClearModal(false);
        setConversations(prev => prev.filter(c => c.id !== id));
    };

    const getPartner = (participants?: Participant[]) => {
        const partnerEntry = participants?.find(p => p.user?.username !== currentUser?.username);
        return partnerEntry?.user;
    };

    const filteredFollowing = following.filter(u =>
        u.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.displayName?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="flex flex-col h-full bg-white dark:bg-black text-black dark:text-white relative">
            <BridgeWidget />

            {/* SEARCH */}
            <div className="p-2 pt-4">
                <div className="relative group">
                    <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search your following..."
                        className="w-full bg-zinc-100 dark:bg-zinc-800 rounded-lg py-2 pl-9 pr-4 text-xs outline-none focus:ring-1 ring-zinc-300 dark:ring-zinc-600 transition-all"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
            </div>

            {/* CHAT LIST */}
            <div className="flex-1 overflow-y-auto px-1">
                {!hasLoadedConversations && conversations.length === 0 ? (
                    <ChatListSkeleton />
                ) : searchQuery.length > 0 ? (
                    <div className="mt-2">
                        <span className="px-3 text-[10px] font-bold text-zinc-400 uppercase tracking-tight">New Message</span>
                        {filteredFollowing.map(user => (
                            <div key={user.id} onClick={() => handleStartChat(user.id ?? "")} className="flex items-center gap-3 p-3 active:bg-zinc-100 dark:active:bg-zinc-900 rounded-xl mt-1 cursor-pointer">
                                <div className="relative shrink-0">
                                    <img src={getAvatarSrc(user.avatarUrl)} className="w-11 h-11 rounded-full object-cover border dark:border-zinc-800" />
                                </div>
                                <div className="flex flex-col">
                                    <span className="font-bold text-sm leading-none">@{user.username}</span>
                                    <span className="text-[11px] text-zinc-500 mt-1">{user.displayName}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="mt-2">
                        {conversations.map(chat => {
                            const partner = getPartner(chat.participants);
                            const lastMsg = chat.messages?.[chat.messages.length - 1];

                            // 4. VERIFICAR SI ESTÁ EN LA LISTA DEL SOCKET
                            const isOnline = partner?.id ? onlineUsers.includes(partner.id) : false;

                            const isTyping = typingConversations[chat.id ?? ""] || false;

                            return (
                                <div
                                    key={chat.id}
                                    onClick={() => navigate(`/chat/${chat.id}`, { state: { partner } })}
                                    className="group flex items-center gap-3 p-3 active:bg-zinc-100 dark:active:bg-zinc-900 transition-all rounded-xl cursor-pointer relative"
                                >
                                    <div className="relative shrink-0">
                                        <img src={getAvatarSrc(partner?.avatarUrl)} className="w-14 h-14 rounded-full object-cover border-2 border-transparent" />

                                        {/* 5. EL PUNTO DINÁMICO */}
                                        <div className={`absolute bottom-0 right-0 w-3.5 h-3.5 border-2 border-white dark:border-black rounded-full transition-colors duration-300 ${isOnline ? 'bg-green-500' : 'bg-zinc-400 dark:bg-zinc-600'}`} />
                                    </div>
                                    <div className="flex-1 flex flex-col min-w-0">
                                        <div className="flex justify-between items-baseline">
                                            <span className="font-bold text-sm truncate">{partner?.displayName || partner?.username}</span>
                                            <span className="text-[10px] text-zinc-400">
                                                {lastMsg?.createdAt ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                            </span>
                                        </div>
                                        {isTyping ? (
                                            <p className="text-xs text-blue-500 font-medium truncate leading-relaxed animate-pulse flex items-center gap-1">
                                                <span>escribiendo...</span>
                                            </p>
                                        ) : (
                                            <p className={`text-xs text-zinc-500 truncate leading-relaxed ${lastMsg?.deletedAt ? 'italic' : ''}`}>
                                                {lastMsg?.deletedAt ? "Mensaje eliminado" : (lastMsg?.content || "Tap to start chatting...")}
                                            </p>
                                        )}
                                    </div>
                                    {/* AJUSTES: ver perfil y borrar chat. Siempre visible (no solo al pasar el mouse) */}
                                    <button
                                        type="button"
                                        onClick={(e) => openSettings(e, chat)}
                                        className="p-2 -mr-1 text-zinc-400 hover:text-black dark:hover:text-white transition-colors active:opacity-50"
                                        title="Ajustes del chat"
                                        aria-label="Ajustes del chat"
                                    >
                                        <FontAwesomeIcon icon={faEllipsisVertical} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* AJUSTES DEL CHAT: ver perfil y borrar */}
            {showSettings && selectedChat && (
                <ChatSettingsSheet
                    partnerName={getPartner(selectedChat.participants)?.displayName || getPartner(selectedChat.participants)?.username || ''}
                    onViewProfile={() => {
                        const username = getPartner(selectedChat.participants)?.username;
                        setShowSettings(false);
                        if (username) navigate(ROUTES.PROFILE(username));
                    }}
                    onClearChat={() => {
                        setShowSettings(false);
                        setShowClearModal(true);
                    }}
                    onClose={() => setShowSettings(false)}
                />
            )}

            {/* CLEAR CHAT MODAL: borrar solo para mí o para ambos */}
            {showClearModal && (
                <ClearChatModal
                    busy={clearBusy}
                    onClearForMe={clearForMe}
                    onDeleteForBoth={deleteForBoth}
                    onCancel={() => setShowClearModal(false)}
                />
            )}

        </div>
    );
};

export default ChatList;