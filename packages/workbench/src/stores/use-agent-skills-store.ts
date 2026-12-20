import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { nanoid } from "nanoid";

/**
 * 一个技能内的文件。path 用相对路径表达文件夹层级，
 * 例如 SKILL.md / references/api.md / scripts/run.py。
 */
export type SkillFile = { path: string; content: string };

/**
 * 用户自行上传的对话技能（skill）。
 * 启用后，技能内所有文本文件会作为 system prompt 的一部分挂载到画布对话模型。
 * 支持：单个 .md/.txt、整个文件夹（webkitdirectory）、.zip 压缩包。
 */
export type AgentSkill = {
    id: string;
    name: string;
    content: string;      // 兼容旧版：主文件内容（新结构下等于主文件 content）
    files: SkillFile[];   // 技能包含的全部文本文件（含相对路径）
    enabled: boolean;
    source: "file" | "folder" | "zip";
};

type AgentSkillsStore = {
    skills: AgentSkill[];
    addSkill: (name: string, files: SkillFile[], source?: AgentSkill["source"]) => void;
    removeSkill: (id: string) => void;
    removeSkills: (ids: string[]) => void;
    toggleSkill: (id: string, enabled: boolean) => void;
};

const STORE_KEY = "infinite-canvas-v1:agent_skills_store";
const storage = createJSONStorage<Pick<AgentSkillsStore, "skills">>(() => localStorage);

export const useAgentSkillsStore = create<AgentSkillsStore>()(
    persist(
        (set) => ({
            skills: [],
            addSkill: (name, files, source = "file") => set((state) => {
                const normalized = files
                    .filter((file) => file.content && file.content.trim())
                    .map((file) => ({ path: file.path || "SKILL.md", content: file.content }));
                if (!normalized.length) return state;
                const main = normalized.find((file) => /(^|\/)SKILL\.md$/i.test(file.path)) ?? normalized[0];
                return {
                    skills: [...state.skills, {
                        id: nanoid(),
                        name: name.trim() || "未命名技能",
                        content: main.content,
                        files: normalized,
                        enabled: true,
                        source,
                    }],
                };
            }),
            removeSkill: (id) => set((state) => ({ skills: state.skills.filter((skill) => skill.id !== id) })),
            removeSkills: (ids) => set((state) => {
                const set_ = new Set(ids);
                return { skills: state.skills.filter((skill) => !set_.has(skill.id)) };
            }),
            toggleSkill: (id, enabled) => set((state) => ({ skills: state.skills.map((skill) => (skill.id === id ? { ...skill, enabled } : skill)) })),
        }),
        {
            name: STORE_KEY,
            storage,
            version: 2,
            migrate: (persisted, _version) => {
                const old = persisted as { skills?: (Partial<AgentSkill> & { content?: string })[] } | undefined;
                const skills = (old?.skills ?? []).map((skill) => {
                    const content = skill.content ?? "";
                    const files = Array.isArray(skill.files) && skill.files.length
                        ? skill.files
                        : content ? [{ path: "SKILL.md", content }] : [];
                    return {
                        id: skill.id ?? nanoid(),
                        name: skill.name ?? "未命名技能",
                        content,
                        files,
                        enabled: skill.enabled !== false,
                        source: skill.source ?? ("file" as const),
                    } as AgentSkill;
                });
                return { skills };
            },
            partialize: (state) => ({ skills: state.skills }),
        },
    ),
);

/** 把技能内所有文本文件拼成可读的 system prompt 片段。 */
function skillToPrompt(skill: AgentSkill): string {
    const files = skill.files?.length
        ? skill.files
        : skill.content ? [{ path: "SKILL.md", content: skill.content }] : [];
    if (!files.length) return "";
    const body = files
        .map((file) => `--- 文件：${file.path} ---\n${file.content.trim()}`)
        .join("\n\n");
    return `【技能：${skill.name}】\n${body}`;
}

/** 把所有启用技能拼成 system prompt 片段；无启用技能时返回空串。 */
export function getEnabledSkillsPrompt(): string {
    const skills = useAgentSkillsStore.getState().skills.filter((skill) => skill.enabled);
    if (!skills.length) return "";
    const blocks = skills.map(skillToPrompt).filter(Boolean);
    if (!blocks.length) return "";
    return "\n\n以下是用户挂载的对话技能，请在日常回复中遵循其中的规则（技能内可包含多个文件，路径已标注）：\n\n" + blocks.join("\n\n");
}
