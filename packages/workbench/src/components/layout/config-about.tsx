import { ExternalLink } from "lucide-react";

import { APP_VERSION } from "@workbench/constant/env";

const UPSTREAM_LICENSE = "https://github.com/basketikun/infinite-canvas/blob/main/LICENSE";

/** 关于页：按 MIT 要求保留上游内核的版权与许可声明。 */
export function ConfigAbout() {
    return (
        <div className="storage-overview settings-network generation-workspace-controls space-y-4">
            <section className="rounded-xl border border-(--storage-line) p-5 sm:p-6" aria-label="开源组件与许可">
                <h3 className="m-0 text-base font-semibold">开源组件与许可</h3>
                <p className="mt-3 text-sm text-(--channel-secondary)">当前版本：<strong className="font-semibold">{APP_VERSION}</strong></p>
                <p className="mt-4 text-sm leading-7 text-(--channel-secondary)">
                    本工作台（不吃排骨-AI版-影视工作台）使用 <strong className="font-semibold">basketikun</strong> 开源的 <strong className="font-semibold">infinite-canvas</strong> 画布与工具内核，基于 <strong className="font-semibold">v1.1.0</strong> 开发，遵循 <strong className="font-semibold">MIT</strong> 许可。工作台新增的功能与编排与原上游来源分别记录，不宣称全部底层代码原创。
                </p>
                <p className="mt-4 text-sm leading-7 text-(--channel-secondary)">
                    infinite-canvas · Copyright © 2026 basketikun · MIT
                </p>
                <a className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4" href={UPSTREAM_LICENSE} target="_blank" rel="noreferrer">
                    查看所用版本的许可证<ExternalLink aria-hidden className="size-4" />
                </a>
                <p className="mt-5 border-t border-(--storage-line) pt-4 text-xs leading-6 text-(--channel-tertiary)">
                    随工程保留 LICENSE；其他依赖及素材继续适用各自许可。非商业使用也不等于可以删除版权声明。
                </p>
            </section>
        </div>
    );
}
