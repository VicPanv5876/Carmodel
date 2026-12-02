import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Grid3X3,
  Layers,
  Lightbulb,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Wind,
} from 'lucide-react';
import { CAMERA_PRESETS, PAINT_VARIANTS, STUDIO_LIGHTING_PRESETS } from '../car/variants';
import { MAX_STEER_DEG } from '../car/geometry/steeringMath';
import type {
  CameraPresetId,
  CarStats,
  DockTabId,
  PbrOverrides,
  StudioLightingId,
  TurnSignalMode,
  VariantId,
} from '../car/types';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeTab: DockTabId;
  onTabChange: (tab: DockTabId) => void;
  variantId: VariantId;
  onSelectVariant: (id: VariantId) => void;
  pbrOverrides: PbrOverrides;
  onChangePbr: (patch: Partial<PbrOverrides>) => void;
  onResetPbr: () => void;
  cameraPresetId: CameraPresetId;
  onSelectCamera: (id: CameraPresetId) => void;
  lightingId: StudioLightingId;
  onSelectLighting: (id: StudioLightingId) => void;
  spoilerDeployed: boolean;
  onToggleSpoiler: () => void;
  lightsOn: boolean;
  onToggleLights: () => void;
  turnSignalMode: TurnSignalMode;
  onChangeTurnSignal: (mode: TurnSignalMode) => void;
  steeringAngleDeg: number;
  onChangeSteeringAngle: (deg: number) => void;
  wheelSpin: boolean;
  onToggleWheelSpin: () => void;
  wireframe: boolean;
  onToggleWireframe: () => void;
  explodeAmount: number;
  onChangeExplode: (value: number) => void;
  stats: CarStats | null;
  isLightTheme: boolean;
}

const TABS: Array<{ id: DockTabId; label: string; icon: typeof Palette }> = [
  { id: 'variants', label: '涂装变体', icon: Palette },
  { id: 'pbr', label: 'PBR 扩展', icon: SlidersHorizontal },
  { id: 'camera', label: '视角影棚', icon: Camera },
  { id: 'mechanics', label: '操控机构', icon: Layers },
];

export function ControlDock({
  collapsed,
  onToggleCollapse,
  activeTab,
  onTabChange,
  variantId,
  onSelectVariant,
  pbrOverrides,
  onChangePbr,
  onResetPbr,
  cameraPresetId,
  onSelectCamera,
  lightingId,
  onSelectLighting,
  spoilerDeployed,
  onToggleSpoiler,
  lightsOn,
  onToggleLights,
  turnSignalMode,
  onChangeTurnSignal,
  steeringAngleDeg,
  onChangeSteeringAngle,
  wheelSpin,
  onToggleWheelSpin,
  wireframe,
  onToggleWireframe,
  explodeAmount,
  onChangeExplode,
  stats,
  isLightTheme,
}: ControlDockProps) {
  const activeVariant = PAINT_VARIANTS.find((v) => v.id === variantId) ?? PAINT_VARIANTS[0];

  // Solid/high-opacity surfaces without CSS backdrop-filter so WebGL rendering never stalls
  const surfaceClass = isLightTheme
    ? 'bg-white/95 text-slate-900 border-slate-300/90 shadow-lg shadow-slate-900/10'
    : 'bg-[#12151c]/95 text-zinc-100 border-white/10 shadow-2xl shadow-black/60';

  const mutedText = isLightTheme ? 'text-slate-500' : 'text-zinc-400';
  const dividerClass = isLightTheme ? 'border-slate-200' : 'border-white/10';
  const inactiveBtn = isLightTheme
    ? 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/8';
  const activeBtn = isLightTheme
    ? 'bg-slate-900 text-white'
    : 'bg-zinc-100 text-zinc-950';

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(920px,94vw)] pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        collapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
      }`}
    >
      {/* Top-center attached collapse/expand handle */}
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${surfaceClass}`}
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? '展开控制栏' : '收起控制栏'}</span>
          <span className={`font-mono-tabular text-[11px] ${mutedText}`}>H</span>
        </button>
      </div>

      {/* Main Unified Bottom Control Dock */}
      <section
        aria-label="概念车材质与场景控制栏"
        className={`pointer-events-auto rounded-xl border ${surfaceClass}`}
      >
        {/* Tab Bar Header */}
        <div className={`flex items-center justify-between gap-4 px-4 py-2.5 border-b ${dividerClass}`}>
          <div role="tablist" aria-label="配置类别" className="flex items-center gap-1 overflow-x-auto">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                    isSelected ? activeBtn : inactiveBtn
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className={`hidden sm:flex items-center gap-2 text-xs truncate ${mutedText}`}>
            <span className="truncate">{activeVariant.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              {stats ? `${stats.triangleCount.toLocaleString()} Tris` : 'glTF 2.0'}
            </span>
          </div>
        </div>

        {/* Active Tab Content */}
        <div className="px-4 py-3.5">
          {activeTab === 'variants' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PAINT_VARIANTS.map((variant) => {
                  const selected = variant.id === variantId;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => onSelectVariant(variant.id)}
                      aria-pressed={selected}
                      className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                        selected
                          ? isLightTheme
                            ? 'border-slate-900 bg-slate-100'
                            : 'border-white/75 bg-white/10'
                          : isLightTheme
                            ? 'border-slate-200 hover:border-slate-400 bg-white'
                            : 'border-white/10 hover:border-white/30 bg-white/[0.03]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full shrink-0 border border-white/25 relative overflow-hidden"
                        style={{
                          background:
                            variant.id === 'nebula_iridescent'
                              ? 'linear-gradient(135deg, #1d3566 0%, #3b2a7d 50%, #107685 100%)'
                              : variant.swatchHex,
                        }}
                      >
                        <span
                          className="absolute bottom-0 right-0 w-2 h-2 rounded-tl-full"
                          style={{ backgroundColor: variant.accentHex }}
                        />
                      </span>
                      <span className="text-xs font-medium truncate">{variant.name}</span>
                    </button>
                  );
                })}
              </div>
              <div className={`flex flex-wrap items-center justify-between gap-2 text-xs ${mutedText}`}>
                <span>{activeVariant.subtitle}</span>
                <span className="font-mono-tabular">KHR_materials_variants · {activeVariant.gltfName}</span>
              </div>
            </div>
          )}

          {activeTab === 'pbr' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-2.5">
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>清漆 Clearcoat</span>
                    <span className={`font-mono-tabular ${mutedText}`}>{pbrOverrides.clearcoat.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={pbrOverrides.clearcoat}
                    onChange={(e) => onChangePbr({ clearcoat: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>随角异色 Iridescence</span>
                    <span className={`font-mono-tabular ${mutedText}`}>{pbrOverrides.iridescence.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={pbrOverrides.iridescence}
                    onChange={(e) => onChangePbr({ iridescence: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>玻璃透射 Transmission</span>
                    <span className={`font-mono-tabular ${mutedText}`}>{pbrOverrides.glassTransmission.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={0.95}
                    step={0.02}
                    value={pbrOverrides.glassTransmission}
                    onChange={(e) => onChangePbr({ glassTransmission: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>金属度 Metalness</span>
                    <span className={`font-mono-tabular ${mutedText}`}>{pbrOverrides.metalness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={pbrOverrides.metalness}
                    onChange={(e) => onChangePbr({ metalness: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>粗糙度 Roughness</span>
                    <span className={`font-mono-tabular ${mutedText}`}>{pbrOverrides.roughness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.65}
                    step={0.01}
                    value={pbrOverrides.roughness}
                    onChange={(e) => onChangePbr({ roughness: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>灯组 HDR Emissive</span>
                    <span className={`font-mono-tabular ${mutedText}`}>{pbrOverrides.emissiveStrength.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={0.1}
                    value={pbrOverrides.emissiveStrength}
                    onChange={(e) => onChangePbr({ emissiveStrength: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                <span className={`font-mono-tabular truncate ${mutedText}`}>
                  KHR_materials_clearcoat · iridescence · transmission · emissive_strength
                </span>
                <button
                  type="button"
                  onClick={onResetPbr}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${inactiveBtn}`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>重置默认</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'camera' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className={`text-xs ${mutedText}`}>相机机位（数字键 1–6）</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CAMERA_PRESETS.map((preset) => {
                    const selected = preset.id === cameraPresetId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectCamera(preset.id)}
                        aria-pressed={selected}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                          selected ? activeBtn : inactiveBtn
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className={`text-xs ${mutedText}`}>影棚光照环境</div>
                <div className="flex items-center gap-1.5">
                  {STUDIO_LIGHTING_PRESETS.map((light) => {
                    const selected = light.id === lightingId;
                    return (
                      <button
                        key={light.id}
                        type="button"
                        onClick={() => onSelectLighting(light.id)}
                        aria-pressed={selected}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                          selected ? activeBtn : inactiveBtn
                        }`}
                      >
                        {light.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'mechanics' && (
            <div className="space-y-3">
              {/* Row 1: Turn Signals (Left / Right / Hazard) + Front Wheel Steering Angle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 items-center">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span>左右转向灯</span>
                    <span className={`font-mono-tabular ${mutedText}`}>Q 左 · E 右 · F 双闪</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'off', label: '关闭', icon: null },
                        { id: 'left', label: '左转', icon: ArrowLeft },
                        { id: 'right', label: '右转', icon: ArrowRight },
                        { id: 'hazard', label: '双闪', icon: AlertTriangle },
                      ] as const
                    ).map((item) => {
                      const selected = turnSignalMode === item.id;
                      const Icon = item.icon;
                      const isAmberActive = selected && item.id !== 'off';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onChangeTurnSignal(item.id)}
                          aria-pressed={selected}
                          className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${
                            isAmberActive
                              ? 'bg-amber-400 text-zinc-950 font-semibold'
                              : selected
                                ? activeBtn
                                : inactiveBtn
                          }`}
                        >
                          {Icon && <Icon className="w-3.5 h-3.5" />}
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span>前轮转向角（阿克曼几何 + 方向盘联动）</span>
                    <div className="flex items-center gap-2">
                      <span className={`font-mono-tabular ${mutedText}`}>
                        {Math.abs(steeringAngleDeg) < 0.5
                          ? '回正 0°'
                          : steeringAngleDeg < 0
                            ? `左 ${Math.abs(steeringAngleDeg)}°`
                            : `右 ${steeringAngleDeg}°`}
                      </span>
                      {Math.abs(steeringAngleDeg) >= 0.5 && (
                        <button
                          type="button"
                          onClick={() => onChangeSteeringAngle(0)}
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors ${inactiveBtn}`}
                        >
                          回正
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label="前轮转向角"
                    min={-MAX_STEER_DEG}
                    max={MAX_STEER_DEG}
                    step={1}
                    value={steeringAngleDeg}
                    onChange={(e) => onChangeSteeringAngle(Number(e.target.value))}
                    className="studio-slider w-full"
                  />
                </div>
              </div>

              {/* Row 2: Active Aero, Lighting, Wheel Spin, Wireframe & Explode Slider */}
              <div className={`pt-2.5 border-t ${dividerClass} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleSpoiler}
                    aria-pressed={spoilerDeployed}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      spoilerDeployed ? activeBtn : inactiveBtn
                    }`}
                  >
                    <Wind className="w-3.5 h-3.5" />
                    <span>{spoilerDeployed ? '尾翼已展开' : '电动尾翼'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleLights}
                    aria-pressed={lightsOn}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      lightsOn ? activeBtn : inactiveBtn
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>{lightsOn ? '主灯常亮' : '主灯关闭'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleWheelSpin}
                    aria-pressed={wheelSpin}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      wheelSpin ? activeBtn : inactiveBtn
                    }`}
                  >
                    <span>{wheelSpin ? '停止滚动' : '轮毂滚动'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleWireframe}
                    aria-pressed={wireframe}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      wireframe ? activeBtn : inactiveBtn
                    }`}
                  >
                    <Grid3X3 className="w-3.5 h-3.5" />
                    <span>{wireframe ? '关闭线框' : '拓扑线框'}</span>
                  </button>
                </div>

                <label className="flex items-center gap-2.5 min-w-[220px] sm:w-[270px]">
                  <span className="text-xs whitespace-nowrap">爆炸拆解</span>
                  <input
                    type="range"
                    aria-label="总成爆炸拆解视图"
                    min={0}
                    max={1}
                    step={0.01}
                    value={explodeAmount}
                    onChange={(e) => onChangeExplode(Number(e.target.value))}
                    className="studio-slider flex-1"
                  />
                  <span className={`font-mono-tabular text-xs w-8 text-right ${mutedText}`}>
                    {Math.round(explodeAmount * 100)}%
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
