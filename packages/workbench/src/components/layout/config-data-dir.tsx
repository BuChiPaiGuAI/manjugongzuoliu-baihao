import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { CircleAlert, FolderOpen, LoaderCircle } from "lucide-react";
import { AlertDialog } from "radix-ui";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { waitForDesktopBridge, type DataDirInfo, type DesktopBridge } from "@workbench/services/desktop-bridge";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import "./config-local-storage.css";

/**
 * 数据目录设置卡片：仅桌面版（WebView2）显示。
 * 网页版下检测不到桥接 API，整块不渲染。
 *
 * 交互：选文件夹 -> 自动写入配置 -> 弹出「重启后生效」提示（不自动重启）。
 */
export function ConfigDataDir() {
    const [bridge, setBridge] = useState<DesktopBridge | null>(null);
    const [checked, setChecked] = useState(false);
    const [info, setInfo] = useState<DataDirInfo | null>(null);
    const [path, setPath] = useState("");
    const [busy, setBusy] = useState(false);
    const [restartHint, setRestartHint] = useState(false);

    useEffect(() => {
        let alive = true;
        void waitForDesktopBridge(2500).then((api) => {
            if (!alive) return;
            setBridge(api);
            setChecked(true);
            if (api) void api.getDataInfo().then((data) => {
                if (!alive) return;
                setInfo(data);
                setPath(data.current);
            }).catch(() => { /* 读取失败保持空 */ });
        });
        return () => { alive = false; };
    }, []);

    if (!checked || !bridge) return null;

    async function chooseFolder() {
        setBusy(true);
        try {
            const result = await bridge!.chooseFolder();
            if (result?.ok && result.path) {
                // 选好后自动写入配置（无需用户再点"应用"按钮）
                const saved = await bridge!.setDataDir(result.path);
                if (!saved.ok) {
                    toast.error(saved.error || "保存目录失败，请重试。", workbenchMessageOptions.error);
                    return;
                }
                setPath(result.path);
                // 刷新信息：current 变为新目录、previous 记录旧目录
                void bridge!.getDataInfo().then((data) => setInfo(data)).catch(() => {});
                // 弹出提示：需重启才生效（由用户自行重启，不自动执行）
                setRestartHint(true);
            } else if (result && result.ok === false) {
                toast.error("无法打开文件夹选择窗口：" + (result.error || "请重试"), workbenchMessageOptions.error);
            }
            // ok 且无 path = 用户主动取消，保持原目录、不提示
        } catch (error) {
            toast.error("选择文件夹失败：" + (error instanceof Error ? error.message : "请重试"), workbenchMessageOptions.error);
        } finally {
            setBusy(false);
        }
    }

    async function openFolder(folder: string) {
        try {
            await bridge!.openFolder(folder);
        } catch {
            toast.error("打开文件夹失败。", workbenchMessageOptions.error);
        }
    }

    const previous = info?.previous ?? "";

    return (
        <section className="rounded-xl border border-(--storage-line) p-5 sm:p-6" aria-label="数据目录设置">
            <h3 className="m-0 text-sm font-semibold">数据保存位置</h3>

            <div className="mt-4">
                <div className="flex flex-wrap items-center gap-2">
                    <Input readOnly value={path} placeholder="尚未选择文件夹" aria-label="数据保存目录" className="min-w-0 flex-1 font-mono text-xs" />
                    <Button type="button" variant="outline" aria-busy={busy} aria-disabled={busy} disabled={busy} onClick={() => void chooseFolder()}>
                        {busy ? <LoaderCircle aria-hidden className="size-3.5 animate-spin" /> : <FolderOpen aria-hidden className="size-3.5" />}选择文件夹
                    </Button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-(--storage-secondary)">
                    画布、项目、图片视频与配置都保存在这里。默认位置为 D:\yingshigongzuotai。修改后需重启软件才会生效，旧数据需自行手动迁移到新目录。
                </p>
            </div>

            {previous && (
                <div className="mt-4 rounded-lg border border-(--storage-line) p-3">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-(--storage-secondary)">旧数据目录</span>
                        <Button type="button" variant="ghost" size="xs" onClick={() => void openFolder(previous)}>
                            <FolderOpen aria-hidden className="size-3.5" />打开旧目录
                        </Button>
                    </div>
                    <Input readOnly value={previous} aria-label="旧数据目录" className="font-mono text-xs" />
                    <p className="mt-2 text-xs text-(--storage-secondary)">
                        旧目录里还有你之前的画布和文件。软件不会自动搬移，请打开旧目录把内容<strong>复制</strong>到上面的新目录，按需覆盖，确认无误后旧目录可自行删除。
                    </p>
                </div>
            )}

            {restartHint && (
                <AlertDialog.Root open onOpenChange={(open) => { if (!open) setRestartHint(false); }}>
                    <AlertDialog.Portal container={typeof document !== "undefined" ? document.querySelector<HTMLElement>('[role="dialog"]') ?? undefined : undefined}>
                        <AlertDialog.Overlay className="fixed inset-0 z-[1100] bg-black/45 duration-200 ease-out motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0" />
                        <AlertDialog.Content className="workbench-dialog generation-workspace-controls fixed top-[100px] left-1/2 z-[1100] w-[calc(100%_-_16px)] max-w-[416px] -translate-x-1/2 rounded-lg bg-(--workbench-elevated-panel) px-6 py-5 text-(--workbench-elevated-text) shadow-lg outline-none duration-200 ease-out motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95"
                            onEscapeKeyDown={(event) => event.stopPropagation()}>
                            <div className="flex items-start gap-2">
                                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 fill-[light-dark(#faad14,#d89614)] text-(--workbench-elevated-panel)" />
                                <AlertDialog.Title className="m-0 text-base font-semibold">数据目录已更新</AlertDialog.Title>
                            </div>
                            <AlertDialog.Description className="mt-2 ml-6 text-sm leading-relaxed">
                                新目录已保存，但需要<strong>重启软件</strong>后才会生效。请自行关闭并重新打开本软件；旧目录里的数据需手动复制到新目录。
                            </AlertDialog.Description>
                            <div className="mt-4 flex justify-end">
                                <AlertDialog.Action asChild>
                                    <Button type="button" variant="default" size="sm" onClick={() => setRestartHint(false)}>知道了</Button>
                                </AlertDialog.Action>
                            </div>
                        </AlertDialog.Content>
                    </AlertDialog.Portal>
                </AlertDialog.Root>
            )}
        </section>
    );
}
