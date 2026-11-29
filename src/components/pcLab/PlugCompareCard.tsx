/**
 * Side-by-side close-up comparing CPU 8-pin EPS vs GPU 8-pin PCIe plugs when a learner
 * crosses PCIe and EPS power headers.
 */
export function PlugCompareCard() {
  return (
    <figure
      data-testid="plug-compare-card"
      aria-label="Compare the 8-pin PCIe and 8-pin EPS plugs"
      className="m-0 px-3 py-2 border border-line bg-panel text-[10.5px] text-ink"
    >
      <figcaption className="font-mono font-bold uppercase tracking-[0.04em] text-muted mb-1.5">
        Compare the plugs (different keying and +12V / ground pinout)
      </figcaption>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col items-center gap-1 p-1.5 border border-line bg-panel2 text-center">
          <img
            src="/art/pc-lab/plug-8pin-pcie.webp"
            alt="GPU 8-pin PCIe 6+2 plug"
            className="h-12 w-auto max-w-full object-contain"
          />
          <span className="font-mono font-bold text-[10px]">PCIe 8-pin (GPU)</span>
          <span className="text-[9.5px] text-muted">6+2 split · feeds GPU PCIe</span>
        </div>
        <div className="flex flex-col items-center gap-1 p-1.5 border border-line bg-panel2 text-center">
          <img
            src="/art/pc-lab/plug-8pin-eps.webp"
            alt="CPU 8-pin EPS plug"
            className="h-12 w-auto max-w-full object-contain"
          />
          <span className="font-mono font-bold text-[10px]">EPS 8-pin (CPU)</span>
          <span className="text-[9.5px] text-muted">4+4 / solid 8 · feeds CPU EPS</span>
        </div>
      </div>
    </figure>
  );
}
