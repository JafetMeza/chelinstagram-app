import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrash, faUser } from '@fortawesome/free-solid-svg-icons';

interface ChatSettingsSheetProps {
    partnerName: string;
    onViewProfile: () => void;
    onClearChat: () => void;
    onClose: () => void;
}

// Panel de ajustes de una conversación. Se usa desde la lista y desde el chat.
// Se monta en body (portal) para no quedar debajo de la barra de navegación.
const ChatSettingsSheet = ({ partnerName, onViewProfile, onClearChat, onClose }: ChatSettingsSheetProps) =>
    createPortal(
        <div
            className="fixed inset-0 z-100 overflow-y-auto bg-black/50 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={onClose}
        >
            <div className="min-h-dvh flex items-end lg:items-center justify-center p-3">
                <div
                    className="w-full max-w-sm flex flex-col gap-3 pb-[env(safe-area-inset-bottom)] animate-in slide-in-from-bottom-4 duration-200"
                    onClick={e => e.stopPropagation()}
                >
                    <p className="text-center text-xs font-semibold text-zinc-500 truncate px-4">{partnerName}</p>
                    <div className="bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden border dark:border-zinc-800 text-black dark:text-white">
                        <button
                            type="button"
                            onClick={onViewProfile}
                            className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        >
                            Ver perfil
                            <FontAwesomeIcon icon={faUser} className="text-zinc-400" />
                        </button>
                        <button
                            type="button"
                            onClick={onClearChat}
                            className="w-full flex items-center justify-between px-4 py-3 text-sm font-bold text-red-500 border-t dark:border-zinc-800 hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                            Borrar chat
                            <FontAwesomeIcon icon={faTrash} />
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full rounded-2xl bg-white dark:bg-zinc-900 border dark:border-zinc-800 px-4 py-3 text-sm font-semibold text-black dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    >
                        Cancelar
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );

export default ChatSettingsSheet;
