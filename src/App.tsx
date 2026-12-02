import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download, Loader2 } from 'lucide-react';
import { CarViewport, type CarViewportHandle } from './components/CarViewport';
import { ControlDock } from './components/ControlDock';
import { CAMERA_PRESETS, STUDIO_LIGHTING_PRESETS, getVariantById } from './car/variants';
import type {
  CameraPresetId,
  CarStats,
  DockTabId,
  ExportState,
  PbrOverrides,
  StudioLightingId,
  TurnSignalMode,
  VariantId,
} from './car/types';

function defaultPbrFromVariant(id: VariantId): PbrOverrides {
  const v = getVariantById(id);
  return {
    clearcoat: v.clearcoat,
    iridescence: v.iridescence,
    metalness: v.metalness,
    roughness: v.roughness,
    glassTransmission: 0.72,
    emissiveStrength: 3.4,
  };
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export default function App() {
  const viewportRef = useRef<CarViewportHandle | null>(null);

  const [variantId, setVariantId] = useState<VariantId>('slate_grey');
  const [pbrOverrides, setPbrOverrides] = useState<PbrOverrides>(() =>
    defaultPbrFromVariant('slate_grey'),
  );
  const [cameraPresetId, setCameraPresetId] = useState<CameraPresetId>('hero_front');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [lightingId, setLightingId] = useState<StudioLightingId>('dark_showroom');

  const [spoilerDeployed, setSpoilerDeployed] = useState(false);
  const [lightsOn, setLightsOn] = useState(true);
  const [turnSignalMode, setTurnSignalMode] = useState<TurnSignalMode>('off');
  const [steeringAngleDeg, setSteeringAngleDeg] = useState(0);
  const [wheelSpin, setWheelSpin] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [explodeAmount, setExplodeAmount] = useState(0);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTabId>('variants');
  const [stats, setStats] = useState<CarStats | null>(null);
  const [exportState, setExportState] = useState<ExportState>({ status: 'idle' });

  const activeLighting =
    STUDIO_LIGHTING_PRESETS.find((p) => p.id === lightingId) ?? STUDIO_LIGHTING_PRESETS[0];
  const isLightTheme = activeLighting.isLightTheme;

  const handleSelectVariant = useCallback((id: VariantId) => {
    setVariantId(id);
    setPbrOverrides((prev) => {
      const next = defaultPbrFromVariant(id);
      return {
        ...next,
        glassTransmission: prev.glassTransmission,
        emissiveStrength: prev.emissiveStrength,
      };
    });
  }, []);

  const handleChangePbr = useCallback((patch: Partial<PbrOverrides>) => {
    setPbrOverrides((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetPbr = useCallback(() => {
    setPbrOverrides(defaultPbrFromVariant(variantId));
  }, [variantId]);

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    setCameraPresetId(id);
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleExportGlb = useCallback(async () => {
    if (!viewportRef.current || exportState.status === 'exporting') return;
    setExportState({ status: 'exporting' });
    try {
      const res = await viewportRef.current.exportGlb();
      setExportState({
        status: 'done',
        fileName: res.fileName,
        sizeBytes: res.sizeBytes,
      });
    } catch (err) {
      setExportState({
        status: 'error',
        errorMessage: err instanceof Error ? err.message : '导出失败，请重试',
      });
    }
  }, [exportState.status]);

  // Global studio keyboard shortcuts (H dock, 1-6 cameras, Space spoiler, Q/E/F turn signals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'q' || e.key === 'Q') {
        setTurnSignalMode((m) => (m === 'left' ? 'off' : 'left'));
      } else if (e.key === 'e' || e.key === 'E') {
        setTurnSignalMode((m) => (m === 'right' ? 'off' : 'right'));
      } else if (e.key === 'f' || e.key === 'F') {
        setTurnSignalMode((m) => (m === 'hazard' ? 'off' : 'hazard'));
      } else if (e.key === ' ') {
        e.preventDefault();
        setSpoilerDeployed((d) => !d);
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const preset = CAMERA_PRESETS[idx];
        if (preset) {
          setCameraPresetId(preset.id);
          setCameraRequestNonce((n) => n + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main
      className={`relative w-screen h-screen overflow-hidden ${isLightTheme ? 'studio-light' : ''}`}
      data-variant={variantId}
      data-lighting={lightingId}
      data-camera={cameraPresetId}
    >
      {/* Full-Viewport 3D Studio Canvas */}
      <CarViewport
        ref={viewportRef}
        variantId={variantId}
        pbrOverrides={pbrOverrides}
        cameraPresetId={cameraPresetId}
        cameraRequestNonce={cameraRequestNonce}
        lightingId={lightingId}
        spoilerDeployed={spoilerDeployed}
        lightsOn={lightsOn}
        turnSignalMode={turnSignalMode}
        steeringAngleDeg={steeringAngleDeg}
        wheelSpin={wheelSpin}
        wireframe={wireframe}
        explodeAmount={explodeAmount}
        onStatsReady={setStats}
      />

      {/* Minimal Top Overlay: Identity (Left) + Single Primary Export CTA (Right) */}
      <header className="fixed top-0 inset-x-0 z-20 flex items-start justify-between gap-4 px-5 py-4 sm:px-7 sm:py-5 pointer-events-none">
        <div className="pointer-events-auto">
          <h1
            className={`text-lg sm:text-xl font-semibold tracking-tight leading-tight ${
              isLightTheme ? 'text-slate-900' : 'text-zinc-100'
            }`}
          >
            宽体概念轿跑
          </h1>
          <p
            className={`mt-0.5 text-xs ${
              isLightTheme ? 'text-slate-600' : 'text-zinc-400'
            }`}
          >
            <span>glTF 2.0 标准架构</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>无标宽体轿跑</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>6 套材质变体</span>
          </p>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleExportGlb}
            disabled={exportState.status === 'exporting'}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:opacity-60 ${
              isLightTheme
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-zinc-100 text-zinc-950 hover:bg-white'
            }`}
          >
            {exportState.status === 'exporting' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : exportState.status === 'done' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>
              {exportState.status === 'exporting'
                ? '正在打包 .glb…'
                : exportState.status === 'done'
                  ? '重新导出 .glb'
                  : '导出 .glb'}
            </span>
          </button>

          {exportState.status === 'done' && exportState.sizeBytes != null && (
            <span
              role="status"
              className={`text-[11px] font-mono-tabular ${
                isLightTheme ? 'text-slate-600' : 'text-zinc-400'
              }`}
            >
              已生成 {exportState.fileName} ({formatFileSize(exportState.sizeBytes)})
            </span>
          )}
          {exportState.status === 'error' && (
            <span role="alert" className="text-[11px] text-rose-400">
              {exportState.errorMessage}
            </span>
          )}
        </div>
      </header>

      {/* Collapsible Unified Bottom Control Dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        variantId={variantId}
        onSelectVariant={handleSelectVariant}
        pbrOverrides={pbrOverrides}
        onChangePbr={handleChangePbr}
        onResetPbr={handleResetPbr}
        cameraPresetId={cameraPresetId}
        onSelectCamera={handleSelectCamera}
        lightingId={lightingId}
        onSelectLighting={setLightingId}
        spoilerDeployed={spoilerDeployed}
        onToggleSpoiler={() => setSpoilerDeployed((d) => !d)}
        lightsOn={lightsOn}
        onToggleLights={() => setLightsOn((l) => !l)}
        turnSignalMode={turnSignalMode}
        onChangeTurnSignal={setTurnSignalMode}
        steeringAngleDeg={steeringAngleDeg}
        onChangeSteeringAngle={setSteeringAngleDeg}
        wheelSpin={wheelSpin}
        onToggleWheelSpin={() => setWheelSpin((s) => !s)}
        wireframe={wireframe}
        onToggleWireframe={() => setWireframe((w) => !w)}
        explodeAmount={explodeAmount}
        onChangeExplode={setExplodeAmount}
        stats={stats}
        isLightTheme={isLightTheme}
      />
    </main>
  );
}
