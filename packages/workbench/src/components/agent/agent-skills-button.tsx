import { useMemo, useRef, useState } from "react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@infinite-canvas/plugin-sdk/ui/popover";
import { Check, Puzzle, Search, Upload } from "lucide-react";
import { toast } from "sonner";

import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { importSkillFromFiles } from "@workbench/lib/agent/skill-import";
import { useAgentSkillsStore } from "@workbench/stores/use-agent-skills-store";

/**
 * 聊天输入框的“对话技能”入口：这里只做启用/停用勾选，删除请到“设置 → 技能skill”。
 * 支持 .md/.txt、.zip 技能包，作为 system prompt 挂载到对话模型上。
 * 使用 Popover，点击界面别处即关闭。技能过多时可用搜索框过滤。
 */
export function AgentSkillsButton({ disabled }: { disabled?: boolean }) {
    const skills = useAgentSkillsStore((state) => state.skills);
    const addSkill = useAgentSkillsStore((state) => state.addSkill);
    const toggleSkill = useAgentSkillsStore((state) => state.toggleSkill);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const fileRef = useRef<HTMLInputElement>(null);

    const acceptFiles = async (list: FileList | null) => {
        if (!list?.length) return;
        try {
            const imported = await importSkillFromFiles(list);
            if (!imported) {
                toast.error("未从所选文件中读取到可用的文本内容。", workbenchMessageOptions.error);
                return;
            }
            addSkill(imported.name, imported.files, imported.source);
            toast.success(`已挂载技能「${imported.name}」（${imported.files.length} 个文件）`, workbenchMessageOptions.success);
        } catch {
            toast.error("读取技能失败，请检查文件格式。", workbenchMessageOptions.error);
        }
    };

    const enabledCount = skills.filter((skill) => skill.enabled).length;
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return skills;
        return skills.filter((skill) => skill.name.toLowerCase().includes(q));
    }, [skills, query]);

    return (
        <Popover open={open} onOpenChange={(next) => { if (!disabled) { setOpen(next); if (!next) setQuery(""); } }}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="agent-panel-action"
                    aria-label="对话技能"
                    title={`对话技能（已挂载 ${enabledCount} 个）`}
                    disabled={disabled}
                    onMouseDown={(event) => event.stopPropagation()}
                    onPointerDown={(event) => event.stopPropagation()}
                >
                    <Puzzle className="size-4" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                data-canvas-no-zoom
                side="top"
                align="start"
                sideOffset={8}
                className="z-[1200] w-80 max-w-[calc(100vw-24px)] rounded-xl border bg-(--workbench-elevated-panel) p-3 text-(--workbench-elevated-text) shadow-lg"
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={(event) => event.stopPropagation()}
                onOpenAutoFocus={(event) => event.preventDefault()}
            >
                <input
                    ref={fileRef}
                    type="file"
                    accept=".md,.markdown,.txt,.zip,text/markdown,text/plain,application/zip"
                    multiple
                    hidden
                    onChange={(event) => { void acceptFiles(event.target.files); event.target.value = ""; }}
                />
                <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">对话技能</span>
                        <button
                            type="button"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs transition hover:bg-black/5 dark:hover:bg-white/10"
                            onClick={() => fileRef.current?.click()}
                            title="上传 skill（删除请到 设置 → 技能skill）"
                        >
                            <Upload className="size-3.5" /> 上传
                        </button>
                    </div>

                    {/* 搜索框：技能过多时快速查找 */}
                    {skills.length > 3 ? (
                        <div className="mb-2 flex items-center gap-1.5 rounded-md border px-2 py-1">
                            <Search className="size-3.5 shrink-0 opacity-50" />
                            <input
                                type="text"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="搜索技能名称"
                                className="w-full bg-transparent text-xs outline-none placeholder:opacity-50"
                            />
                        </div>
                    ) : null}

                    <p className="mb-2 text-xs opacity-60">勾选即挂载到对话模型；删除请到「设置 → 技能skill」。</p>
                    {filtered.length ? (
                        <ul className="thin-scrollbar max-h-56 space-y-1 overflow-y-auto">
                            {filtered.map((skill) => (
                                <li key={skill.id} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs">
                                    <button
                                        type="button"
                                        aria-label={skill.enabled ? "停用技能" : "启用技能"}
                                        title={skill.enabled ? "已启用，点击停用" : "已停用，点击启用"}
                                        className={`grid size-5 shrink-0 cursor-pointer place-items-center rounded transition ${skill.enabled ? "bg-primary text-primary-foreground" : "border"}`}
                                        onClick={() => toggleSkill(skill.id, !skill.enabled)}
                                    >
                                        {skill.enabled ? <Check className="size-3.5" /> : null}
                                    </button>
                                    <span className="min-w-0 flex-1" title={skill.name}>
                                        <span className="block truncate">{skill.name}</span>
                                        <span className="block text-[10px] opacity-50">{skill.files?.length || 1} 个文件{skill.source === "zip" ? " · 压缩包" : skill.source === "folder" ? " · 文件夹" : ""}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="rounded-md border border-dashed py-4 text-center text-xs opacity-50">
                            {query ? "没有匹配的技能" : "尚未挂载技能"}
                        </div>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
