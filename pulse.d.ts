/* Pulse 1.0 — публичные типы. */
export as namespace Pulse;

declare namespace Pulse {
    type AnyFunction = (...args: any[]) => any;
    type Reactive<T> = T;

    interface PulseConfig {
        errorHandler: ((err: Error, info?: string, meta?: ErrorMeta) => void) | null;
        warn: ((message: string, info?: unknown) => void) | null;
        strict: boolean;
        windowGlobals: boolean;
        legacyGlobals: boolean;
        autoMount: boolean;
        sanitizeHTML: ((html: string) => string) | null;
        urlPolicy: ((url: string, attr: string) => boolean | string | void) | null;
        restoreDom: boolean;
        trustedTypes: boolean;
        profiler: Profiler | null;
        performanceMarks: boolean;
    }

    interface ErrorMeta {
        componentStack: string;
        app: App | null;
        captured: boolean;
        stopped: boolean;
        [key: string]: unknown;
    }

    interface Profiler {
        onRender?(payload: Record<string, unknown>): void;
        onCommit?(payload: Record<string, unknown>): void;
        [key: string]: ((payload: Record<string, unknown>) => void) | undefined;
    }

    interface WatchOptions {
        immediate?: boolean;
        once?: boolean;
        deep?: boolean;
        flush?: 'sync' | 'post';
        handler?: WatchHandler<any>;
    }

    type WatchHandler<V = any> = (value: V, oldValue: V | undefined) => void;

    interface WatchStopHandle {
        (): void;
        stop(): void;
        destroy(): void;
    }

    interface WatchEffectStopHandle {
        (): void;
        stop(): void;
        destroy(): void;
        active(): boolean;
    }

    interface EffectOptions {
        label?: string;
        flush?: 'pre' | 'post';
        watchEffect?: boolean;
        owner?: unknown;
        [key: string]: unknown;
    }

    interface EffectHandle {
        readonly active: boolean;
        destroy(): void;
    }

    interface EffectScope {
        readonly active: boolean;
        run<T>(fn: () => T): T;
        stop(): void;
        on(): EffectScope;
    }

    interface PropOptions<T = any> {
        type?: unknown;
        default?: T;
        required?: boolean;
        validator?: (value: T) => boolean;
    }

    type PropDeclaration<T = any> = T | PropOptions<T>;

    interface ComponentDefinition<P extends Record<string, any> = Record<string, any>, S extends Record<string, any> = Record<string, any>> {
        $name?: string;
        $props?: { [K in keyof P]?: PropDeclaration<P[K]> };
        $html?: string;
        $value?: any;
        $computed?: Record<string, (this: S & ComponentInternals<P>) => any>;
        $watch?: Record<string, WatchHandler<any> | (WatchOptions & { handler: WatchHandler<any> })>;
        $init?: (this: S & ComponentInternals<P>) => void | Promise<void>;
        $mounted?: (this: S & ComponentInternals<P>) => void | Promise<void>;
        $beforeUnmount?: (this: S & ComponentInternals<P>) => void;
        $unmounted?: (this: S & ComponentInternals<P>) => void;
        $provide?: Record<string, any | ((this: S & ComponentInternals<P>) => any)>;
        $inject?: string[] | Record<string, string>;
        $emits?: string[];
        $shouldUpdate?: (this: S & ComponentInternals<P>, prevProps: P, nextProps: P) => boolean;
        $errorCaptured?: (this: S & ComponentInternals<P>, err: Error, info?: string, componentStack?: string) => boolean | void;
        [key: string]: any;
    }

    interface ComponentInternals<P extends Record<string, any> = Record<string, any>> {
        readonly $props: Readonly<P>;
        readonly $refs: Record<string, any>;
        readonly $el: Element;
        $value: any;
        $emit(name: string, detail?: any): boolean;
    }

    interface ComponentEntry {
        def: ComponentDefinition;
        template: DocumentFragment | null;
        tag: string;
    }

    interface MountRecord {
        app: App;
        host: Element;
        bag: Array<() => void>;
        refs: Record<string, any>;
        scope: Record<string, any>;
        nodes: Node[];
        snapshot: Node[] | null;
        active: boolean;
    }

    interface App {
        readonly id: number;
        config: PulseConfig;
        components: Map<string, ComponentEntry>;
        globals: Map<string, unknown>;
        provides: Record<string, unknown>;
        refs: Record<string, any>;
        selectSyncs: Set<AnyFunction>;
        mounts: Set<MountRecord>;
        plugins: Set<AnyFunction | { install(app: App, ...args: any[]): void }>;
        version: string;
        component(def: ComponentDefinition): ComponentDefinition;
        component(name: string, def?: ComponentDefinition): ComponentDefinition;
        register(name: string, value: unknown): App;
        registerGlobals(map: Record<string, unknown>): App;
        provide(key: string, value: unknown): App;
        use(plugin: AnyFunction | { install(app: App, ...args: any[]): void }, ...args: any[]): App;
        mount(target?: string | Element): MountRecord | null;
        unmount(target?: string | Element): App;
        nextTick(fn?: () => void): Promise<void>;
        flushSync(fn?: () => void): void;
    }

    interface CreateAppOptions extends Partial<PulseConfig> {
        config?: Partial<PulseConfig>;
    }

    type ComputedValues<T> = T extends { $computed?: infer C }
        ? { [K in keyof C]: C[K] extends (...args: any[]) => infer R ? R : any }
        : {};

    interface PulseAPI {
        readonly version: string;
        config: PulseConfig;
        state<T extends object>(def: T & ThisType<T & ComputedValues<T>>, options?: Record<string, any>): Reactive<T> & ComputedValues<T>;
        component(def: ComponentDefinition): ComponentDefinition;
        component(name: string, def?: ComponentDefinition): ComponentDefinition;
        createApp(options?: CreateAppOptions): App;
        memo<T extends ComponentDefinition>(def: T, areEqual?: boolean | ((prev: any, next: any) => boolean)): T;
        mount(target?: string | Element): MountRecord | null;
        unmount(target?: string | Element): App;
        nextTick(fn?: () => void): Promise<void>;
        flushSync(fn?: () => void): void;
        batch<T>(fn: () => T): T;
        startTransition<T>(fn: () => T): T;
        watch<T extends object, K extends keyof T>(target: T, key: K, handler: WatchHandler<T[K]>, options?: WatchOptions): WatchStopHandle;
        watch<T extends object>(target: T, key: null | undefined, handler: WatchHandler<T>, options?: WatchOptions): WatchStopHandle;
        watch<T extends object>(target: T, handler: WatchHandler<T>, options?: WatchOptions): WatchStopHandle;
        watch<T extends object>(target: T, key: keyof T | null | undefined, options: WatchOptions & { handler: WatchHandler<any> }): WatchStopHandle;
        dispose(target: object): boolean;
        effect(runFn: () => void | (() => void), options?: EffectOptions): EffectHandle;
        watchEffect(fn: () => void | (() => void), options?: EffectOptions): WatchEffectStopHandle;
        effectScope(): EffectScope;
        onScopeDispose(fn: () => void): boolean;
        toRaw<T>(value: T): T;
        markRaw<T extends object>(value: T): T;
        isReactive(value: unknown): boolean;
        isReadonly(value: unknown): boolean;
        isShallow(value: unknown): boolean;
        shallowReactive<T extends object>(value: T): T;
        readonly<T extends object>(value: T): T;
        register(name: string, value: unknown): void;
        registerGlobals(map: Record<string, unknown>): void;
        readonly refs: Record<string, any>;
        readonly app: App;
    }
}

declare const Pulse: Pulse.PulseAPI;
export = Pulse;
