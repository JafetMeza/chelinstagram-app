import '../lib/fonts';
import { TextOverlay } from '../lib/types';
import { OVERLAY_TEXT_CLASS, getOverlayBoxStyle, getOverlayPositionStyle, getOverlayTextStyle } from '../lib/overlayStyle';

interface TextOverlayLayerProps {
    overlays: TextOverlay[];
    selectedId?: string | null;
    onPointerDownOverlay?: (id: string, e: React.PointerEvent) => void;
    // Tirador del borde derecho: solo se muestra en la caja seleccionada y solo en el editor
    onPointerDownResize?: (id: string, e: React.PointerEvent) => void;
}

const TextOverlayLayer = ({ overlays, selectedId, onPointerDownOverlay, onPointerDownResize }: TextOverlayLayerProps) => {
    const interactive = !!onPointerDownOverlay;

    return (
        <div className="absolute inset-0 pointer-events-none">
            {overlays.map((o) => (
                <div
                    key={o.id}
                    onPointerDown={interactive ? (e) => onPointerDownOverlay!(o.id, e) : undefined}
                    className={`absolute ${OVERLAY_TEXT_CLASS}
                        ${interactive ? 'pointer-events-auto cursor-grab active:cursor-grabbing touch-none' : ''}
                        ${selectedId === o.id ? 'outline-2 outline-dashed outline-white/70 outline-offset-4 rounded-sm' : ''}`}
                    style={{ ...getOverlayPositionStyle(o), ...getOverlayBoxStyle(o), ...getOverlayTextStyle(o) }}
                >
                    {o.text}
                    {onPointerDownResize && selectedId === o.id && (
                        <div
                            role="presentation"
                            aria-label="Cambiar ancho del texto"
                            onPointerDown={(e) => {
                                e.stopPropagation(); // que no arranque el arrastre del texto
                                onPointerDownResize(o.id, e);
                            }}
                            className="absolute top-1/2 -right-4 -translate-y-1/2 w-2.5 h-8 rounded-full bg-white shadow cursor-ew-resize pointer-events-auto touch-none"
                        />
                    )}
                </div>
            ))}
        </div>
    );
};

export default TextOverlayLayer;
