import { createPortal } from 'react-dom';

interface ClearChatModalProps {
    busy: boolean;
    onClearForMe: () => void;
    onDeleteForBoth: () => void;
    onCancel: () => void;
}

// Confirmación de "Borrar chat": elegir si se borra solo para mí o para ambos.
// Compartido por la lista de chats y la conversación.
const ClearChatModal = ({ busy, onClearForMe, onDeleteForBoth, onCancel }: ClearChatModalProps) =>
    createPortal(
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-zinc-900 w-full max-w-xs rounded-2xl overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
                <div className="p-6 text-center">
                    <h3 className="text-lg font-bold mb-2">¿Borrar chat?</h3>
                    <p className="text-sm text-zinc-500">Elige cómo quieres borrarlo. Los mensajes nuevos seguirán apareciendo.</p>
                </div>
                <div className="flex flex-col border-t dark:border-zinc-800">
                    <button
                        type="button"
                        onClick={onClearForMe}
                        disabled={busy}
                        className="px-4 py-3 text-sm font-medium border-b dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
                    >
                        Borrar solo para mí
                    </button>
                    <button
                        type="button"
                        onClick={onDeleteForBoth}
                        disabled={busy}
                        className="px-4 py-3 text-sm font-bold text-red-500 border-b dark:border-zinc-800 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                    >
                        Borrar para ambos
                    </button>
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={busy}
                        className="px-4 py-3 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );

export default ClearChatModal;
