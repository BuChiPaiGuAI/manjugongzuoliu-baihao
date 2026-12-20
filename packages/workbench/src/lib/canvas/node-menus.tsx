import { Copy, Download, Film, Group, Image as ImageIcon, Music2, Plus, Scissors, Trash2, Ungroup } from "lucide-react";
import type { PluginMenuItem, ReadonlyCanvasNode } from "@infinite-canvas/plugin-sdk";
import { canvasApply, canvasDeleteNodes, canvasGroupNodes, canvasUngroupNodes, menus, nodeDuplicate } from "@infinite-canvas/plugin-sdk/builtin";
import { CanvasNodeType } from "@infinite-canvas/shared/canvas/schema/canvas";
import { PluginError } from "@infinite-canvas/shared/plugins";
import { builtinPlugin } from "@workbench/lib/plugins/registry";
import { hostActions } from "./host-actions";
import { readNodeResource } from "./node-registry";
import { readImageBlob } from "@workbench/services/image-storage";
import type { CanvasSession } from "./canvas-session";

export function registerCanvasNodeMenus(session: CanvasSession) {
    return builtinPlugin.extensions.contribute(menus, {
        id: "builtin:canvas-node-actions",
        value: {
            id: "builtin:canvas-node-actions",
            locations: ["canvas.nodeContext", "canvas.connectionContext", "canvas.selectionToolbar"],
            transform: ({ ctx, canvas, target, items }) => {
                if (session.signal.aborted || canvas.projectId !== session.projectId) return items;
                const options = { scope: canvas.scope };
                if (target.location === "canvas.connectionContext") return [...items, {
                    id: "builtin:delete", type: "action", icon: <Trash2 />, title: "删除", danger: true,
                    run: () => ctx.commands.execute(canvasApply, { ops: [{ type: "delete_connections", ids: [target.connectionId] }] }, options),
                }];
                if (target.location !== "canvas.nodeContext" && target.location !== "canvas.selectionToolbar") return items;
                const nodeIds = target.location === "canvas.selectionToolbar" ? [...target.nodeIds] : [...canvas.getSelectedIds()];
                const selected = new Set(nodeIds);
                const actions: PluginMenuItem[] = [];
                for (const [command, title, tooltip, Icon] of [[canvasGroupNodes, "打组", "用组节点包住选中节点", Group], [canvasUngroupNodes, "解散组", "取消节点分组", Ungroup]] as const) {
                    if (!ctx.commands.canExecute(command, { nodeIds }, options)) continue;
                    actions.push({
                        id: command === canvasGroupNodes ? "builtin:group" : "builtin:ungroup",
                        type: "action", icon: <Icon className="size-4" />, title, tooltip,
                        run: () => {
                            if (target.location === "canvas.nodeContext") {
                                const current = canvas.getSelectedIds();
                                if (current.length !== selected.size || current.some((id) => !selected.has(id))) throw new PluginError("PLUGIN_INACTIVE");
                            }
                            return ctx.commands.execute(command, { nodeIds }, options);
                        },
                    });
                }
                if (target.location === "canvas.selectionToolbar") return [...actions, ...items];

                // 节点专属操作：按节点类型显示复制图片、下载、截帧等。
                const node: ReadonlyCanvasNode | undefined = canvas.getNodes().find((item) => item.id === target.nodeId);
                const typeActions: PluginMenuItem[] = [];
                if (node) {
                    const nodeType = node.type;
                    const runDownload = () => hostActions.nodeDownloadResource({ nodeId: node.id });
                    if (nodeType === CanvasNodeType.Image) {
                        typeActions.push({
                            id: "builtin:copy-image", type: "action", icon: <Copy className="size-4" />, title: "复制图片",
                            run: async () => {
                                const resource = readNodeResource(node, "render", canvas.scope);
                                if (resource?.kind !== "image" || !(resource.storageKey || resource.url)) return;
                                const blob = await readImageBlob(resource.storageKey, resource.url, { signal: canvas.scope.signal });
                                if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) throw new PluginError("PLUGIN_OPERATION_FAILED");
                                await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
                            },
                        });
                        typeActions.push({ id: "builtin:download-image", type: "action", icon: <Download className="size-4" />, title: "下载图片", run: runDownload });
                    } else if (nodeType === CanvasNodeType.Video) {
                        typeActions.push({ id: "builtin:download-media", type: "action", icon: <Download className="size-4" />, title: "下载媒体", run: runDownload });
                        typeActions.push({ id: "builtin:capture-first", type: "action", icon: <Scissors className="size-4" />, title: "截取首帧", description: "在右侧生成图片节点", run: () => hostActions.nodeCaptureVideoFrame({ nodeId: node.id, position: "first" }) });
                        typeActions.push({ id: "builtin:capture-last", type: "action", icon: <Film className="size-4" />, title: "截取尾帧", description: "在右侧生成图片节点", run: () => hostActions.nodeCaptureVideoFrame({ nodeId: node.id, position: "last" }) });
                        typeActions.push({ id: "builtin:capture-current", type: "action", icon: <ImageIcon className="size-4" />, title: "截取当前帧", description: "在右侧生成图片节点", run: () => hostActions.nodeCaptureVideoFrame({ nodeId: node.id, position: "current", currentTime: (node.metadata as { currentTime?: number } | undefined)?.currentTime ?? 0 }) });
                    } else if (nodeType === CanvasNodeType.Audio) {
                        typeActions.push({ id: "builtin:download-audio", type: "action", icon: <Music2 className="size-4" />, title: "下载音频", run: runDownload });
                    }
                }

                return [...actions, {
                    id: "builtin:duplicate", type: "action", icon: <Plus />, title: "复制节点",
                    disabled: !ctx.commands.canExecute(nodeDuplicate, { nodeId: target.nodeId }, options),
                    run: () => ctx.commands.execute(nodeDuplicate, { nodeId: target.nodeId }, options),
                }, ...typeActions, ...items, {
                    id: "builtin:delete", type: "action", icon: <Trash2 />, title: "删除节点", danger: true,
                    disabled: !ctx.commands.canExecute(canvasDeleteNodes, { nodeIds: [target.nodeId] }, options),
                    run: () => ctx.commands.execute(canvasDeleteNodes, { nodeIds: [target.nodeId] }, options),
                }];
            },
        },
    });
}
