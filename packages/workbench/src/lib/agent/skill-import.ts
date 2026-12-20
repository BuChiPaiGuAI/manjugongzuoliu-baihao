import { strFromU8, unzipSync } from "fflate";

import type { SkillFile } from "@workbench/stores/use-agent-skills-store";

/** 导入一个或一批文件后得到的技能数据。 */
export type ImportedSkill = { name: string; files: SkillFile[]; source: "file" | "folder" | "zip" };

const TEXT_EXT = /\.(md|markdown|mdx|txt|text|json|jsonc|ya?ml|toml|py|js|jsx|ts|tsx|css|scss|html?|xml|csv|sh|bat|ps1|sql|rst|ini|cfg|conf|env|example|template)$/i;
const TEXT_BASENAME = /^(SKILL|README|LICENSE|Makefile|Dockerfile|NOTICE|CHANGELOG|AGENTS|CLAUDE)(\..*)?$/i;
const SKIP_PARTS = /(^|\/)(node_modules|\.git|__pycache__|\.vscode|\.idea)(\/|$)/i;

function isTextFile(path: string): boolean {
    const base = path.split("/").pop() ?? path;
    return TEXT_EXT.test(path) || TEXT_BASENAME.test(base) || !/\.[a-z0-9]+$/i.test(base);
}

function stripRoot(path: string): string {
    const cleaned = path.replace(/\\/g, "/").replace(/^\.\//, "");
    const parts = cleaned.split("/");
    // webkitdirectory 的 webkitRelativePath 首段是所选文件夹名；zip 首段常是顶层目录。
    // 若存在 SKILL.md 的公共顶层目录，去掉它以还原标准 skill 结构。
    if (parts.length > 1) return parts.slice(1).join("/");
    return parts[0] || "SKILL.md";
}

function decode(bytes: Uint8Array): string | null {
    // 含 NUL 视为二进制，跳过
    for (let i = 0; i < bytes.length; i++) if (bytes[i] === 0) return null;
    return strFromU8(bytes);
}

async function collectFromFiles(files: File[], isFolder: boolean): Promise<SkillFile[]> {
    const out: SkillFile[] = [];
    for (const file of files) {
        const rawPath = isFolder ? (file.webkitRelativePath || file.name) : file.name;
        if (SKIP_PARTS.test("/" + rawPath.replace(/\\/g, "/"))) continue;
        if (!isTextFile(rawPath)) continue;
        let content: string | null;
        try {
            content = decode(new Uint8Array(await file.arrayBuffer()));
        } catch {
            content = null;
        }
        if (content === null || !content.trim()) continue;
        out.push({ path: stripRoot(rawPath), content });
    }
    return out;
}

async function collectFromZip(file: File): Promise<SkillFile[]> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const entries = unzipSync(bytes);
    const out: SkillFile[] = [];
    for (const [rawPath, data] of Object.entries(entries)) {
        if (rawPath.endsWith("/")) continue; // 目录条目
        if (SKIP_PARTS.test("/" + rawPath)) continue;
        if (!isTextFile(rawPath)) continue;
        const content = decode(data as Uint8Array);
        if (content === null || !content.trim()) continue;
        out.push({ path: stripRoot(rawPath), content });
    }
    return out;
}

/** 顶层目录名（作为技能默认名）。 */
function topLevelName(files: File[], isFolder: boolean): string {
    if (isFolder && files[0]?.webkitRelativePath) return files[0].webkitRelativePath.split("/")[0] || "未命名技能";
    return "";
}

/**
 * 把用户选择的文件解析为技能。
 * - 单个 .zip：解压内部文本文件
 * - 文件夹（webkitdirectory）：按相对路径收集文本文件
 * - 其他：按普通文本文件收集
 */
export async function importSkillFromFiles(fileList: FileList | File[]): Promise<ImportedSkill | null> {
    const files = Array.from(fileList ?? []);
    if (!files.length) return null;
    const isFolder = files.some((file) => Boolean((file as File & { webkitRelativePath?: string }).webkitRelativePath));

    // 单个压缩包优先按 zip 处理
    if (!isFolder && files.length === 1 && /\.zip$/i.test(files[0].name)) {
        const zipFiles = await collectFromZip(files[0]);
        if (!zipFiles.length) return null;
        const name = files[0].name.replace(/\.zip$/i, "") || "未命名技能";
        return { name, files: zipFiles, source: "zip" };
    }

    const collected = await collectFromFiles(files, isFolder);
    if (!collected.length) return null;
    const name = topLevelName(files, isFolder) || (files.length === 1 ? files[0].name.replace(/\.[a-z0-9]+$/i, "") : `${files.length} 个文件`);
    return { name, files: collected, source: isFolder ? "folder" : "file" };
}
