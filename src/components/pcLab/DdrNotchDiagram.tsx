/**
 * Compact JEDEC MO-309 (DDR4) vs MO-470 (DDR5) key-notch comparison shown when a
 * learner attempts to insert DDR4 RAM into a DDR5 slot.
 */
export function DdrNotchDiagram() {
  // Real JEDEC 288-pin UDIMM (133.35 mm): DDR4 notch ~54.2% (~72.25 mm), DDR5 notch ~51.9% (~69.2 mm)
  const barX = 48;
  const barW = 196;
  const ddr4NotchX = Math.round(barX + barW * 0.542);
  const ddr5NotchX = Math.round(barX + barW * 0.519);

  return (
    <figure
      data-testid="ddr-notch-diagram"
      aria-label="DDR4 vs DDR5 mechanical key notch comparison"
      className="m-0 px-3 py-2 border border-line bg-panel text-[10.5px] text-ink"
    >
      <figcaption className="font-mono font-bold uppercase tracking-[0.04em] text-muted mb-1">
        Key notch comparison (both 288-pin, offset differently)
      </figcaption>
      <svg
        viewBox="0 0 256 64"
        width="100%"
        height="64"
        role="img"
        aria-label="Diagram comparing DDR4 notch at 54.2 percent width versus DDR5 notch at 51.9 percent width"
        className="block max-w-[280px]"
      >
        <text x={4} y={20} fill="currentColor" fontSize="10" fontWeight="700" fontFamily="var(--mono)">
          DDR4
        </text>
        <rect x={barX} y={8} width={barW} height={14} rx={2} fill="var(--pc-art-pcb)" stroke="var(--pc-art-ink)" strokeWidth={1} />
        <rect x={barX + 4} y={19} width={ddr4NotchX - barX - 6} height={3} fill="var(--pc-art-brass)" />
        <rect x={ddr4NotchX + 3} y={19} width={barX + barW - ddr4NotchX - 7} height={3} fill="var(--pc-art-brass)" />
        <rect x={ddr4NotchX - 2.5} y={17} width={5} height={6} rx={1} fill="var(--panel)" stroke="var(--pc-art-ink)" strokeWidth={0.8} />

        <text x={4} y={48} fill="currentColor" fontSize="10" fontWeight="700" fontFamily="var(--mono)">
          DDR5
        </text>
        <rect x={barX} y={36} width={barW} height={14} rx={2} fill="var(--pc-art-pcb)" stroke="var(--pc-art-ink)" strokeWidth={1} />
        <rect x={barX + 4} y={47} width={ddr5NotchX - barX - 6} height={3} fill="var(--pc-art-brass)" />
        <rect x={ddr5NotchX + 3} y={47} width={barX + barW - ddr5NotchX - 7} height={3} fill="var(--pc-art-brass)" />
        <rect x={ddr5NotchX - 2.5} y={45} width={5} height={6} rx={1} fill="var(--panel)" stroke="var(--pc-art-ink)" strokeWidth={0.8} />

        {/* Offset alignment dashed markers */}
        <line x1={ddr4NotchX} y1={5} x2={ddr4NotchX} y2={60} stroke="var(--pc-state-warn)" strokeWidth={1} strokeDasharray="2 2" />
        <line x1={ddr5NotchX} y1={5} x2={ddr5NotchX} y2={60} stroke="var(--pc-state-active)" strokeWidth={1} strokeDasharray="2 2" />
      </svg>
    </figure>
  );
}
