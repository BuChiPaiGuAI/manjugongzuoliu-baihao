import { useEffect, useRef, useState, type WheelEvent } from "react";

/** 图片详情：支持鼠标滚轮缩放、拖拽平移、双击复位。 */
export function ZoomableImage({ src, alt }: { src: string; alt: string }) {
    const [scale, setScale] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

    useEffect(() => { setScale(1); setOffset({ x: 0, y: 0 }); }, [src]);

    const onWheel = (event: WheelEvent<HTMLDivElement>) => {
        event.preventDefault();
        const factor = Math.pow(1.0015, -event.deltaY);
        setScale((current) => Math.min(Math.max(current * factor, 0.1), 12));
    };
    const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
        (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!drag.current) return;
        setOffset({ x: drag.current.ox + event.clientX - drag.current.x, y: drag.current.oy + event.clientY - drag.current.y });
    };
    const onPointerUp = () => { drag.current = null; };
    const reset = () => { setScale(1); setOffset({ x: 0, y: 0 }); };

    return (
        <div
            className="flex max-h-[80vh] max-w-full cursor-grab select-none items-center justify-center overflow-hidden active:cursor-grabbing"
            onWheel={onWheel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onDoubleClick={reset}
            title="滚轮缩放 · 拖拽平移 · 双击复位"
        >
            <img
                src={src}
                alt={alt}
                draggable={false}
                className="max-h-[80vh] max-w-full object-contain"
                style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, transformOrigin: "center center" }}
            />
        </div>
    );
}
