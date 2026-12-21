/**
 * Fixed, decorative backdrop shared by every page: slow-moving colour blobs
 * over a faint grid. Purely visual (aria-hidden, no pointer events).
 */
export function AuroraBackground() {
    return (
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-100" />
            <div className="absolute -top-[30%] left-[10%] h-[70vh] w-[70vh] rounded-full bg-[hsl(262_83%_60%)] opacity-[0.18] blur-[120px] animate-aurora dark:opacity-[0.22]" />
            <div className="absolute top-[10%] -right-[15%] h-[60vh] w-[60vh] rounded-full bg-[hsl(189_94%_50%)] opacity-[0.12] blur-[130px] animate-aurora [animation-delay:-8s] dark:opacity-[0.16]" />
            <div className="absolute -bottom-[30%] left-[30%] h-[60vh] w-[60vh] rounded-full bg-[hsl(316_82%_60%)] opacity-[0.10] blur-[140px] animate-aurora [animation-delay:-14s] dark:opacity-[0.14]" />
        </div>
    );
}
