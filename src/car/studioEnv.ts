import * as THREE from 'three';

/**
 * Generates a high-contrast procedural automotive photography studio HDRI environment
 * using PMREMGenerator (zero external .hdr files, works identically on GPU & software WebGL).
 * Elongated overhead & side linear LED softbox strips produce crisp, liquid-smooth
 * specular highlight ribbons across clearcoat car paint, curves, and glass.
 */
export function createAutomotiveStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  variant: 'dark' | 'twilight' | 'bright' = 'dark',
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const isBright = variant === 'bright';
  const isTwilight = variant === 'twilight';

  envScene.background = new THREE.Color(
    isBright ? '#cfd6e0' : isTwilight ? '#0a0f1c' : '#090b10',
  );

  // Dark studio enclosure box so reflections have deep rich contrast between highlight strips
  const roomGeo = new THREE.BoxGeometry(26, 12, 26);
  const roomMat = new THREE.MeshBasicMaterial({
    color: isBright ? '#dce2eb' : isTwilight ? '#0c1222' : '#0b0d13',
    side: THREE.BackSide,
  });
  const roomMesh = new THREE.Mesh(roomGeo, roomMat);
  roomMesh.position.y = 5.5;
  envScene.add(roomMesh);

  // Studio floor bounce plane
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshBasicMaterial({
      color: isBright ? '#b8c1cf' : '#12151e',
    }),
  );
  floorBounce.rotation.x = -Math.PI / 2;
  floorBounce.position.y = -0.4;
  envScene.add(floorBounce);

  const addLightStrip = (
    color: string,
    intensity: number,
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number],
  ) => {
    const c = new THREE.Color(color).multiplyScalar(intensity);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
    );
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // 1. Primary elongated overhead automotive cyclorama light strips (create sleek hood & roof ribbons)
  const mainStripColor = isTwilight ? '#ffead2' : '#ffffff';
  const mainPower = isBright ? 2.6 : 4.2;
  addLightStrip(mainStripColor, mainPower, 1.35, 13.5, [0, 7.6, 0], [Math.PI / 2, 0, 0]);
  addLightStrip('#eef4ff', mainPower * 0.72, 0.75, 12.0, [3.2, 7.2, 0], [Math.PI / 2, 0.22, 0]);
  addLightStrip('#dce9ff', mainPower * 0.65, 0.75, 12.0, [-3.2, 7.2, 0], [Math.PI / 2, -0.22, 0]);

  // 2. Sculptural side horizon ribbons (produce crisp shoulder-line flank reflections)
  const rightRibbonColor = isTwilight ? '#ffd1a3' : '#f4f7fc';
  const leftRibbonColor = isTwilight ? '#7fb4ff' : '#cfe0ff';
  addLightStrip(rightRibbonColor, isBright ? 1.8 : 2.8, 15.0, 0.85, [9.5, 2.35, 0], [0, -Math.PI / 2, 0]);
  addLightStrip(leftRibbonColor, isBright ? 1.5 : 2.3, 15.0, 0.85, [-9.5, 2.35, 0], [0, Math.PI / 2, 0]);

  // Lower subtle horizon kicker strip for door undercut reflections
  addLightStrip('#a9b8d4', isBright ? 0.9 : 1.05, 14.0, 0.35, [9.6, 0.95, 0], [0, -Math.PI / 2, 0]);
  addLightStrip('#9eb2d6', isBright ? 0.8 : 0.95, 14.0, 0.35, [-9.6, 0.95, 0], [0, Math.PI / 2, 0]);

  // 3. Front & rear studio softbox fill strips (illuminate grille bevels, headlights & tailbar)
  addLightStrip(mainStripColor, isBright ? 1.6 : 2.4, 8.5, 1.1, [0, 3.2, 10.2], [0, Math.PI, 0]);
  addLightStrip(leftRibbonColor, isBright ? 1.4 : 2.1, 8.5, 1.0, [0, 3.4, -10.2], [0, 0, 0]);

  const target = pmrem.fromScene(envScene, 0.02);

  // Clean up temporary virtual studio meshes
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();

  return target;
}
