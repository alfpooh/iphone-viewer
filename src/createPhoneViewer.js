// Reusable version of the viewer in index.html, for Storybook (and any bundler).
// index.html keeps its own inline copy so it still opens by double-click (file://).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Mount a 3D phone viewer into `container`.
 * @param {HTMLElement} container
 * @param {object} o
 * @param {string|ArrayBuffer} o.glb       model URL or .glb bytes
 * @param {string} o.screen                screenshot URL (or data URI)
 * @param {string} [o.screenMesh]          name of the screen mesh
 * @param {boolean} [o.autoRotate=true]    turntable when idle
 * @param {number} [o.idleMs=3000]         idle time before the turntable starts
 * @param {number} [o.turnSpeed=1.2]       OrbitControls autoRotateSpeed (2 ≈ 30s per turn)
 * @param {string} [o.background='#000000']
 * @param {number} [o.exposure=1]
 * @returns {{ ready: Promise<void>, dispose: () => void }}
 */
export function createPhoneViewer(container, o) {
  const opt = { screenMesh: 'Front_Screen', autoRotate: true, idleMs: 3000, turnSpeed: 1.2, background: '#000000', exposure: 1, ...o };
  let disposed = false;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opt.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opt.background);

  // Studio lighting: neutral room IBL + key / fill / rim
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envMap;
  scene.environmentIntensity = 0.9;
  const key = new THREE.DirectionalLight(0xffffff, 2.2);  key.position.set(3, 4, 5);
  const fill = new THREE.DirectionalLight(0xffffff, 0.8); fill.position.set(-4, 1, 3);
  const rim = new THREE.DirectionalLight(0xffffff, 1.6);  rim.position.set(0, 3, -5);
  scene.add(key, fill, rim, new THREE.AmbientLight(0xffffff, 0.15));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.0001, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  const resize = () => {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  let home = new THREE.Vector3(0, 0, 1);
  let lastInput = performance.now(), interacting = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0;
  controls.addEventListener('start', () => { interacting = true; });
  controls.addEventListener('end', () => { interacting = false; lastInput = performance.now(); });
  const onDbl = () => { camera.position.copy(home); controls.target.set(0, 0, 0); controls.update(); lastInput = performance.now(); };
  renderer.domElement.addEventListener('dblclick', onDbl);

  const ready = (async () => {
    const tex = await new THREE.TextureLoader().loadAsync(opt.screen);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const loader = new GLTFLoader();
    const gltf = typeof opt.glb === 'string' ? await loader.loadAsync(opt.glb) : await loader.parseAsync(opt.glb, '');
    if (disposed) return;
    const model = gltf.scene;

    let screen = null;
    model.traverse((m) => { if (!screen && m.isMesh && (m.name === opt.screenMesh || m.parent?.name === opt.screenMesh)) screen = m; });
    if (!screen) model.traverse((m) => { if (!screen && m.isMesh && /screen|display/i.test(m.name + (m.material?.name || ''))) screen = m; });
    if (!screen) throw new Error(`screen mesh "${opt.screenMesh}" not found`);

    // Planar UVs over the screen's two widest local axes so the screenshot fills it
    const g = screen.geometry;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const d = new THREE.Vector3().subVectors(max, min);
    const thin = ['x', 'y', 'z'].reduce((a, b) => (d[b] < d[a] ? b : a));
    const uA = thin === 'x' ? 'z' : 'x', vA = thin === 'y' ? 'z' : 'y';
    const pos = g.attributes.position;
    const comp = { x: 'getX', y: 'getY', z: 'getZ' };
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos[comp[uA]](i) - min[uA]) / (d[uA] || 1);
      uv[i * 2 + 1] = (pos[comp[vA]](i) - min[vA]) / (d[vA] || 1);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    screen.material = new THREE.MeshPhysicalMaterial({
      color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1,
      roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, toneMapped: false,
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    scene.add(model);

    const tall = Math.max(size.x, size.y);
    const fit = tall / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    home = new THREE.Vector3(fit * 0.35, fit * 0.1, fit * 1.35);
    camera.position.copy(home);
    controls.minDistance = tall * 0.3;
    controls.maxDistance = tall * 8;
    controls.update();
  })();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const idle = opt.autoRotate && !interacting && performance.now() - lastInput > opt.idleMs;
    const goal = idle ? opt.turnSpeed : 0;
    controls.autoRotateSpeed += (goal - controls.autoRotateSpeed) * Math.min(1, dt * (idle ? 1.2 : 8));
    controls.update(dt);
    renderer.render(scene, camera);
  });

  function dispose() {
    disposed = true;
    renderer.setAnimationLoop(null);
    ro.disconnect();
    renderer.domElement.removeEventListener('dblclick', onDbl);
    controls.dispose();
    scene.traverse((m) => {
      m.geometry?.dispose();
      [].concat(m.material || []).forEach((mat) => { mat.emissiveMap?.dispose(); mat.map?.dispose(); mat.dispose(); });
    });
    envMap.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }

  return { ready, dispose };
}
