import { useEffect } from "react";
import { motion } from "motion/react";
import { ClipboardPaste, Upload } from "lucide-react";
import type { PluginMenuItem } from "@infinite-canvas/plugin-sdk";

import { CanvasMenuContent } from "./canvas-menu-content";
import { MOTION_POPOVER_SPRING } from "@workbench/components/ui/react-bits";
import { canvasThemes } from "@workbench/lib/canvas-theme";
import { useThemeStore } from "@workbench/stores/use-theme-store";
import { hostActions } from "@workbench/lib/canvas/host-actions";
import type { ContextMenuState } from "@workbench/types/canvas";

export function CanvasNodeContextMenu({ menu, onClose }: { menu: ContextMenuState; onClose: () => void }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const shellStyle = { left: menu.x, top: menu.y, background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text };

    useEffect(() => {
        // 菜单及其 React Portal 的 pointerdown 在下方容器停止传播，其余点击关闭菜单。
        window.addEventListener("pointerdown", onClose);
        return () => window.removeEventListener("pointerdown", onClose);
    }, [onClose]);

    const shell = (children: React.ReactNode) => (
        <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={MOTION_POPOVER_SPRING}
            className="fixed z-[80] min-w-44 origin-top-left overflow-hidden rounded-xl border p-1 shadow-2xl"
            data-canvas-no-zoom
            style={shellStyle}
            onPointerDown={(event) => event.stopPropagation()}
        >
            {children}
        </motion.div>
    );

    if (menu.type === "canvas") {
        const position = { x: menu.worldX, y: menu.worldY };
        const defaults: PluginMenuItem[] = [
            { id: "builtin:context-upload", type: "action", icon: <Upload className="size-4" />, title: "上传", description: "从本地添加图片 / 视频 / 音频", run: () => hostActions.canvasOpenMediaPicker({ position }) },
            { id: "builtin:context-paste", type: "action", icon: <ClipboardPaste className="size-4" />, title: "粘贴", description: "粘贴剪贴板中的节点或内容", run: () => hostActions.canvasPasteFromClipboard({ position }) },
            { id: "builtin:context-separator", type: "separator" },
        ];
        return shell(<CanvasMenuContent
            target={{ location: "canvas.create", position, extensions: false }}
            items={defaults}
            title="在此添加"
            onClose={onClose}
        />);
    }

    return shell(<CanvasMenuContent
        target={menu.type === "node" ? { location: "canvas.nodeContext", position: { x: menu.x, y: menu.y }, nodeId: menu.nodeId } : { location: "canvas.connectionContext", position: { x: menu.x, y: menu.y }, connectionId: menu.connectionId }}
        items={[]}
        onClose={onClose}
    />);
}
