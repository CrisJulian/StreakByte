import { getCpuChipBox, type CaseSpec, type MotherboardData } from '../../data/pcLabData';

function FrameSpec({
  id,
  x,
  y,
  w,
  h,
  label,
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}) {
  const pillW = Math.max(76, label.length * 5.6 + 10);
  return (
    <g data-ref-frame={id}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="none"
        stroke="#38bdf8"
        strokeWidth="1.2"
        strokeDasharray="3 2"
      />
      <rect
        x={x}
        y={Math.max(2, y - 12)}
        width={pillW}
        height={11}
        rx={2}
        fill="rgba(7, 11, 23, 0.9)"
        stroke="#38bdf8"
        strokeWidth="0.8"
      />
      <text
        x={x + 4}
        y={Math.max(10, y - 3.5)}
        style={{
          font: '700 7.5px var(--mono)',
          fill: '#bae6fd',
          stroke: 'none',
          textAnchor: 'start',
        }}
      >
        {label}
      </text>
    </g>
  );
}

function PivotCrosshair({ id, x, y, label }: { id: string; x: number; y: number; label: string }) {
  return (
    <g data-ref-pivot={id}>
      <path d={`M${x - 7} ${y}h14M${x} ${y - 7}v14`} stroke="#f59e0b" strokeWidth="1.3" />
      <circle cx={x} cy={y} r={3} fill="#f59e0b" stroke="#0b1020" strokeWidth="0.8" />
      <text
        x={x + 6}
        y={y - 4}
        style={{
          font: '700 7px var(--mono)',
          fill: '#fde68a',
          stroke: 'none',
          textAnchor: 'start',
        }}
      >
        {label} ({x},{y})
      </text>
    </g>
  );
}

export function BoardReferenceArtOverlay({
  board,
  visible,
}: {
  board: MotherboardData;
  visible: boolean;
}) {
  if (!visible) return null;

  const { rearIo, vrm, chipset, cmos, power24Pin } = board.decorations;

  return (
    <g id="pc-ref-art-overlay" data-testid="pc-ref-art-overlay" pointerEvents="none">
      <FrameSpec
        id="boardRect"
        x={board.boardRect.x}
        y={board.boardRect.y}
        w={board.boardRect.width}
        h={board.boardRect.height}
        label={`pcb · ${board.boardRect.width}x${board.boardRect.height}`}
      />
      <FrameSpec
        id="rearIo"
        x={rearIo.x}
        y={rearIo.y}
        w={rearIo.w}
        h={rearIo.h}
        label={`rearIo · ${rearIo.w}x${rearIo.h}`}
      />
      <FrameSpec
        id="vrm"
        x={vrm.x}
        y={vrm.y}
        w={vrm.w}
        h={vrm.h}
        label={`vrm · ${vrm.w}x${vrm.h}`}
      />
      <FrameSpec
        id="power24Pin"
        x={power24Pin.x}
        y={power24Pin.y}
        w={power24Pin.w}
        h={power24Pin.h}
        label={`power24Pin · ${power24Pin.w}x${power24Pin.h}`}
      />
      <FrameSpec
        id="chipset"
        x={chipset.x}
        y={chipset.y}
        w={chipset.w}
        h={chipset.h}
        label={`chipset · ${chipset.w}x${chipset.h}`}
      />
      <FrameSpec
        id="cmos"
        x={cmos.cx - cmos.r}
        y={cmos.cy - cmos.r}
        w={cmos.r * 2}
        h={cmos.r * 2}
        label={`cmos · ${cmos.r * 2}x${cmos.r * 2}`}
      />
      {board.slots.map((slot) => (
        <g key={`ref-slot-${slot.id}`}>
          <FrameSpec
            id={slot.id}
            x={slot.position.x}
            y={slot.position.y}
            w={slot.size.w}
            h={slot.size.h}
            label={`${slot.slotId} · ${slot.size.w}x${slot.size.h}`}
          />
          {slot.slotId === 'CPU' && (() => {
            const chipBox = getCpuChipBox(slot);
            return (
              <FrameSpec
                id="cpu-chip"
                x={chipBox.x}
                y={chipBox.y}
                w={chipBox.w}
                h={chipBox.h}
                label={`cpuChip · ${chipBox.w}x${chipBox.h}`}
              />
            );
          })()}
          {slot.hotspots.lever && (
            <PivotCrosshair
              id={`${slot.id}-lever`}
              x={slot.hotspots.lever.pivot.x}
              y={slot.hotspots.lever.pivot.y}
              label="lever"
            />
          )}
          {slot.hotspots.topClip && (
            <PivotCrosshair
              id={`${slot.id}-topClip`}
              x={slot.hotspots.topClip.pivot.x}
              y={slot.hotspots.topClip.pivot.y}
              label="top"
            />
          )}
          {slot.hotspots.bottomClip && (
            <PivotCrosshair
              id={`${slot.id}-bottomClip`}
              x={slot.hotspots.bottomClip.pivot.x}
              y={slot.hotspots.bottomClip.pivot.y}
              label="bot"
            />
          )}
          {slot.hotspots.standoff && (
            <PivotCrosshair
              id={`${slot.id}-standoff`}
              x={slot.hotspots.standoff.cx}
              y={slot.hotspots.standoff.cy}
              label="standoff"
            />
          )}
          {slot.hotspots.connector && (
            <PivotCrosshair
              id={`${slot.id}-connector`}
              x={slot.hotspots.connector.pivot.x}
              y={slot.hotspots.connector.pivot.y}
              label="m2-pivot"
            />
          )}
          {slot.hotspots.latch && (
            <PivotCrosshair
              id={`${slot.id}-latch`}
              x={slot.hotspots.latch.pivot.x}
              y={slot.hotspots.latch.pivot.y}
              label="pcie-latch"
            />
          )}
        </g>
      ))}
    </g>
  );
}

export function CaseReferenceArtOverlay({
  pcCase,
  visible,
}: {
  pcCase: CaseSpec | null;
  visible: boolean;
}) {
  if (!visible) return null;

  if (!pcCase) {
    return (
      <g id="case-ref-art-overlay" data-testid="case-ref-art-overlay" pointerEvents="none">
        <FrameSpec id="case-bench" x={40} y={40} w={560} h={340} label="caseBench · 560x340" />
      </g>
    );
  }

  return (
    <g id="case-ref-art-overlay" data-testid="case-ref-art-overlay" pointerEvents="none">
      <FrameSpec
        id="chassisRect"
        x={pcCase.chassisRect.x}
        y={pcCase.chassisRect.y}
        w={pcCase.chassisRect.w}
        h={pcCase.chassisRect.h}
        label={`${pcCase.id} · ${pcCase.chassisRect.w}x${pcCase.chassisRect.h}`}
      />
      <FrameSpec
        id="psuShroudRect"
        x={pcCase.psuShroudRect.x}
        y={pcCase.psuShroudRect.y}
        w={pcCase.psuShroudRect.w}
        h={pcCase.psuShroudRect.h}
        label={`shroud · ${pcCase.psuShroudRect.w}x${pcCase.psuShroudRect.h}`}
      />
      <FrameSpec
        id="ioCutout"
        x={pcCase.ioCutout.x}
        y={pcCase.ioCutout.y}
        w={pcCase.ioCutout.w}
        h={pcCase.ioCutout.h}
        label={`io · ${pcCase.ioCutout.w}x${pcCase.ioCutout.h}`}
      />
      <FrameSpec
        id="boardRect"
        x={pcCase.motherboardBay.boardRect.x}
        y={pcCase.motherboardBay.boardRect.y}
        w={pcCase.motherboardBay.boardRect.w}
        h={pcCase.motherboardBay.boardRect.h}
        label={`board · ${pcCase.motherboardBay.boardRect.w}x${pcCase.motherboardBay.boardRect.h}`}
      />
      <FrameSpec
        id="psuBay"
        x={pcCase.psuBay.x}
        y={pcCase.psuBay.y}
        w={pcCase.psuBay.w}
        h={pcCase.psuBay.h}
        label={`psu · ${pcCase.psuBay.w}x${pcCase.psuBay.h}`}
      />
      <FrameSpec
        id="gpuBar"
        x={pcCase.gpuBracket.gpuBar.x}
        y={pcCase.gpuBracket.gpuBar.y}
        w={pcCase.gpuBracket.gpuBar.w}
        h={pcCase.gpuBracket.gpuBar.h}
        label={`gpuBar · ${pcCase.gpuBracket.gpuBar.w}x${pcCase.gpuBracket.gpuBar.h}`}
      />
      {[
        ...pcCase.motherboardBay.standoffs,
        ...pcCase.psuBay.screws,
        ...pcCase.gpuBracket.screws,
      ].map((s) => (
        <PivotCrosshair key={`ref-screw-${s.id}`} id={s.id} x={s.cx} y={s.cy} label={s.id} />
      ))}
      {pcCase.psuPorts.map((p) => (
        <PivotCrosshair key={`ref-port-${p.id}`} id={p.id} x={p.cx} y={p.cy} label={p.id} />
      ))}
      {pcCase.boardHeaders.map((h) => (
        <PivotCrosshair key={`ref-hdr-${h.id}`} id={h.id} x={h.cx} y={h.cy} label={h.id} />
      ))}
    </g>
  );
}
