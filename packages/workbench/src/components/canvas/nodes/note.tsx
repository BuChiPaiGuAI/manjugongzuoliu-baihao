import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Bold } from "lucide-react";
import type { CanvasNodeContentProps } from "@infinite-canvas/plugin-sdk";

/** 便利贴：仅用于说明与注释，可在其中输入文字，并简单调整字号与粗细。 */
export function NoteContent({ ctx }: CanvasNodeContentProps) {
    const { node } = ctx;
    const [editing, setEditing] = useState(false);
    const textarea = useRef<HTMLTextAreaElement>(null);
    const content = node.metadata?.content || "";
    const fontSize = node.metadata?.fontSize || 14;
    const fontWeight = node.metadata?.fontWeight || 400;
    const color = node.metadata?.noteColor || "#FDE68A";

    useEffect(() => {
        if (!editing) return;
        textarea.current?.focus();
        textarea.current?.setSelectionRange(textarea.current.value.length, textarea.current.value.length);
        const outside = (event: PointerEvent) => { if (event.target instanceof Node && !textarea.current?.contains(event.target) && !(event.target instanceof Element && event.target.closest("[data-note-toolbar]"))) setEditing(false); };
        const wheel = (event: WheelEvent) => event.stopPropagation();
        const input = textarea.current;
        input?.addEventListener("wheel", wheel, { passive: false });
        window.addEventListener("pointerdown", outside, true);
        return () => { input?.removeEventListener("wheel", wheel); window.removeEventListener("pointerdown", outside, true); };
    }, [editing]);

    const update = (patch: { content?: string; fontSize?: number; fontWeight?: number }) => {
        void ctx.updateMetadata(patch).catch(() => undefined);
    };
    const style: CSSProperties = { background: color, color: "#3f3f46", fontSize, fontWeight, lineHeight: `${Math.round(fontSize * 1.5)}px` };

    return (
        <div className="relative flex h-full w-full flex-col rounded-xl shadow-[0_8px_24px_rgba(0,0,0,.14)]" style={style}
            onDoubleClick={(event) => { event.stopPropagation(); setEditing(true); }}>
            <div data-note-toolbar className="pointer-events-none absolute right-1.5 top-1.5 z-20 flex gap-1 opacity-0 transition group-hover/node:pointer-events-auto group-hover/node:opacity-100"
                onPointerDown={(event) => event.stopPropagation()}>
                <button type="button" title="缩小字号" className="pointer-events-auto grid size-5 place-items-center rounded bg-black/10 text-[10px] leading-none hover:bg-black/20" onClick={(event) => { event.stopPropagation(); update({ fontSize: Math.max(10, fontSize - 2) }); }}>A-</button>
                <button type="button" title="放大字号" className="pointer-events-auto grid size-5 place-items-center rounded bg-black/10 text-[10px] leading-none hover:bg-black/20" onClick={(event) => { event.stopPropagation(); update({ fontSize: Math.min(40, fontSize + 2) }); }}>A+</button>
                <button type="button" title="切换粗细" className={`pointer-events-auto grid size-5 place-items-center rounded hover:bg-black/20 ${fontWeight >= 600 ? "bg-black/20" : "bg-black/10"}`} onClick={(event) => { event.stopPropagation(); update({ fontWeight: fontWeight >= 600 ? 400 : 700 }); }}><Bold className="size-3" /></button>
            </div>
            {editing ? <textarea
                ref={textarea}
                value={content}
                onChange={(event) => update({ content: event.target.value })}
                onBlur={() => setEditing(false)}
                onKeyDown={(event) => { if (event.key === "Escape") setEditing(false); }}
                onPointerDown={(event) => event.stopPropagation()}
                onWheel={(event) => event.stopPropagation()}
                placeholder="写下说明或注释…"
                className="thin-scrollbar m-0 h-full w-full resize-none appearance-none overflow-y-auto whitespace-pre-wrap break-words border-none bg-transparent p-3 font-sans outline-none select-text"
                style={{ fontSize, fontWeight, lineHeight: `${Math.round(fontSize * 1.5)}px` }}
            /> : <div className="thin-scrollbar h-full w-full overflow-y-auto whitespace-pre-wrap break-words p-3 font-sans" onWheel={(event) => event.stopPropagation()}>
                {content || <span className="opacity-50">双击编辑说明…</span>}
            </div>}
        </div>
    );
}
