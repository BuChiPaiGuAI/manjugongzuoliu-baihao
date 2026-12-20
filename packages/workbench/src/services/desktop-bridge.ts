/**
 * 桌面版（WebView2）桥接层。
 *
 * 仅在内置 Edge 窗口里运行时 window.pywebview.api 才存在；普通浏览器网页版下
 * getDesktopBridge() 返回 null，调用方据此隐藏/禁用桌面专属功能。
 */

export interface DataDirInfo {
    current: string;
    previous: string;
    default: string;
}

export interface SetDataDirResult {
    ok: boolean;
    path?: string;
    error?: string;
}

export interface ChooseFolderResult {
    ok: boolean;
    path: string;
    error: string;
}

interface PywebviewApi {
    get_data_info(): Promise<DataDirInfo>;
    choose_folder(): Promise<ChooseFolderResult>;
    set_data_dir(path: string): Promise<SetDataDirResult>;
    open_folder(path: string): Promise<boolean>;
    restart(): Promise<boolean>;
}

export interface DesktopBridge {
    getDataInfo(): Promise<DataDirInfo>;
    chooseFolder(): Promise<ChooseFolderResult>;
    setDataDir(path: string): Promise<SetDataDirResult>;
    openFolder(path: string): Promise<boolean>;
    restart(): Promise<boolean>;
}

declare global {
    interface Window {
        pywebview?: { api?: PywebviewApi };
    }
}

/** pywebview 注入 API 的就绪事件名。 */
const READY_EVENT = "pywebviewready";

/** 当前是否运行在桌面版内置窗口（API 已注入）。 */
export function isDesktopBridgeReady(): boolean {
    return typeof window !== "undefined" && Boolean(window.pywebview?.api);
}

/**
 * 等待并获取桌面桥接对象。
 * 网页版下 API 永不注入：这里等待最多 timeoutMs 后返回 null。
 */
export function waitForDesktopBridge(timeoutMs = 3000): Promise<DesktopBridge | null> {
    if (typeof window === "undefined") return Promise.resolve(null);

    const build = (api: PywebviewApi): DesktopBridge => ({
        getDataInfo: () => api.get_data_info(),
        chooseFolder: () => api.choose_folder(),
        setDataDir: (path) => api.set_data_dir(path),
        openFolder: (path) => api.open_folder(path),
        restart: () => api.restart(),
    });

    const ready = window.pywebview?.api;
    if (ready) return Promise.resolve(build(ready));

    return new Promise((resolve) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const finish = (api: PywebviewApi | undefined) => {
            if (timer) clearTimeout(timer);
            window.removeEventListener(READY_EVENT, onReady);
            resolve(api ? build(api) : null);
        };
        const onReady = () => finish(window.pywebview?.api);
        window.addEventListener(READY_EVENT, onReady, { once: true });
        timer = setTimeout(() => finish(undefined), timeoutMs);
    });
}
