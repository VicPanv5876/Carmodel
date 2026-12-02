import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildSportbackCar, type SportbackCarRig } from '../car/buildSportbackCar';
import { createCarMaterialLibrary, type CarMaterialLibrary } from '../car/materials';
import { createAutomotiveStudioEnvironment } from '../car/studioEnv';
import { createProceduralTextures } from '../car/textures';
import { exportCarToGlb, type GlbExportResult } from '../car/export/glbExporter';
import {
  CAMERA_PRESETS,
  PAINT_VARIANTS,
  STUDIO_LIGHTING_PRESETS,
  getVariantById,
} from '../car/variants';
import { computeAckermannSteering, evaluateTurnSignalPulse } from '../car/geometry/steeringMath';
import type {
  CameraPresetId,
  CarStats,
  PbrOverrides,
  StudioLightingId,
  TurnSignalMode,
  VariantId,
} from '../car/types';

export interface CarViewportHandle {
  exportGlb: () => Promise<GlbExportResult>;
}

interface CarViewportProps {
  variantId: VariantId;
  pbrOverrides: PbrOverrides;
  cameraPresetId: CameraPresetId;
  cameraRequestNonce: number;
  lightingId: StudioLightingId;
  spoilerDeployed: boolean;
  lightsOn: boolean;
  turnSignalMode: TurnSignalMode;
  steeringAngleDeg: number;
  wheelSpin: boolean;
  wireframe: boolean;
  explodeAmount: number;
  onStatsReady: (stats: CarStats) => void;
}

// Module-scoped scratch objects to prevent per-frame GC allocations
const _targetCamPos = new THREE.Vector3();
const _targetControlsPos = new THREE.Vector3();
const _scratchVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const CarViewport = forwardRef<CarViewportHandle, CarViewportProps>(function CarViewport(
  {
    variantId,
    pbrOverrides,
    cameraPresetId,
    cameraRequestNonce,
    lightingId,
    spoilerDeployed,
    lightsOn,
    turnSignalMode,
    steeringAngleDeg,
    wheelSpin,
    wireframe,
    explodeAmount,
    onStatsReady,
  },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest mutable state in refs so WebGL mounts exactly once
  const stateRef = useRef({
    variantId,
    pbrOverrides,
    lightingId,
    spoilerDeployed,
    lightsOn,
    turnSignalMode,
    steeringAngleDeg,
    wheelSpin,
    wireframe,
    explodeAmount,
  });
  stateRef.current = {
    variantId,
    pbrOverrides,
    lightingId,
    spoilerDeployed,
    lightsOn,
    turnSignalMode,
    steeringAngleDeg,
    wheelSpin,
    wireframe,
    explodeAmount,
  };

  const onStatsReadyRef = useRef(onStatsReady);
  onStatsReadyRef.current = onStatsReady;

  const sceneApiRef = useRef<{
    isSoftwareGl: boolean;
    carRig: SportbackCarRig;
    materials: CarMaterialLibrary;
    requestRender: () => void;
    applyVisualState: () => void;
    resetTurnSignalPhase: () => void;
    applyLighting: (id: StudioLightingId) => void;
    flyToPreset: (presetId: CameraPresetId) => void;
  } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      exportGlb: async () => {
        const api = sceneApiRef.current;
        if (!api) {
          throw new Error('3D 场景尚未初始化完成');
        }
        return exportCarToGlb(
          api.carRig,
          api.materials,
          PAINT_VARIANTS,
          stateRef.current.variantId,
          stateRef.current.pbrOverrides,
        );
      },
    }),
    [],
  );

  // Mount Three.js studio scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'car-webgl-canvas');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialLighting = STUDIO_LIGHTING_PRESETS[0];
    scene.background = new THREE.Color(initialLighting.backgroundHex);
    scene.fog = new THREE.FogExp2(initialLighting.backgroundHex, 0.036);

    // Custom procedural automotive photo-studio HDRI light-tunnel reflections (PMREM)
    const envTargets = {
      dark_showroom: createAutomotiveStudioEnvironment(renderer, 'dark'),
      twilight_contrast: createAutomotiveStudioEnvironment(renderer, 'twilight'),
      clean_cyclorama: createAutomotiveStudioEnvironment(renderer, 'bright'),
    };
    scene.environment = envTargets.dark_showroom.texture;
    scene.environmentIntensity = initialLighting.envIntensity;

    const defaultCam = CAMERA_PRESETS[0];
    const camera = new THREE.PerspectiveCamera(defaultCam.fov, width / height, 0.1, 80);
    camera.position.set(...defaultCam.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...defaultCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 2.15;
    controls.maxDistance = 11.5;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.488;
    controls.update();

    // Procedural Textures & Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const initialVariant = getVariantById(stateRef.current.variantId);
    const materials = createCarMaterialLibrary(textures, initialVariant, isSoftwareGl);
    const carRig = buildSportbackCar(materials);
    scene.add(carRig.root);
    onStatsReadyRef.current(carRig.stats);

    // Studio Cyclorama Floor (deep satin-matte obsidian to eliminate blotchy glare and spotlight the car)
    const floorMat = new THREE.MeshStandardMaterial({
      name: 'Studio_CycloramaFloor',
      color: new THREE.Color(initialLighting.floorHex),
      roughnessMap: textures.studioFloorRoughness,
      roughness: 0.88,
      metalness: 0.06,
      envMapIntensity: 0.42,
    });
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(30, 64), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Subtle metallic architectural turntable accent ring flush at Y = 0.004
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b4252'),
      metalness: 0.85,
      roughness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const turntableRing = new THREE.Mesh(new THREE.RingGeometry(3.15, 3.19, 72), ringMat);
    turntableRing.rotation.x = -Math.PI / 2;
    turntableRing.position.y = 0.004;
    scene.add(turntableRing);

    // Soft radial contact shadow plane directly beneath car footprint (prevents floating look)
    const contactShadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      alphaMap: textures.contactShadowAlpha,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 5.75), contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.009, 0.02);
    scene.add(contactShadow);

    // 3-Point Warm/Cool Studio Lighting Rig (1 shadow caster with tight frustum)
    const keyLight = new THREE.DirectionalLight(initialLighting.keyColor, initialLighting.keyIntensity);
    keyLight.position.set(...initialLighting.keyPosition);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -4.2;
    keyLight.shadow.camera.right = 4.2;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -4.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialLighting.rimColor, initialLighting.rimIntensity);
    rimLight.position.set(...initialLighting.rimPosition);
    scene.add(rimLight);

    const hemiLight = new THREE.HemisphereLight(
      initialLighting.hemiSky,
      initialLighting.hemiGround,
      initialLighting.hemiIntensity,
    );
    scene.add(hemiLight);

    // Studio overhead & side softbox RectAreaLights on GPU for crisp elongated automotive highlights
    let topSoftbox: THREE.RectAreaLight | null = null;
    let sideSoftbox: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      topSoftbox = new THREE.RectAreaLight(0xffffff, 2.2, 3.4, 6.2);
      topSoftbox.position.set(0, 4.3, 0);
      topSoftbox.lookAt(0, 0.6, 0);
      scene.add(topSoftbox);

      sideSoftbox = new THREE.RectAreaLight(0xeef5ff, 1.4, 5.2, 1.3);
      sideSoftbox.position.set(4.6, 1.7, 0.4);
      sideSoftbox.lookAt(0, 0.65, 0);
      scene.add(sideSoftbox);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation & Transition State
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    let camTransitionActive = false;
    let targetFov = defaultCam.fov;
    let currentSpoilerLift = 0;
    let currentExplode = 0;
    let currentSteerDeg = stateRef.current.steeringAngleDeg;
    let turnSignalElapsed = 0.05;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function stepAnimations(dt: number): boolean {
      let needsMoreFrames = false;

      // 1. Smooth Camera Preset Glide (cancelled immediately when user orbits)
      if (camTransitionActive) {
        const lambda = isSoftwareGl ? 14 : 6.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, lambda, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetControlsPos.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetControlsPos.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetControlsPos.z, lambda, dt);

        const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, lambda, dt);
        if (Math.abs(nextFov - camera.fov) > 0.01) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }

        const posDist = camera.position.distanceTo(_targetCamPos);
        const tgtDist = controls.target.distanceTo(_targetControlsPos);
        if (posDist < 0.008 && tgtDist < 0.008 && Math.abs(camera.fov - targetFov) < 0.05) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetControlsPos);
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
          camTransitionActive = false;
        } else {
          needsMoreFrames = true;
        }
      }

      // 2. Active Rear Spoiler Deployment
      const targetSpoiler = stateRef.current.spoilerDeployed ? 1 : 0;
      if (Math.abs(currentSpoilerLift - targetSpoiler) > 0.002) {
        currentSpoilerLift = THREE.MathUtils.damp(currentSpoilerLift, targetSpoiler, isSoftwareGl ? 14 : 7, dt);
        if (Math.abs(currentSpoilerLift - targetSpoiler) <= 0.002) {
          currentSpoilerLift = targetSpoiler;
        } else {
          needsMoreFrames = true;
        }
        carRig.spoilerBladePivot.position.y = carRig.spoilerBaseY + currentSpoilerLift * 0.075;
        carRig.spoilerBladePivot.position.z = -2.30 - currentSpoilerLift * 0.032;
        carRig.spoilerBladePivot.rotation.x = -currentSpoilerLift * 0.17;
      }

      // 3. Exploded View Smooth Part Separation
      const targetExplode = stateRef.current.explodeAmount;
      if (Math.abs(currentExplode - targetExplode) > 0.002) {
        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, isSoftwareGl ? 14 : 7, dt);
        if (Math.abs(currentExplode - targetExplode) <= 0.002) {
          currentExplode = targetExplode;
        } else {
          needsMoreFrames = true;
        }
        for (const part of carRig.explodableParts) {
          _scratchVec.copy(part.explodeOffset).multiplyScalar(currentExplode);
          part.object.position.copy(part.basePos).add(_scratchVec);
        }
        // Soften contact shadow slightly during exploded view
        contactShadowMat.opacity = THREE.MathUtils.lerp(0.68, 0.25, currentExplode);
      }

      // 4. Ackermann Front Wheel Steering & Synchronized Cabin Steering Wheel
      const targetSteerDeg = stateRef.current.steeringAngleDeg;
      if (Math.abs(currentSteerDeg - targetSteerDeg) > 0.05) {
        currentSteerDeg = THREE.MathUtils.damp(currentSteerDeg, targetSteerDeg, isSoftwareGl ? 18 : 10, dt);
        if (Math.abs(currentSteerDeg - targetSteerDeg) <= 0.05) {
          currentSteerDeg = targetSteerDeg;
        } else {
          needsMoreFrames = true;
        }
        const ack = computeAckermannSteering(currentSteerDeg);
        for (const w of carRig.wheels) {
          if (w.isFront && w.steerPivot) {
            w.steerPivot.rotation.y = w.side > 0 ? ack.frontLeftRad : ack.frontRightRad;
          }
        }
        carRig.steeringWheel.rotation.z = ack.steeringWheelRad;
      }

      // 5. Left / Right / Hazard Automotive LED Turn Signal Flasher
      const signalMode = stateRef.current.turnSignalMode;
      if (signalMode !== 'off') {
        const pulse = evaluateTurnSignalPulse(turnSignalElapsed);
        turnSignalElapsed += dt;
        const leftLvl = signalMode === 'left' || signalMode === 'hazard' ? pulse : 0;
        const rightLvl = signalMode === 'right' || signalMode === 'hazard' ? pulse : 0;
        materials.setTurnSignalLevels(leftLvl, rightLvl, stateRef.current.pbrOverrides.emissiveStrength);
        needsMoreFrames = true;
      } else {
        materials.setTurnSignalLevels(0, 0, stateRef.current.pbrOverrides.emissiveStrength);
      }

      // 6. Optional Continuous Wheel & Ceramic Rotor Spin
      if (stateRef.current.wheelSpin) {
        const angularDelta = dt * 2.8;
        for (const w of carRig.wheels) {
          w.spinGroup.rotation.x += angularDelta;
        }
        needsMoreFrames = true;
      }

      return needsMoreFrames;
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const keepAnimating = stepAnimations(dt);
        const dampingMoving = controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || keepAnimating || (!isSoftwareGl && dampingMoving))) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const applyVisualState = () => {
      const s = stateRef.current;
      const variant = getVariantById(s.variantId);
      materials.applyVariant(variant, s.pbrOverrides, s.lightsOn, isSoftwareGl);
      materials.setWireframe(s.wireframe);
      requestRender();
    };

    const resetTurnSignalPhase = () => {
      turnSignalElapsed = 0.05;
      lastTime = performance.now();
      requestRender();
    };

    const applyLighting = (id: StudioLightingId) => {
      const preset = STUDIO_LIGHTING_PRESETS.find((p) => p.id === id) ?? STUDIO_LIGHTING_PRESETS[0];
      scene.background = new THREE.Color(preset.backgroundHex);
      scene.fog = new THREE.FogExp2(preset.backgroundHex, preset.isLightTheme ? 0.028 : 0.036);
      scene.environment = envTargets[preset.id].texture;
      scene.environmentIntensity = preset.envIntensity;
      renderer.toneMappingExposure = preset.exposure;

      floorMat.color.set(preset.floorHex);
      floorMat.roughness = preset.isLightTheme ? 0.86 : 0.90;
      floorMat.metalness = preset.isLightTheme ? 0.03 : 0.06;
      ringMat.color.set(preset.isLightTheme ? '#a3adb9' : '#2c3240');
      contactShadowMat.opacity = preset.isLightTheme ? 0.45 : 0.78;

      keyLight.color.set(preset.keyColor);
      keyLight.intensity = preset.keyIntensity;
      keyLight.position.set(...preset.keyPosition);

      rimLight.color.set(preset.rimColor);
      rimLight.intensity = preset.rimIntensity;
      rimLight.position.set(...preset.rimPosition);

      hemiLight.color.set(preset.hemiSky);
      hemiLight.groundColor.set(preset.hemiGround);
      hemiLight.intensity = preset.hemiIntensity;

      if (topSoftbox) topSoftbox.intensity = preset.isLightTheme ? 1.5 : 2.2;
      if (sideSoftbox) sideSoftbox.intensity = preset.isLightTheme ? 1.0 : 1.4;

      requestRender();
    };

    const flyToPreset = (presetId: CameraPresetId) => {
      const preset = CAMERA_PRESETS.find((c) => c.id === presetId) ?? CAMERA_PRESETS[0];
      _targetCamPos.set(...preset.position);
      _targetControlsPos.set(...preset.target);
      targetFov = preset.fov;
      camTransitionActive = true;
      lastTime = performance.now();
      requestRender();
    };

    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    sceneApiRef.current = {
      isSoftwareGl,
      carRig,
      materials,
      requestRender,
      applyVisualState,
      resetTurnSignalPhase,
      applyLighting,
      flyToPreset,
    };

    // Initial render
    applyVisualState();
    applyLighting(stateRef.current.lightingId);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      carRig.dispose();
      materials.dispose();
      textures.dispose();
      floorMesh.geometry.dispose();
      floorMat.dispose();
      turntableRing.geometry.dispose();
      ringMat.dispose();
      contactShadow.geometry.dispose();
      contactShadowMat.dispose();
      envTargets.dark_showroom.dispose();
      envTargets.twilight_contrast.dispose();
      envTargets.clean_cyclorama.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // React to paint/PBR/lights/wireframe/spoiler/explode/wheelSpin changes without remounting WebGL
  useEffect(() => {
    sceneApiRef.current?.applyVisualState();
  }, [variantId, pbrOverrides, lightsOn, wireframe]);

  useEffect(() => {
    sceneApiRef.current?.applyLighting(lightingId);
  }, [lightingId]);

  useEffect(() => {
    sceneApiRef.current?.requestRender();
  }, [spoilerDeployed, explodeAmount, steeringAngleDeg, wheelSpin]);

  useEffect(() => {
    sceneApiRef.current?.resetTurnSignalPhase();
  }, [turnSignalMode]);

  useEffect(() => {
    if (cameraRequestNonce === 0) return;
    sceneApiRef.current?.flyToPreset(cameraPresetId);
  }, [cameraPresetId, cameraRequestNonce]);

  return (
    <div className="relative w-full h-full">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="宽体概念轿跑 3D 交互展台，拖拽可旋转视角，滚轮可缩放"
      />
      {contextLost && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-[#0d0f14]/90 text-zinc-200 z-30"
        >
          <div className="text-center space-y-2 px-6">
            <p className="text-base font-semibold">WebGL 渲染上下文已暂停</p>
            <p className="text-sm text-zinc-400">系统正在尝试恢复 3D 渲染画布，请稍候或刷新页面。</p>
          </div>
        </div>
      )}
    </div>
  );
});
