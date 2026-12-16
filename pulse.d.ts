/* Pulse 1.1 — публичные типы. */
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

    /* ---------- Стили ---------- */
    type StyleSource = string | Record<string, any> | Array<string | Record<string, any> | null | false | undefined>;

    interface StyleSheetRecord {
        key: string;
        id: string;
        raw: string;
        css: string;
        element: Element | null;
        scope: string | number | null;
        update(next: StyleSource): StyleSheetRecord;
        remove(): boolean;
    }

    interface LinkSheetRecord {
        key: string;
        id: string;
        href: string;
        element: Element | null;
        remove(): boolean;
    }

    interface StyleInjectOptions {
        key?: string;
        id?: string;
        scope?: string | number;
        media?: string;
        supports?: string;
        layer?: string;
        container?: Element | DocumentFragment;
        nonce?: string;
    }

    interface UtilityOptions {
        className?: string;
        prefix?: string;
        key?: string;
        layer?: string;
        media?: string;
        container?: Element | DocumentFragment;
        nonce?: string;
    }

    interface UtilitiesWatcher {
        scan(): number;
        stop(): void;
    }

    type PulsarVariableValue = string | number;
    type PulsarDeclarationValue = string | number | ((dynamicValue: string) => string);
    type PulsarRuleDefinition =
        | Array<[string, PulsarDeclarationValue]>
        | [string, PulsarDeclarationValue]
        | Record<string, PulsarDeclarationValue>;

    interface PulsarApplyOptions {
        braces?: boolean;
        vars?: Record<string, PulsarVariableValue>;
        rules?: Record<string, PulsarRuleDefinition>;
        extend?: boolean;
    }

    interface PulsarConfigOptions {
        vars?: Record<string, PulsarVariableValue>;
        rules?: Record<string, PulsarRuleDefinition>;
        extend?: boolean;
        replace?: boolean;
        base?: PulsarAPI;
    }

    interface PulsarDefaults {
        vars: Record<string, PulsarVariableValue>;
        rules: Record<string, PulsarRuleDefinition>;
    }

    interface PulsarAPI {
        version: string;
        vars: Record<string, PulsarVariableValue>;
        rules: Record<string, PulsarRuleDefinition>;
        readonly defaults: PulsarDefaults;
        apply(input: string, braces?: boolean): string;
        apply(input: string, options?: PulsarApplyOptions): string;
        css(styles: Record<string, any>): string;
        configure(options?: PulsarConfigOptions): PulsarAPI;
        reset(): PulsarAPI;
        create(options?: PulsarConfigOptions): PulsarAPI;
        setVars(vars?: Record<string, PulsarVariableValue>): PulsarAPI;
        setRules(rules?: Record<string, PulsarRuleDefinition>): PulsarAPI;
        default: PulsarAPI['apply'];
    }

    interface StylesAPI {
        readonly library: any;
        readonly sheets: Map<string, StyleSheetRecord>;
        readonly nonce: string | null;
        use(plugin: any, options?: {
            utilities?: boolean | Record<string, any>;
            vars?: Record<string, PulsarVariableValue>;
            rules?: Record<string, PulsarRuleDefinition>;
            extend?: boolean;
            replace?: boolean;
        }): StylesAPI;
        setNonce(nonce: string | null): StylesAPI;
        inject(input: StyleSource, options?: string | StyleInjectOptions): StyleSheetRecord;
        remove(id: string | { key: string }): boolean;
        clear(): StylesAPI;
        get(id: string): StyleSheetRecord | undefined;
        list(): StyleSheetRecord[];
        css(value: StyleSource): string;
        scopeCss(css: string, attr: string): string;
        scopeSelector(selector: string, attr: string): string;
        scope(input: StyleSource, scope: string | number): string;
        href(url: string, options?: {
            key?: string;
            id?: string;
            media?: string;
            crossorigin?: string;
            container?: Element | DocumentFragment;
            nonce?: string;
        }): LinkSheetRecord;
        apply(utilities: string, braces?: boolean | PulsarApplyOptions): string;
        utilityCss(utilities: string): string;
        utilityClass(utilities: string, options?: UtilityOptions): string;
        utility(utilities: string, options?: UtilityOptions): string;
        scan(root?: Element | Document | DocumentFragment): number;
        enableUtilities(options?: {
            root?: Element | Document | DocumentFragment;
            scan?: boolean;
            observe?: boolean;
        }): UtilitiesWatcher;
        escapeSelector(name: string): string;
    }

    /* ---------- Доступность ---------- */
    interface FocusOptions {
        includeRoot?: boolean;
        tabindexSort?: boolean;
        tabindex?: boolean;
        keepTabindex?: boolean;
        scroll?: boolean;
        block?: ScrollLogicalPosition;
        inline?: ScrollLogicalPosition;
        behavior?: ScrollBehavior;
        preventScroll?: boolean;
    }

    type A11yPoliteness = 'polite' | 'assertive';

    interface AnnounceOptions {
        politeness?: A11yPoliteness;
        container?: Element;
        timeout?: number;
    }

    interface FocusTrapOptions {
        active?: boolean;
        returnFocus?: boolean;
        initialFocus?: string | Element | false;
        escapeDeactivates?: boolean;
        clickOutsideDeactivates?: boolean;
        allowOutsideClick?: boolean;
        guard?: boolean;
        onEscape?: (event: Event, deactivate: (reason?: string) => void) => void;
        onDeactivate?: (reason?: string) => void;
    }

    interface FocusTrap {
        (reason?: string): void;
        activate(): FocusTrap;
        deactivate(reason?: string): void;
        release(reason?: string): void;
        destroy(reason?: string): void;
        element: Element;
        readonly active: boolean;
    }

    interface ModalOptions extends Omit<FocusTrapOptions, 'returnFocus'> {
        open?: boolean;
        role?: string;
        ariaModal?: boolean;
        labelledBy?: string;
        describedBy?: string;
        label?: string;
        closeOnBackdrop?: boolean;
        closeOnEscape?: boolean;
        hideBackground?: boolean;
        lockScroll?: boolean;
        restoreFocus?: boolean;
        returnFocus?: string | Element;
        forceRole?: boolean;
        guardFocus?: boolean;
        onOpen?: (controller: ModalController) => void;
        onClose?: (reason?: string, controller?: ModalController) => void;
    }

    interface ModalController {
        element: Element;
        readonly isOpen: boolean;
        open(): ModalController;
        close(reason?: string): ModalController;
        toggle(): ModalController;
        destroy(): ModalController;
    }

    interface LiveRegions {
        polite?: Element;
        assertive?: Element;
        [key: string]: Element | undefined;
    }

    interface A11yAPI {
        isFocusable(element: Element): boolean;
        isVisible(element: Element): boolean;
        getFocusable(container: string | Element | DocumentFragment, options?: FocusOptions): Element[];
        focusElement(target: string | Element, options?: FocusOptions): boolean;
        focusFirst(container: string | Element | DocumentFragment, options?: FocusOptions): boolean;
        saveFocus(): () => boolean;
        restoreFocus(target?: string | Element): boolean;
        createFocusTrap(container: string | Element, options?: FocusTrapOptions): FocusTrap;
        focusTrap(container: string | Element, options?: FocusTrapOptions): FocusTrap;
        trapFocus(container: string | Element, options?: FocusTrapOptions): FocusTrap;
        announce(message: unknown, options?: A11yPoliteness | AnnounceOptions): Element | null;
        clearAnnouncements(politeness?: A11yPoliteness): A11yAPI;
        ensureLiveRegion(politeness?: A11yPoliteness, container?: Element): Element | null;
        readonly liveRegions: LiveRegions;
        hideOthers(element: Element): () => void;
        lockScroll(): () => void;
        createModal(target: string | Element | (() => Element | null), options?: ModalOptions): ModalController | null;
        modal(target: string | Element | (() => Element | null), options?: ModalOptions): ModalController | null;
        prefersReducedMotion(): boolean;
        onReducedMotionChange(handler: (reduced: boolean) => void, options?: { immediate?: boolean }): () => void;
        motionSafe<T>(fn: () => T, fallback?: () => T): T | undefined;
        readonly prefersReducedMotionQuery: MediaQueryList | null;
    }

    /* ---------- Роутер ---------- */
    interface RouteMeta {
        title?: string | false;
        announce?: string | false | ((to: RouteLocationNormalized, from: RouteLocationNormalized | null, router: Router) => string | false | void);
        focus?: string | false | Element | ((to: RouteLocationNormalized, from: RouteLocationNormalized | null, router: Router) => string | false | Element | void);
        live?: A11yPoliteness;
        [key: string]: any;
    }

    interface RouteLocationRawObject {
        name?: string | number;
        path?: string;
        params?: Record<string, any>;
        query?: Record<string, any>;
        hash?: string;
        replace?: boolean;
        force?: boolean;
        state?: any;
    }

    type RouteLocationRaw = string | RouteLocationRawObject;

    interface RouteLocationNormalized {
        name: string | null;
        path: string;
        fullPath: string;
        params: Record<string, string | string[]>;
        query: Record<string, string | string[]>;
        hash: string;
        matched: RouteRecord[];
        meta: RouteMeta;
        href: string;
        redirectedFrom: RouteLocationNormalized | null;
    }

    interface NavigationGuardContext {
        to: RouteLocationNormalized;
        from: RouteLocationNormalized | null;
        router: Router;
    }

    type NavigationGuardReturn = boolean | void | RouteLocationRaw | Promise<boolean | void | RouteLocationRaw>;
    type NavigationGuard = (
        to: RouteLocationNormalized,
        from: RouteLocationNormalized | null,
        next?: (result?: NavigationGuardReturn | Error) => void
    ) => NavigationGuardReturn;

    interface RouteRecord {
        id: number;
        order: number;
        path: string;
        fullPath: string;
        name: string | null;
        component: any;
        components: Record<string, any> | null;
        redirect: RouteLocationRaw | ((to: RouteLocationNormalized) => RouteLocationRaw | void) | undefined;
        beforeEnter: NavigationGuard[] | null;
        meta: RouteMeta;
        props: any;
        parent: RouteRecord | null;
        children: RouteRecord[];
        matched: RouteRecord[];
        depth: number;
    }

    interface RouteRecordRaw {
        path: string;
        name?: string | number;
        component?: any;
        components?: Record<string, any>;
        redirect?: RouteLocationRaw | ((to: RouteLocationNormalized) => RouteLocationRaw | void);
        beforeEnter?: NavigationGuard | NavigationGuard[];
        meta?: RouteMeta;
        props?: any;
        children?: RouteRecordRaw[];
        sensitive?: boolean;
    }

    interface RouterHistory {
        mode: 'history' | 'hash' | 'memory' | string;
        base: string;
        readonly location: string;
        readonly state: any;
        createHref(fullPath: string): string;
        push(to: string, state?: any): void;
        replace(to: string, state?: any): void;
        go(delta: number): void;
        listen(fn: (info: { location: string; state: any; action: string }) => void): () => void;
        stop(): void;
    }

    interface ScrollPosition {
        left?: number;
        top?: number;
        x?: number;
        y?: number;
        el?: string | Element;
        behavior?: ScrollBehavior;
    }

    type RouterScrollBehavior = (
        to: RouteLocationNormalized,
        from: RouteLocationNormalized | null,
        savedPosition: ScrollPosition | null
    ) => ScrollPosition | false | void | Promise<ScrollPosition | false | void>;

    interface RouterOptions {
        routes?: RouteRecordRaw[];
        history?: RouterHistory | 'history' | 'hash' | 'memory';
        mode?: 'history' | 'hash' | 'memory';
        base?: string;
        initialLocation?: string;
        notFound?: ComponentDefinition | RouteRecordRaw;
        scrollBehavior?: RouterScrollBehavior;
        focus?: RouteMeta['focus'];
        focusOnInitial?: boolean;
        announce?: false | string | ((to: RouteLocationNormalized, from: RouteLocationNormalized | null, router: Router) => string | false | void);
        announceOnInitial?: boolean;
        live?: A11yPoliteness;
        title?: boolean;
        autoStart?: boolean;
        beforeEach?: NavigationGuard | NavigationGuard[];
        beforeResolve?: NavigationGuard | NavigationGuard[];
        afterEach?: ((to: RouteLocationNormalized, from: RouteLocationNormalized | null, failure: NavigationFailure | null) => void) | Array<(to: RouteLocationNormalized, from: RouteLocationNormalized | null, failure: NavigationFailure | null) => void>;
    }

    interface NavigationFailure {
        name: 'NavigationFailure';
        message: string;
        type: 'aborted' | 'cancelled' | 'duplicated' | 'redirected' | 'error';
        code: 4 | 8 | 16 | 32 | 64;
        to: RouteLocationNormalized | null;
        from: RouteLocationNormalized | null;
        error: Error | null;
        _isNavigationFailure: true;
    }

    interface RouterState {
        route: RouteLocationNormalized | null;
        ready: boolean;
        pending: boolean;
        error: Error | null;
    }

    interface Router {
        readonly id: number;
        options: RouterOptions;
        history: RouterHistory;
        readonly state: RouterState;
        readonly currentRoute: RouteLocationNormalized | null;
        routes: RouteRecord[];
        routeMap: Map<string, RouteRecord>;
        install(app: App): Router;
        start(): Promise<RouteLocationNormalized | NavigationFailure | null>;
        stop(): Router;
        push(location: RouteLocationRaw): Promise<RouteLocationNormalized | NavigationFailure>;
        replace(location: RouteLocationRaw): Promise<RouteLocationNormalized | NavigationFailure>;
        go(delta: number): void;
        back(): void;
        forward(): void;
        resolve(location: RouteLocationRaw): RouteLocationNormalized;
        href(location: RouteLocationRaw): string;
        isReady(): Promise<RouteLocationNormalized | NavigationFailure | null>;
        isActive(location: RouteLocationRaw, exact?: boolean): boolean;
        beforeEach(fn: NavigationGuard): () => void;
        beforeResolve(fn: NavigationGuard): () => void;
        afterEach(fn: (to: RouteLocationNormalized, from: RouteLocationNormalized | null, failure: NavigationFailure | null) => void): () => void;
        onError(fn: (err: Error, to: RouteLocationNormalized, from: RouteLocationNormalized | null) => void): () => void;
        getRoutes(): RouteRecord[];
        hasRoute(name: string): boolean;
        addRoute(parentOrRoute: string | RouteRecord | RouteRecordRaw, route?: RouteRecordRaw): () => void;
        removeRoute(nameOrRecord: string | RouteRecord): boolean;
        setNotFound(config: ComponentDefinition | RouteRecordRaw): Router;
        link(location: RouteLocationRaw, options?: {
            exact?: boolean;
            activeClass?: string | false;
            exactActiveClass?: string | false;
            ariaCurrentValue?: string;
        }): { href: string; class: string; 'aria-current': string | null };
    }

    interface RouterAPI {
        createRouter(options?: RouterOptions): Router;
        createWebHistory(base?: string): RouterHistory;
        createWebHashHistory(base?: string): RouterHistory;
        createMemoryHistory(initial?: string): RouterHistory;
        useRouter(app: App, router: Router): Router;
        isNavigationFailure(failure: unknown, type?: NavigationFailure['type'] | NavigationFailure['code']): boolean;
        NavigationFailureType: {
            readonly aborted: 4;
            readonly cancelled: 8;
            readonly duplicated: 16;
            readonly redirected: 32;
            readonly error: 64;
        };
    }

    interface ComponentDefinition<P extends Record<string, any> = Record<string, any>, S extends Record<string, any> = Record<string, any>> {
        $name?: string;
        $props?: { [K in keyof P]?: PropDeclaration<P[K]> };
        $html?: string;
        $value?: any;
        $style?: StyleSource | ((this: S & ComponentInternals<P>) => StyleSource);
        $styleScoped?: StyleSource | ((this: S & ComponentInternals<P>) => StyleSource);
        $globalStyle?: StyleSource | ((this: S & ComponentInternals<P>) => StyleSource);
        $styleGlobal?: StyleSource | ((this: S & ComponentInternals<P>) => StyleSource);
        $styles?: StyleSource | {
            scoped?: StyleSource | ((this: S & ComponentInternals<P>) => StyleSource);
            global?: StyleSource | ((this: S & ComponentInternals<P>) => StyleSource);
            media?: string;
            supports?: string;
            layer?: string;
            container?: Element | DocumentFragment;
            nonce?: string;
        } | ((this: S & ComponentInternals<P>) => StyleSource);
        $styleKey?: string;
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
        views: Map<string, (node: Node, scope: Record<string, any>, bag: Array<() => void>, options: Record<string, any>) => any>;
        globals: Map<string, unknown>;
        provides: Record<string, unknown>;
        refs: Record<string, any>;
        selectSyncs: Set<AnyFunction>;
        mounts: Set<MountRecord>;
        plugins: Set<AnyFunction | { install(app: App, ...args: any[]): void }>;
        version: string;
        component(def: ComponentDefinition): ComponentDefinition;
        component(name: string, def?: ComponentDefinition): ComponentDefinition;
        view(name: string, handler: ((node: Node, scope: Record<string, any>, bag: Array<() => void>, options: Record<string, any>) => any) | null): App;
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
        createRouter(options?: RouterOptions): Router;
        createWebHistory(base?: string): RouterHistory;
        createWebHashHistory(base?: string): RouterHistory;
        createMemoryHistory(initial?: string): RouterHistory;
        useRouter(app: App, router: Router): Router;
        isNavigationFailure(failure: unknown, type?: NavigationFailure['type'] | NavigationFailure['code']): boolean;
        NavigationFailureType: RouterAPI['NavigationFailureType'];
        a11y: A11yAPI;
        styles: StylesAPI;
        readonly pulsar: PulsarAPI | null;
        router: RouterAPI;
        readonly refs: Record<string, any>;
        readonly app: App;
    }
}

declare const Pulse: Pulse.PulseAPI;
export = Pulse;
