import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useState } from 'react';
import { CornerBrackets } from '../../components/ByteMascotSvg';
import { Icon } from '../../components/Icon';
import { BoardView } from '../../components/pcLab/BoardView';
import {
  BOARD_REGIONS,
  getRegionForPart,
  MOBILE_ZOOM_MEDIA_QUERY,
  TABLET_MAX_ZOOM,
  TABLET_ZOOM_MEDIA_QUERY,
  type BoardRegionId,
} from '../../components/pcLab/boardRegions';
import { BootOverlay } from '../../components/pcLab/BootOverlay';
import { BuildChecklist, type ChecklistStepItem } from '../../components/pcLab/BuildChecklist';
import { CaseView } from '../../components/pcLab/CaseView';
import { DdrNotchDiagram } from '../../components/pcLab/DdrNotchDiagram';
import { resolveTrayIconHref } from '../../components/pcLab/DraggablePartButton';
import { LooseScrewsTray, type LooseScrewEntry } from '../../components/pcLab/LooseScrewsTray';
import { PartTray, type RenderedTrayItem } from '../../components/pcLab/PartTray';
import { PlugCompareCard } from '../../components/pcLab/PlugCompareCard';
import { CpuChipSvg } from '../../components/pcLab/svg/CpuChipSvg';
import { getGpuTrayArtMeta } from '../../components/pcLab/svg/GpuCardSvg';
import { LESSON_XP_BY_KEY } from '../../data/curriculum';
import {
  DEFAULT_MOTHERBOARD,
  getCableById,
  getCaseById,
  getComponentById,
  PC_CABLES,
  PC_CASES,
  PC_COMPONENTS,
} from '../../data/pcLabData';
import {
  areRequiredCablesConnected,
  getCableSubSteps,
} from '../../domain/rules/cableConnections';
import {
  countScrewsByStatus,
  getCaseSubSteps,
} from '../../domain/rules/caseStage';
import { getCoolerSubSteps } from '../../domain/rules/coolerMount';
import { getCpuSubSteps, isCpuAligned } from '../../domain/rules/cpuSocket';
import { getGpuSubSteps } from '../../domain/rules/gpuSlot';
import { getM2SubSteps } from '../../domain/rules/m2Slot';
import {
  hasNextPcHint,
  installedPcPartsCount,
  isBoardStageComplete,
  isPcBuildComplete,
  isPcHintUsedForCurrentStep,
  isPcStepHintUnlocked,
  TOTAL_PC_STEPS,
} from '../../domain/rules/pcBuild';
import { committedRamCount, getRamSubSteps } from '../../domain/rules/ramSlot';
import { calculateTotalXp, LAB_HINT_COST_XP } from '../../domain/rules/xp';
import { useStreakByteStore } from '../../store/useStreakByteStore';
import type {
  CableHeaderId,
  CableId,
  CaseSlotId,
  PcComponentId,
  PcSlotId,
  PsuPortId,
  RamSlotId,
} from '../../types/streakbyte';

const pointerFirstCollision: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  return pointerHits.length > 0 ? pointerHits : rectIntersection(args);
};

export function PcBuildLab() {
  const pc = useStreakByteStore((s) => s.pc);
  const labSessionMode = useStreakByteStore((s) => s.labSessionMode);
  const labTimedOut = useStreakByteStore((s) => s.labTimedOut);
  const completions = useStreakByteStore((s) => s.completions);
  const labBonusXp = useStreakByteStore((s) => s.labBonusXp);
  const xpSpent = useStreakByteStore((s) => s.xpSpent);
  const selectPcPart = useStreakByteStore((s) => s.selectPcPart);
  const placePcPart = useStreakByteStore((s) => s.placePcPart);
  const toggleCpuLever = useStreakByteStore((s) => s.toggleCpuLever);
  const rotateCpu = useStreakByteStore((s) => s.rotateCpu);
  const applyThermalPaste = useStreakByteStore((s) => s.applyThermalPaste);
  const wipeThermalPaste = useStreakByteStore((s) => s.wipeThermalPaste);
  const toggleRamClips = useStreakByteStore((s) => s.toggleRamClips);
  const seatRamStick = useStreakByteStore((s) => s.seatRamStick);
  const removeRamStick = useStreakByteStore((s) => s.removeRamStick);
  const removeM2Screw = useStreakByteStore((s) => s.removeM2Screw);
  const pressM2Flat = useStreakByteStore((s) => s.pressM2Flat);
  const fastenM2Screw = useStreakByteStore((s) => s.fastenM2Screw);
  const toggleGpuLatch = useStreakByteStore((s) => s.toggleGpuLatch);
  const seatGpuCard = useStreakByteStore((s) => s.seatGpuCard);
  const setPcBuildMode = useStreakByteStore((s) => s.setPcBuildMode);
  const enterPcCaseStage = useStreakByteStore((s) => s.enterPcCaseStage);
  const returnToPcBoardStage = useStreakByteStore((s) => s.returnToPcBoardStage);
  const swapPcCooler = useStreakByteStore((s) => s.swapPcCooler);
  const swapPcGpu = useStreakByteStore((s) => s.swapPcGpu);
  const placePcCasePart = useStreakByteStore((s) => s.placePcCasePart);
  const placeBoardScrew = useStreakByteStore((s) => s.placeBoardScrew);
  const fastenBoardScrew = useStreakByteStore((s) => s.fastenBoardScrew);
  const placePsuScrew = useStreakByteStore((s) => s.placePsuScrew);
  const fastenPsuScrew = useStreakByteStore((s) => s.fastenPsuScrew);
  const placeGpuBracketScrew = useStreakByteStore((s) => s.placeGpuBracketScrew);
  const fastenGpuBracketScrew = useStreakByteStore((s) => s.fastenGpuBracketScrew);
  const connectCablePsu = useStreakByteStore((s) => s.connectCablePsu);
  const connectCableHeader = useStreakByteStore((s) => s.connectCableHeader);
  const unplugCable = useStreakByteStore((s) => s.unplugCable);
  const swapCasePsu = useStreakByteStore((s) => s.swapCasePsu);
  const powerOnPc = useStreakByteStore((s) => s.powerOnPc);
  const applyBootFix = useStreakByteStore((s) => s.applyBootFix);
  const triggerPcHint = useStreakByteStore((s) => s.triggerPcHint);
  const completePcBuild = useStreakByteStore((s) => s.completePcBuild);

  const [draggingPart, setDraggingPart] = useState<PcComponentId | null>(null);
  const [showDebug, setShowDebug] = useState(false);
  const [showRefArt, setShowRefArt] = useState(false);
  const [bootTick, setBootTick] = useState(0);
  const [isPhoneViewport, setIsPhoneViewport] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_ZOOM_MEDIA_QUERY).matches
      : false,
  );
  const [isTabletViewport, setIsTabletViewport] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(TABLET_ZOOM_MEDIA_QUERY).matches
      : false,
  );
  const [zoomEnabled, setZoomEnabled] = useState(false);
  const [activeRegion, setActiveRegion] = useState<BoardRegionId>('overview');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const phoneMq = window.matchMedia(MOBILE_ZOOM_MEDIA_QUERY);
    const tabletMq = window.matchMedia(TABLET_ZOOM_MEDIA_QUERY);
    setIsPhoneViewport(phoneMq.matches);
    setIsTabletViewport(tabletMq.matches);
    const onPhoneChange = (ev: MediaQueryListEvent) => setIsPhoneViewport(ev.matches);
    const onTabletChange = (ev: MediaQueryListEvent) => setIsTabletViewport(ev.matches);
    phoneMq.addEventListener('change', onPhoneChange);
    tabletMq.addEventListener('change', onTabletChange);
    return () => {
      phoneMq.removeEventListener('change', onPhoneChange);
      tabletMq.removeEventListener('change', onTabletChange);
    };
  }, []);

  const zoomActive = pc.stage === 'board' && (isPhoneViewport || zoomEnabled);

  useEffect(() => {
    if (!zoomActive) {
      setActiveRegion('overview');
    }
  }, [zoomActive]);

  const maybeAutoZoom = (partId: PcComponentId) => {
    if (!isPhoneViewport || labSessionMode === 'timed') return;
    const part = getComponentById(partId);
    const nextRegion = getRegionForPart(part?.type, activeRegion);
    if (nextRegion) {
      setActiveRegion(nextRegion);
    }
  };

  const isDev = import.meta.env.DEV;
  const cpuSeatedOrLocked =
    pc.cpuSocketState === 'cpu_placed' || pc.cpuSocketState === 'locked';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'r' && e.key !== 'R') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (labTimedOut || pc.stage !== 'board' || cpuSeatedOrLocked) return;
      e.preventDefault();
      rotateCpu();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cpuSeatedOrLocked, labTimedOut, pc.stage, rotateCpu]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
  );

  const ramSeatedCount = Object.keys(pc.ram).length;
  const ramCommitted = committedRamCount(pc.ramSlots);
  const ramLeft = 2 - ramCommitted;
  const occupiedRamSlots = (['A1', 'A2', 'B1', 'B2'] as RamSlotId[]).filter(
    (id) => pc.ramSlots[id] === 'placed_unseated' || pc.ramSlots[id] === 'seated',
  );
  const installedCount = installedPcPartsCount(pc);
  const boardComplete = isBoardStageComplete(pc);
  const allInstalled = isPcBuildComplete(pc);
  const canReturnOrSwap = pc.caseState.boardStatus === 'not_placed';

  const cpuSubSteps = getCpuSubSteps(pc.cpuSocketState);
  const coolerSubSteps = getCoolerSubSteps(pc.thermalPaste, pc.cooler);
  const ramSubSteps = getRamSubSteps(pc.ramSlots);
  const m2SubSteps = getM2SubSteps(pc.m2State);
  const gpuSubSteps = getGpuSubSteps(pc.gpuState);
  const caseSubSteps = getCaseSubSteps(pc.caseState, pc.gpuState);
  const cableSubSteps = getCableSubSteps(pc);
  const cablesReady = pc.cablesStepCompleted || areRequiredCablesConnected(pc);
  const canPowerOn =
    !labTimedOut &&
    pc.stage === 'case' &&
    (pc.buildMode === 'sandbox' ? pc.caseState.boardStatus !== 'not_placed' : cablesReady);

  const m2Inserted =
    pc.m2State.status === 'ssd_angled' ||
    pc.m2State.status === 'ssd_flat' ||
    pc.m2State.status === 'secured';
  const gpuInserted =
    pc.gpuState.status === 'placed_unseated' ||
    pc.gpuState.status === 'seated' ||
    pc.gpuState.status === 'bracket_secured';

  const boardTrayComponents = PC_COMPONENTS.filter(
    (p) => p.stage !== 'case' && p.type !== 'screw',
  );
  const caseTrayComponents = PC_COMPONENTS.filter(
    (p) => p.stage === 'case' && p.type !== 'case_screw',
  );
  const m2ScrewComponent = PC_COMPONENTS.find((p) => p.id === 'm2_screw');
  const boardScrewComponent = PC_COMPONENTS.find((p) => p.id === 'board_screw');
  const psuScrewComponent = PC_COMPONENTS.find((p) => p.id === 'psu_screw');
  const gpuScrewComponent = PC_COMPONENTS.find((p) => p.id === 'gpu_bracket_screw');

  const steps: ChecklistStepItem[] = [
    {
      id: 'cpu',
      label: 'Install CPU',
      done: pc.cpu,
      subSteps: cpuSubSteps,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'cpu'),
    },
    {
      id: 'cooler',
      label: 'Mount cooler',
      done: pc.cooler,
      subSteps: coolerSubSteps,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'cooler'),
    },
    {
      id: 'ram',
      label: 'Insert RAM',
      done: ramSeatedCount >= 2,
      subSteps: ramSubSteps,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'ram'),
    },
    {
      id: 'm2',
      label: 'Install M.2 SSD',
      done: pc.m2,
      subSteps: m2SubSteps,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'm2'),
    },
    {
      id: 'gpu',
      label: 'Install GPU',
      done: pc.gpu,
      subSteps: gpuSubSteps,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'gpu'),
      note: pc.gpu && !pc.gpuState.bracketSecured ? 'Bracket secures in Case stage' : null,
    },
    {
      id: 'case',
      label: 'Choose case',
      done: pc.caseState.selectedCaseId !== null,
      note: pc.caseState.selectedCaseId
        ? getCaseById(pc.caseState.selectedCaseId)?.name ?? null
        : null,
    },
    {
      id: 'io_shield',
      label: 'Fit I/O shield',
      done: pc.caseState.ioShieldInstalled || pc.caseState.ioShieldSkippedInSandbox,
      warning: pc.caseState.ioShieldSkippedInSandbox && !pc.caseState.ioShieldInstalled,
    },
    {
      id: 'board_mount',
      label: 'Install board',
      done: pc.caseState.boardStatus === 'board_secured',
      subSteps: caseSubSteps.boardMount,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'board_mount'),
    },
    {
      id: 'psu',
      label: 'Install PSU',
      done: pc.caseState.psuStatus === 'psu_secured',
      subSteps: caseSubSteps.psu,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'psu'),
    },
    {
      id: 'gpu_bracket',
      label: 'Secure GPU bracket',
      done: pc.gpuState.bracketSecured,
      subSteps: caseSubSteps.gpuBracket,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'gpu_bracket'),
    },
    {
      id: 'cables',
      label: 'Connect power cables',
      done: cablesReady,
      subSteps: cableSubSteps,
      subStepsUnlocked: isPcStepHintUnlocked(pc, 'cables'),
    },
    {
      id: 'power_on',
      label: 'Power on',
      done: pc.bootPassed,
    },
  ];

  const firstUndoneIdx = steps.findIndex((s) => !s.done);

  const boardTrayItems: RenderedTrayItem[] = boardTrayComponents.map((part) => {
    let label = part.name;
    let partDisabled = labTimedOut;

    if (part.type === 'cpu') {
      const isInstalledCpu = cpuSeatedOrLocked && pc.installedCpuId === part.id;
      label = isInstalledCpu ? part.installedLabel : part.name;
      partDisabled = labTimedOut || cpuSeatedOrLocked;
    } else if (part.type === 'paste') {
      label = pc.thermalPaste !== 'none' ? part.installedLabel : part.name;
      partDisabled = labTimedOut || pc.cooler;
    } else if (part.type === 'cooler') {
      const isInstalled = pc.cooler && pc.installedCoolerId === part.id;
      label = isInstalled ? part.installedLabel : part.name;
      partDisabled = labTimedOut || pc.cooler;
    } else if (part.type === 'ram') {
      if (part.isDecoy) {
        label = `${part.name} ${Math.max(0, ramLeft)}x`;
      } else {
        label = ramLeft > 0 ? `${part.name} ${ramLeft}x` : part.installedLabel;
      }
      partDisabled = labTimedOut || ramLeft <= 0;
    } else if (part.type === 'm2') {
      label = !part.isDecoy && pc.m2 ? part.installedLabel : part.name;
      partDisabled = labTimedOut || m2Inserted;
    } else if (part.type === 'gpu') {
      const isInstalled = gpuInserted && pc.gpuState.installedGpuId === part.id;
      label = isInstalled ? part.installedLabel : part.name;
      partDisabled = labTimedOut || gpuInserted;
    }

    return {
      item: part,
      label,
      selected: pc.selectedPart === part.id,
      disabled: partDisabled,
      cpuRotation: part.type === 'cpu' ? pc.cpuRotation : undefined,
      onSelect: () => {
        const selecting = pc.selectedPart !== part.id;
        selectPcPart(part.id);
        if (selecting) maybeAutoZoom(part.id);
      },
      onRotateCpu: part.type === 'cpu' ? rotateCpu : undefined,
    };
  });

  const caseStartedParts =
    pc.caseState.ioShieldInstalled ||
    pc.caseState.boardStatus !== 'not_placed' ||
    pc.caseState.psuStatus !== 'not_placed';

  const caseTrayItems: RenderedTrayItem[] = [
    ...PC_CASES.map((pcCase) => {
      const isChosen = pc.caseState.selectedCaseId === pcCase.id;
      return {
        item: {
          id: pcCase.id,
          name: pcCase.name,
          swatch: pcCase.swatch,
        },
        label: isChosen ? `${pcCase.name} (selected)` : pcCase.name,
        selected: pc.selectedPart === pcCase.id,
        disabled: labTimedOut || caseStartedParts || isChosen,
        onSelect: () => selectPcPart(pcCase.id),
      };
    }),
    ...caseTrayComponents.map((part) => {
      let label = part.name;
      let partDisabled = labTimedOut;

      if (part.type === 'io_shield') {
        label = pc.caseState.ioShieldInstalled ? part.installedLabel : part.name;
        partDisabled =
          labTimedOut ||
          pc.caseState.ioShieldInstalled ||
          pc.caseState.boardStatus !== 'not_placed';
      } else if (part.type === 'board_assembly') {
        label = pc.caseState.boardStatus !== 'not_placed' ? part.installedLabel : part.name;
        partDisabled = labTimedOut || pc.caseState.boardStatus !== 'not_placed';
      } else if (part.type === 'psu') {
        const isInstalled =
          pc.caseState.psuStatus !== 'not_placed' && pc.caseState.installedPsuId === part.id;
        label = isInstalled ? part.installedLabel : part.name;
        partDisabled = labTimedOut || pc.caseState.psuStatus !== 'not_placed';
      }

      return {
        item: part,
        label,
        selected: pc.selectedPart === part.id,
        disabled: partDisabled,
        onSelect: () => selectPcPart(part.id),
      };
    }),
    ...PC_CABLES.map((cable) => {
      const cableState = pc.cables[cable.id];
      const label =
        cableState?.status === 'fully_connected'
          ? `${cable.name} (connected)`
          : cableState?.status === 'psu_connected'
            ? `${cable.name} (in PSU)`
            : cable.name;
      return {
        item: {
          id: cable.id,
          name: cable.name,
          swatch: cable.swatch,
          isDecoy: cable.isDecoy,
        },
        label,
        selected: pc.selectedPart === cable.id,
        disabled:
          labTimedOut ||
          pc.caseState.psuStatus === 'not_placed' ||
          cableState?.status === 'fully_connected',
        onSelect: () => selectPcPart(cable.id),
      };
    }),
  ];

  const boardScrewLeft = countScrewsByStatus(pc.caseState.boardScrews, 'tray');
  const psuScrewLeft = countScrewsByStatus(pc.caseState.psuScrews, 'tray');
  const gpuScrewLeft = countScrewsByStatus(pc.caseState.gpuBracketScrew, 'tray');

  const looseScrewEntries: LooseScrewEntry[] =
    pc.stage === 'board'
      ? m2ScrewComponent && pc.m2State.screwLocation === 'tray'
        ? [
          {
            part: m2ScrewComponent,
            label: m2ScrewComponent.name,
            selected: pc.selectedPart === m2ScrewComponent.id,
            disabled: labTimedOut,
            onSelect: () => {
              const selecting = pc.selectedPart !== m2ScrewComponent.id;
              selectPcPart(m2ScrewComponent.id);
              if (selecting) maybeAutoZoom(m2ScrewComponent.id);
            },
          },
        ]
        : []
      : [
        ...(boardScrewComponent && boardScrewLeft > 0
          ? [
            {
              part: boardScrewComponent,
              label: `${boardScrewComponent.name} (${boardScrewLeft}x)`,
              selected: pc.selectedPart === boardScrewComponent.id,
              disabled: labTimedOut || pc.caseState.boardStatus !== 'board_placed',
              onSelect: () => selectPcPart(boardScrewComponent.id),
            },
          ]
          : []),
        ...(psuScrewComponent && psuScrewLeft > 0
          ? [
            {
              part: psuScrewComponent,
              label: `${psuScrewComponent.name} (${psuScrewLeft}x)`,
              selected: pc.selectedPart === psuScrewComponent.id,
              disabled: labTimedOut || pc.caseState.psuStatus !== 'psu_placed',
              onSelect: () => selectPcPart(psuScrewComponent.id),
            },
          ]
          : []),
        ...(gpuScrewComponent && gpuScrewLeft > 0
          ? [
            {
              part: gpuScrewComponent,
              label: gpuScrewComponent.name,
              selected: pc.selectedPart === gpuScrewComponent.id,
              disabled: labTimedOut || pc.caseState.boardStatus !== 'board_secured',
              onSelect: () => selectPcPart(gpuScrewComponent.id),
            },
          ]
          : []),
      ];

  const handleDragStart = (event: DragStartEvent) => {
    const partId = event.active.data.current?.partId as PcComponentId | undefined;
    if (partId) {
      setDraggingPart(partId);
      if (pc.stage === 'board') {
        maybeAutoZoom(partId);
      }
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const partId = event.active.data.current?.partId as PcComponentId | undefined;
    const targetId = event.over?.data.current?.slotId as string | undefined;
    setDraggingPart(null);
    if (!partId || !targetId) return;
    if (pc.stage === 'case') {
      if (partId.startsWith('cable_')) {
        if (targetId.startsWith('PSU_') && targetId !== 'PSU_BAY') {
          connectCablePsu(partId as CableId, targetId as PsuPortId);
          return;
        }
        if (targetId === 'PSU_BAY') {
          connectCablePsu(partId as CableId);
          return;
        }
        if (targetId.startsWith('HEADER_')) {
          connectCableHeader(partId as CableId, targetId as CableHeaderId);
          return;
        }
      }
      placePcCasePart(targetId as CaseSlotId, partId);
      return;
    }
    placePcPart(targetId as PcSlotId, partId);
  };

  const handleActivatePsuPort = (portId: PsuPortId) => {
    if (pc.selectedPart?.startsWith('cable_')) {
      connectCablePsu(pc.selectedPart as CableId, portId);
      return;
    }
    const occupant = PC_CABLES.find((c) => pc.cables[c.id]?.psuPortId === portId);
    if (occupant) {
      unplugCable(occupant.id);
      return;
    }
    selectPcPart(null);
  };

  const handleActivateHeader = (headerId: CableHeaderId) => {
    if (pc.selectedPart?.startsWith('cable_')) {
      connectCableHeader(pc.selectedPart as CableId, headerId);
      return;
    }
    const psuConnected = PC_CABLES.filter((c) => pc.cables[c.id]?.status === 'psu_connected');
    const chosen =
      psuConnected.length === 1
        ? psuConnected[0]
        : psuConnected.find((c) => c.targetHeader === headerId) ?? psuConnected[0];
    if (chosen) {
      connectCableHeader(chosen.id, headerId);
    }
  };

  const draggingComponent = draggingPart ? getComponentById(draggingPart) ?? null : null;
  const draggingCase = draggingPart ? getCaseById(draggingPart as never) ?? null : null;
  const draggingCable = draggingPart?.startsWith('cable_')
    ? getCableById(draggingPart as CableId) ?? null
    : null;
  const draggingMeta = draggingComponent ?? draggingCase ?? draggingCable;

  const availableXp = calculateTotalXp(completions, LESSON_XP_BY_KEY, labBonusXp, xpSpent);
  const isTimedMode = labSessionMode === 'timed';
  const hintUsedForStep = isPcHintUsedForCurrentStep(pc);
  const hasHint = hasNextPcHint(pc);
  const notEnoughXp = availableXp < LAB_HINT_COST_XP;
  const hintDisabled =
    labTimedOut || allInstalled || hintUsedForStep || notEnoughXp;
  const hintTitle = labTimedOut
    ? 'Time is up'
    : allInstalled
      ? 'All steps are complete'
      : hintUsedForStep
        ? 'Hint already unlocked for this step — complete this step to unlock the next hint'
        : !hasHint || notEnoughXp
          ? `Need ${LAB_HINT_COST_XP} XP to buy a hint (you have ${availableXp} XP)`
          : `Buy next-step hint for ${LAB_HINT_COST_XP} XP`;

  const cpuAligned = isCpuAligned(pc.cpuRotation, 0);
  const hasCoolerClearanceErr = pc.buildErrors.some((e) => e.includes('cooler height limit'));
  const hasGpuClearanceErr = pc.buildErrors.some((e) => e.includes('GPU clearance'));
  const hasPsuWattageErr = pc.buildErrors.some((e) => e.includes('power draw'));
  const activeCables = PC_CABLES.filter(
    (c) => pc.cables[c.id]?.status !== 'in_tray',
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerFirstCollision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggingPart(null)}
    >
      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(380px,1fr)] max-[1100px]:grid-cols-1 gap-3.5 items-start">
        <section
          aria-label="Build a PC"
          className="relative sb-blueprint-dots border border-line p-3.5 max-[420px]:p-2.5"
        >
          <CornerBrackets />
          <div className="flex justify-between items-center gap-2 flex-wrap mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="m-0 font-head text-[16px] font-bold">
                {pc.stage === 'board' ? 'Build a PC' : 'Build a PC · Case stage'}
              </h2>
              <div
                role="group"
                aria-label="Build mode"
                className="inline-flex border border-line bg-panel"
              >
                {(['guided', 'sandbox'] as const).map((mode) => {
                  const active = pc.buildMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      disabled={labTimedOut || pc.modeLocked}
                      title={
                        pc.modeLocked
                          ? 'Mode locks once installation starts'
                          : `Switch to ${mode} mode`
                      }
                      onClick={() => setPcBuildMode(mode)}
                      className={`min-h-7 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${active
                        ? 'bg-cyan text-cyan-ink'
                        : 'bg-transparent text-muted hover:text-ink'
                        }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {pc.stage === 'case' && (
                <button
                  type="button"
                  disabled={labTimedOut || !canReturnOrSwap}
                  title={
                    canReturnOrSwap
                      ? 'Return to motherboard bench'
                      : 'Board is already installed inside the case'
                  }
                  onClick={() => returnToPcBoardStage()}
                  className="min-h-7 px-2.5 border border-line bg-panel text-ink font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Back to board
                </button>
              )}
              <span className="text-muted text-[11px]">
                Drag a part onto the bench, or select it in the tray and tap a target.
              </span>
              {pc.stage === 'board' && !isPhoneViewport && (
                <button
                  type="button"
                  aria-pressed={zoomEnabled}
                  onClick={() => setZoomEnabled((v) => !v)}
                  className={`min-h-7 px-2 border font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer transition-colors ${zoomEnabled
                    ? 'border-cyan bg-you text-ink'
                    : 'border-line bg-panel text-muted hover:text-ink hover:border-ink'
                    }`}
                >
                  Zoom {zoomEnabled ? 'ON' : 'OFF'}
                </button>
              )}
              {isDev && (
                <>
                  <button
                    type="button"
                    aria-pressed={showDebug}
                    onClick={() => setShowDebug((v) => !v)}
                    className={`min-h-7 px-2 border font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer transition-colors ${showDebug
                      ? 'border-cyan bg-you text-ink'
                      : 'border-line bg-panel text-muted hover:text-ink hover:border-ink'
                      }`}
                  >
                    Debug {showDebug ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={showRefArt}
                    onClick={() => setShowRefArt((v) => !v)}
                    className={`min-h-7 px-2 border font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer transition-colors ${showRefArt
                      ? 'border-cyan bg-you text-ink'
                      : 'border-line bg-panel text-muted hover:text-ink hover:border-ink'
                      }`}
                  >
                    Ref Art {showRefArt ? 'ON' : 'OFF'}
                  </button>
                </>
              )}
            </div>
          </div>

          {zoomActive && (
            <div className="mb-2 flex items-center justify-between gap-1.5 flex-wrap">
              <div
                role="group"
                aria-label="Board zoom regions"
                className="flex items-center gap-1 flex-wrap"
              >
                {BOARD_REGIONS.map((region) => {
                  const isActive = activeRegion === region.id;
                  return (
                    <button
                      key={region.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveRegion(region.id)}
                      className={`min-h-8 px-2.5 border font-mono text-[11px] font-bold uppercase tracking-[0.04em] cursor-pointer transition-colors ${isActive
                        ? 'border-cyan bg-cyan text-cyan-ink'
                        : 'border-line bg-panel text-ink hover:border-cyan'
                        }`}
                    >
                      {region.label}
                    </button>
                  );
                })}
              </div>

              {(activeRegion === 'ram_top' || activeRegion === 'ram_bottom') && (() => {
                const emptySlots = (['A1', 'A2', 'B1', 'B2'] as RamSlotId[]).filter(
                  (id) =>
                    pc.ramSlots[id] === 'clips_closed' || pc.ramSlots[id] === 'clips_open',
                );
                const closedEmpty = emptySlots.filter((id) => pc.ramSlots[id] === 'clips_closed');
                const allOpen = emptySlots.length > 0 && closedEmpty.length === 0;
                return (
                  <button
                    type="button"
                    disabled={labTimedOut || emptySlots.length === 0}
                    onClick={() => {
                      const targets = closedEmpty.length > 0 ? closedEmpty : emptySlots;
                      for (const slotId of targets) {
                        toggleRamClips(slotId);
                      }
                    }}
                    className="min-h-8 px-2.5 border border-cyan bg-you text-ink font-mono text-[11px] font-bold uppercase tracking-[0.04em] cursor-pointer hover:bg-cyan hover:text-cyan-ink disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  >
                    {allOpen ? 'Close all RAM clips' : 'Open all RAM clips'}
                  </button>
                );
              })()}
            </div>
          )}

          {pc.stage === 'board' ? (
            <BoardView
              board={DEFAULT_MOTHERBOARD}
              pc={pc}
              draggingPartId={draggingPart}
              showDebug={isDev && showDebug}
              showRefArt={isDev && showRefArt}
              activeRegion={zoomActive ? activeRegion : 'overview'}
              maxZoom={isTabletViewport ? TABLET_MAX_ZOOM : undefined}
              hideOverviewLabels={isPhoneViewport}
              hideHints={isTimedMode}
              disabled={labTimedOut}
              onActivateSlot={(slotId) => placePcPart(slotId)}
              onToggleLever={() => toggleCpuLever()}
              onApplyPaste={(durationMs) => applyThermalPaste(durationMs)}
              onToggleRamClips={(slotId) => toggleRamClips(slotId)}
              onSeatRamStick={(slotId) => seatRamStick(slotId)}
              onRemoveRamStick={(slotId) => removeRamStick(slotId)}
              onRemoveM2Screw={() => removeM2Screw()}
              onPressM2Flat={() => pressM2Flat()}
              onFastenM2Screw={() => fastenM2Screw()}
              onToggleGpuLatch={() => toggleGpuLatch()}
              onSeatGpuCard={() => seatGpuCard()}
            />
          ) : (
            <CaseView
              pc={pc}
              draggingPartId={draggingPart}
              showDebug={isDev && showDebug}
              showRefArt={isDev && showRefArt}
              disabled={labTimedOut}
              onActivateCaseSlot={(slotId) => placePcCasePart(slotId)}
              onPlaceBoardScrew={(id) => placeBoardScrew(id)}
              onFastenBoardScrew={(id) => fastenBoardScrew(id)}
              onPlacePsuScrew={(id) => placePsuScrew(id)}
              onFastenPsuScrew={(id) => fastenPsuScrew(id)}
              onPlaceGpuBracketScrew={(id) => placeGpuBracketScrew(id)}
              onFastenGpuBracketScrew={(id) => fastenGpuBracketScrew(id)}
              onActivatePsuPort={handleActivatePsuPort}
              onActivateHeader={handleActivateHeader}
            />
          )}

          {pc.stage === 'case' && (
            <BootOverlay
              bootResult={pc.bootResult}
              bootTick={bootTick}
              disabled={labTimedOut}
              onFix={() => applyBootFix()}
              onRetry={() => {
                setBootTick((t) => t + 1);
                powerOnPc();
              }}
              onContinue={completePcBuild}
            />
          )}

          {allInstalled && (
            <div
              role="status"
              className="sb-pop mt-3 px-3.5 py-2 border border-green bg-panel text-green font-mono text-xs font-bold flex items-center justify-between gap-2 flex-wrap"
            >
              <span>
                SYSTEM POSTED · Boot complete ({installedCount}/{TOTAL_PC_STEPS}) · Dual-channel{' '}
                {pc.ram.A2 && pc.ram.B2 ? 'OK (A2/B2)' : 'SINGLE'}
              </span>
              <span>Press Check build or Continue to summary to finish</span>
            </div>
          )}
        </section>

        <div className="grid gap-2.5 min-w-0">
          <BuildChecklist
            steps={steps}
            firstUndoneIdx={firstUndoneIdx}
            availableXp={availableXp}
            hintCostXp={LAB_HINT_COST_XP}
            canUnlockSubSteps={!hintDisabled}
            hintsDisabledByMode={labSessionMode === 'timed'}
            unlockHintTitle={hintTitle}
            onUnlockSubSteps={triggerPcHint}
          />

          <p
            role="status"
            className="min-h-9 flex items-center m-0 px-3 py-2 bg-panel2 border border-line text-[11.5px] text-ink"
          >
            {pc.message}
          </p>

          {pc.message.includes('DDR4 RAM does not fit a DDR5 slot') && <DdrNotchDiagram />}
          {(pc.message.includes('different +12V and ground pin wiring') ||
            pc.message.includes('use different pin wiring')) && <PlugCompareCard />}

          {pc.buildErrors.length > 0 && (
            <div
              role="alert"
              aria-label="Build errors"
              className="px-3 py-2 border border-red/70 bg-red/10 text-[11px] text-ink flex flex-col gap-1.5"
            >
              {pc.buildErrors.map((err) => (
                <span key={err} className="font-semibold text-red">
                  Compatibility error: {err}
                </span>
              ))}
              {((canReturnOrSwap && (hasCoolerClearanceErr || hasGpuClearanceErr)) ||
                (hasPsuWattageErr &&
                  pc.stage === 'case' &&
                  pc.caseState.psuStatus !== 'not_placed')) && (
                  <div className="flex flex-wrap gap-1.5 mt-0.5">
                    {canReturnOrSwap && hasCoolerClearanceErr && pc.cooler && (
                      <button
                        type="button"
                        disabled={labTimedOut}
                        onClick={() => swapPcCooler()}
                        className="min-h-7 px-2 border border-red bg-panel text-ink font-mono text-[10px] font-bold uppercase cursor-pointer hover:border-ink"
                      >
                        Swap cooler
                      </button>
                    )}
                    {canReturnOrSwap && hasGpuClearanceErr && gpuInserted && (
                      <button
                        type="button"
                        disabled={labTimedOut}
                        onClick={() => swapPcGpu()}
                        className="min-h-7 px-2 border border-red bg-panel text-ink font-mono text-[10px] font-bold uppercase cursor-pointer hover:border-ink"
                      >
                        Swap GPU
                      </button>
                    )}
                    {hasPsuWattageErr && pc.stage === 'case' && pc.caseState.psuStatus !== 'not_placed' && (
                      <button
                        type="button"
                        disabled={labTimedOut}
                        onClick={() => swapCasePsu()}
                        className="min-h-7 px-2 border border-red bg-panel text-ink font-mono text-[10px] font-bold uppercase cursor-pointer hover:border-ink"
                      >
                        Swap PSU
                      </button>
                    )}
                  </div>
                )}
            </div>
          )}

          {pc.buildWarnings.length > 0 && (
            <div
              role="note"
              aria-label="Build warnings"
              className="px-3 py-2 border border-amber-400/60 bg-amber-500/10 text-[11px] text-ink flex flex-col gap-0.5"
            >
              {pc.buildWarnings.map((warning) => (
                <span key={warning} className="font-semibold">
                  Warning: {warning}
                </span>
              ))}
            </div>
          )}

          {pc.stage === 'board' && !pc.cpu ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-panel border border-line text-[11px]">
              <span className="font-mono text-muted">
                CPU angle:{' '}
                <strong className={cpuAligned ? 'text-green' : 'text-ink'}>
                  {pc.cpuRotation}° {cpuAligned ? '(aligned)' : '(rotate to 0°)'}
                </strong>
              </span>
              <button
                type="button"
                disabled={labTimedOut || cpuSeatedOrLocked}
                onClick={rotateCpu}
                className="min-h-7 px-2.5 border border-line bg-panel2 text-ink font-bold text-[10.5px] uppercase tracking-[0.05em] cursor-pointer hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Rotate CPU 90° (R)
              </button>
            </div>
          ) : pc.stage === 'board' && !pc.cooler ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-panel border border-line text-[11px]">
              <span className="font-mono text-muted">
                Thermal paste:{' '}
                <strong className={pc.thermalPaste === 'good' ? 'text-green' : 'text-ink'}>
                  {pc.thermalPaste}
                </strong>
              </span>
              {pc.thermalPaste !== 'none' && (
                <button
                  type="button"
                  disabled={labTimedOut}
                  onClick={() => wipeThermalPaste()}
                  className="min-h-7 px-2.5 border border-line bg-panel2 text-ink font-bold text-[10.5px] uppercase tracking-[0.05em] cursor-pointer hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Wipe paste
                </button>
              )}
            </div>
          ) : null}

          {pc.stage === 'board' &&
            canReturnOrSwap &&
            (occupiedRamSlots.length > 0 || pc.cooler || gpuInserted) && (
              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                {occupiedRamSlots.map((slotId) => (
                  <button
                    key={`remove-ram-${slotId}`}
                    type="button"
                    disabled={labTimedOut}
                    onClick={() => removeRamStick(slotId)}
                    className="min-h-7 px-2.5 border border-line bg-panel text-muted font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer hover:text-ink hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Remove RAM {slotId}
                  </button>
                ))}
                {pc.cooler && (
                  <button
                    type="button"
                    disabled={labTimedOut}
                    onClick={() => swapPcCooler()}
                    className="min-h-7 px-2.5 border border-line bg-panel text-muted font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer hover:text-ink hover:border-ink"
                  >
                    Swap cooler
                  </button>
                )}
                {gpuInserted && (
                  <button
                    type="button"
                    disabled={labTimedOut}
                    onClick={() => swapPcGpu()}
                    className="min-h-7 px-2.5 border border-line bg-panel text-muted font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer hover:text-ink hover:border-ink"
                  >
                    Swap GPU
                  </button>
                )}
              </div>
            )}

          <PartTray items={pc.stage === 'board' ? boardTrayItems : caseTrayItems} />
          {pc.stage === 'case' && activeCables.length > 0 && (
            <div
              role="group"
              aria-label="Connected power cables"
              className="flex flex-wrap items-center gap-1.5 px-2.5 py-2 bg-panel border border-line text-[10.5px]"
            >
              <span className="font-mono text-muted mr-1">Connected cables:</span>
              {activeCables.map((cable) => (
                <button
                  key={`unplug-${cable.id}`}
                  type="button"
                  disabled={labTimedOut}
                  onClick={() => unplugCable(cable.id)}
                  className="min-h-7 px-2 border border-line bg-panel2 text-ink font-mono text-[10px] font-bold uppercase cursor-pointer hover:border-ink disabled:opacity-45"
                >
                  Unplug {cable.name}
                </button>
              ))}
            </div>
          )}
          <LooseScrewsTray entries={looseScrewEntries} />

          {pc.stage === 'board' && boardComplete && (
            <div
              role="status"
              className="sb-pop px-3.5 py-2 border border-cyan bg-panel text-ink font-mono text-xs font-bold flex items-center justify-between gap-2 flex-wrap"
            >
              <span>Board assembly complete (5/5)</span>
              <button
                type="button"
                disabled={labTimedOut}
                onClick={() => enterPcCaseStage()}
                className="sb-cut-sm min-h-9 px-3.5 border border-cyan bg-cyan text-cyan-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Install the board in the case
              </button>
            </div>
          )}

          {pc.stage === 'board' && !boardComplete && pc.buildMode === 'sandbox' && (
            <div className="px-3.5 py-2 border border-line bg-panel text-ink font-mono text-xs flex items-center justify-between gap-2 flex-wrap">
              <span className="text-muted">Sandbox: enter the case early to test POST failures.</span>
              <button
                type="button"
                disabled={labTimedOut}
                onClick={() => enterPcCaseStage()}
                className="min-h-8 px-3 border border-line bg-panel2 text-ink font-bold text-[10.5px] uppercase tracking-[0.06em] cursor-pointer hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Enter case stage early
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {!isTimedMode && (
              <button
                type="button"
                disabled={hintDisabled}
                onClick={triggerPcHint}
                title={hintTitle}
                className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 border border-line bg-panel text-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors hover:border-ink hover:bg-panel2 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Icon name="bulb" className="w-4 h-4" />
                {hintUsedForStep ? 'Hint used' : `Hint · ${LAB_HINT_COST_XP} XP`}
              </button>
            )}
            {pc.stage === 'case' && (
              <button
                type="button"
                disabled={!canPowerOn}
                onClick={() => {
                  setBootTick((t) => t + 1);
                  powerOnPc();
                }}
                title={
                  canPowerOn
                    ? 'Power on and run POST'
                    : pc.buildMode === 'guided'
                      ? 'Connect all required power cables first'
                      : 'Lower the motherboard into the case first'
                }
                className="sb-cut-sm inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 border border-green bg-green text-green-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Power on
              </button>
            )}
            <button
              type="button"
              disabled={labTimedOut}
              onClick={completePcBuild}
              className="sb-cut flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 min-h-10 px-4 border border-cyan bg-cyan text-cyan-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {allInstalled ? 'Check build' : `Check build (${installedCount}/${TOTAL_PC_STEPS})`}
            </button>
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {draggingMeta ? (
          <div className="flex items-center gap-2.5 min-h-11 px-3.5 border-2 border-cyan bg-panel text-ink font-bold text-xs shadow-xl">
            {'type' in draggingMeta && draggingMeta.type === 'cpu' ? (
              <svg
                width="30"
                height="30"
                viewBox="0 0 32 32"
                onClick={rotateCpu}
                aria-hidden="true"
              >
                <CpuChipSvg
                  id={`overlay-chip-${draggingMeta.id}`}
                  x={1}
                  y={1}
                  size={30}
                  socket={draggingMeta.socket ?? 'AM5'}
                  rotation={pc.cpuRotation}
                  showPin1Marker
                />
              </svg>
            ) : 'type' in draggingMeta && draggingMeta.type === 'gpu' ? (
              <div className="flex items-center gap-1.5">
                <img
                  src={getGpuTrayArtMeta(draggingMeta.id).href}
                  alt=""
                  aria-hidden="true"
                  className="h-5 w-auto max-w-[74px] flex-none object-contain"
                />
                <span className="px-1 py-px border border-line bg-panel2 font-mono text-[9px] font-bold uppercase text-muted">
                  {getGpuTrayArtMeta(draggingMeta.id).tag}
                </span>
              </div>
            ) : (() => {
              const overlayHref = resolveTrayIconHref({
                id: draggingMeta.id,
                type: 'type' in draggingMeta ? draggingMeta.type : undefined,
                memoryType: 'memoryType' in draggingMeta ? draggingMeta.memoryType : undefined,
              });
              return overlayHref ? (
                <img
                  src={overlayHref}
                  alt=""
                  aria-hidden="true"
                  className="h-5 w-auto max-w-[74px] flex-none object-contain"
                />
              ) : (
                <i
                  className="w-[18px] h-3 flex-none border border-ink/50"
                  style={{ background: draggingMeta.swatch }}
                />
              );
            })()}
            <span>
              {'type' in draggingMeta && draggingMeta.type === 'cpu'
                ? `${draggingMeta.name} · ${pc.cpuRotation}°`
                : draggingMeta.name}
            </span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
