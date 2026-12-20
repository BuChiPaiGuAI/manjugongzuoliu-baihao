import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { CircleAlert, Puzzle, Trash2, Upload } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { importSkillFromFiles } from "@workbench/lib/agent/skill-import";
import { useAgentSkillsStore } from "@workbench/stores/use-agent-skills-store";
import { SettingsNetworkSwitch } from "./settings-network-controls";
import "./config-network.css";

/**
 * 设置里的「技能 skill」管理页。
 * 与聊天输入框共用同一份技能 store：左侧勾选可批量删除、右侧开关启用/停用。
 * 一个「上传skill」按钮（可选 .zip 压缩包）+ 一个可拖放区域，支持各种格式。
 */
export function ConfigPromptSources({ signal }: { signal: AbortSignal }) {
    const skills = useAgentSkillsStore((state) => state.skills);
    const addSkill = useAgentSkillsStore((state) => state.addSkill);
    const removeSkill = useAgentSkillsStore((state) => state.removeSkill);
    const removeSkills = useAgentSkillsStore((state) => state.removeSkills);
    const toggleSkill = useAgentSkillsStore((state) => state.toggleSkill);

    const [checked, setChecked] = useState<Set<string>>(new Set());
    const [dragOver, setDragOver] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    useLayoutEffect(() => {
        const reset = () => setChecked(new Set());
        signal.addEventListener("abort", reset, { once: true });
        return () => signal.removeEventListener("abort", reset);
    }, [signal]);

    const acceptFiles = async (list: FileList | null) => {
        if (!list?.length) return;
        try {
            const imported = await importSkillFromFiles(list);
            if (!imported) {
                toast.error("未从所选文件中读取到可用的文本内容。", workbenchMessageOptions.error);
                return;
            }
            addSkill(imported.name, imported.files, imported.source);
            toast.success(`已上传技能「${imported.name}」（${imported.files.length} 个文件）`, workbenchMessageOptions.success);
        } catch {
            toast.error("读取技能失败，请检查文件格式。", workbenchMessageOptions.error);
        }
    };

    const toggleChecked = (id: string) => setChecked((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    const deleteSelected = () => {
        const ids = Array.from(checked);
        if (!ids.length) return;
        removeSkills(ids);
        setChecked(new Set());
        toast.success(`已删除 ${ids.length} 个技能`, workbenchMessageOptions.success);
    };

    const allChecked = skills.length > 0 && checked.size === skills.length;
    const toggleAll = () => setChecked(allChecked ? new Set() : new Set(skills.map((skill) => skill.id)));

    return (
        <div className="prompt-source-list settings-network generation-workspace-controls">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <h3 className="m-0 text-sm font-semibold">技能 skill</h3>
                    <span className="text-xs text-(--channel-tertiary)">已上传 {skills.length} 个</span>
                </div>
                <input ref={fileRef} type="file" accept=".md,.markdown,.txt,.zip,text/markdown,text/plain,application/zip" multiple hidden
                    onChange={(event) => { void acceptFiles(event.target.files); event.target.value = ""; }} />
                <Button type="button" variant="ghost" size="xs" onClick={() => fileRef.current?.click()}>
                    <Upload className="size-3.5" /> 上传skill
                </Button>
            </div>

            <p className="mb-3 flex items-start gap-1.5 text-xs leading-relaxed text-(--channel-tertiary)">
                <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                这里管理聊天里挂载的对话技能。支持 .md / .txt 单文件与 .zip 压缩包（内部可含 SKILL.md 与多个子文件），也可把文件直接拖到下方区域。启用后会作为规则挂载到对话模型。删除技能请勾选后点「删除所选」。
            </p>

            {/* 拖放上传区：支持各种格式，交给 skill-import 统一解析 */}
            <div
                className={`mb-3 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-3 py-5 text-center transition ${dragOver ? "border-primary bg-primary/5" : "border-(--storage-line)"}`}
                onClick={() => fileRef.current?.click()}
                onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); event.stopPropagation(); setDragOver(true); } }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDragOver(false); void acceptFiles(event.dataTransfer.files); }}
            >
                <Upload className="size-5 opacity-50" />
                <span className="text-xs font-medium">把 skill 文件拖到这里，或点击选择</span>
                <span className="text-[10px] text-(--channel-tertiary)">支持 .md / .txt / .zip 等格式，压缩包会自动解压</span>
            </div>

            {skills.length ? (
                <>
                    <div className="mb-2 flex items-center gap-3 border-b border-(--storage-line) pb-2">
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                            <input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label="全选技能" />
                            全选
                        </label>
                        <Button type="button" variant="ghost" size="xs" disabled={!checked.size} className="text-red-500" onClick={deleteSelected}>
                            <Trash2 className="size-3.5" /> 删除所选{checked.size ? `（${checked.size}）` : ""}
                        </Button>
                    </div>
                    <ul className="space-y-1.5">
                        {skills.map((skill) => (
                            <li key={skill.id} className="flex items-center gap-3 rounded-lg border border-(--storage-line) px-3 py-2">
                                <input
                                    type="checkbox"
                                    checked={checked.has(skill.id)}
                                    onChange={() => toggleChecked(skill.id)}
                                    aria-label={`选择技能 ${skill.name}`}
                                />
                                <span className="grid size-7 shrink-0 place-items-center rounded-md bg-muted">
                                    <Puzzle className="size-3.5" />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm" title={skill.name}>{skill.name}</span>
                                    <span className="block text-xs text-(--channel-tertiary)">
                                        {skill.files?.length || 1} 个文件
                                        {skill.source === "zip" ? " · 压缩包" : skill.source === "folder" ? " · 文件夹" : " · 单文件"}
                                    </span>
                                </span>
                                <SettingsNetworkSwitch
                                    checked={skill.enabled}
                                    onCheckedChange={(enabled) => toggleSkill(skill.id, enabled)}
                                    aria-label={`启用技能 ${skill.name}`}
                                />
                            </li>
                        ))}
                    </ul>
                </>
            ) : (
                <div className="rounded-lg border border-dashed border-(--storage-line) py-6 text-center">
                    <Puzzle className="mx-auto mb-2 size-6 opacity-40" />
                    <p className="m-0 text-xs text-(--channel-tertiary)">还没有上传任何技能，点「上传skill」或把文件拖到上面的区域。</p>
                </div>
            )}
        </div>
    );
}
