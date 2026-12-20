// 嘟嘟的 3D 身體。用 Three.js 在網頁裡畫，不用外部模型檔。
// 對外：window.Robot.setState('idle'|'listen'|'think'|'call'|'alert')、setTalking(true/false)、wave()、happy()
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const COLORS = {
  shell: 0xF7F9FC, ink: 0x1D3F8A, face: 0x18264F, eye: 0xCFE8FF, cheek: 0xF2A5A0,
  idle: 0x8FA6D6, listen: 0x2F9E5B, think: 0xD49A1E, call: 0xD8392F, alert: 0xD8392F
};

function mount(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', el.getAttribute('data-label') || '嘟嘟');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 50);
  camera.position.set(0, 1.45, 7.2);
  camera.lookAt(0, 1.18, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9e1ef, 1.7));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(2.5, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbcd0ff, 0.9);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  const std = (color, rough = 0.42) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
  const glow = (color) => new THREE.MeshBasicMaterial({ color });

  const robot = new THREE.Group();
  scene.add(robot);

  // 地上的影子：放射漸層貼圖
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const g = sc.getContext('2d'), grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(29,63,138,0.28)'); grad.addColorStop(1, 'rgba(29,63,138,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  const body = new THREE.Group();
  robot.add(body);

  // 底座
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.24, 48), std(COLORS.ink, 0.55));
  base.position.y = 0.12; body.add(base);
  // 身體
  const torso = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.9, 0.85, 6, 0.32), std(COLORS.shell));
  torso.position.y = 0.69; body.add(torso);
  // 肚子上的燈：打電話時會亮
  const bellyRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.15, 40), glow(COLORS.ink));
  bellyRing.position.set(0, 0.7, 0.428); body.add(bellyRing);
  const belly = new THREE.Mesh(new THREE.CircleGeometry(0.1, 40), glow(0xDCE5F5));
  belly.position.set(0, 0.7, 0.429); body.add(belly);
  // 脖子
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 32), std(COLORS.ink, 0.55));
  neck.position.y = 1.19; body.add(neck);

  // 頭
  const head = new THREE.Group();
  head.position.y = 1.78; body.add(head);
  head.add(new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.08, 1.0, 6, 0.4), std(COLORS.shell)));
  const face = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.74, 0.08, 4, 0.22), std(COLORS.face, 0.3));
  face.position.z = 0.47; head.add(face);

  const eyes = new THREE.Group(); eyes.position.z = 0.516; head.add(eyes);
  const eyeMat = glow(COLORS.eye);
  const mkEye = (x) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.105, 40), eyeMat); m.position.set(x, 0.06, 0); m.scale.y = 1.35; eyes.add(m); return m; };
  const eyeL = mkEye(-0.26), eyeR = mkEye(0.26);
  // 開心時的眼睛 ^ ^
  const mkHappy = (x) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 8, 28, Math.PI), eyeMat); m.position.set(x, 0.02, 0.001); m.visible = false; eyes.add(m); return m; };
  const happyL = mkHappy(-0.26), happyR = mkHappy(0.26);
  // 嘴巴：平常是微笑，說話時換成會開合的小橢圓
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 28, Math.PI), eyeMat);
  smile.rotation.z = Math.PI; smile.position.set(0, -0.15, 0.517); head.add(smile);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.065, 32), eyeMat);
  mouth.position.set(0, -0.19, 0.517); mouth.visible = false; head.add(mouth);
  const cheekMat = new THREE.MeshBasicMaterial({ color: COLORS.cheek, transparent: true, opacity: 0.85 });
  [-0.44, 0.44].forEach((x) => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), cheekMat); c.position.set(x, -0.12, 0.517); c.scale.y = 0.7; head.add(c); });

  // 耳朵：在聽的時候亮綠燈
  const earLights = [];
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 32), std(COLORS.ink, 0.55));
    ear.rotation.z = Math.PI / 2; ear.position.x = s * 0.78; head.add(ear);
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.08, 28), glow(0x9DB0D9));
    l.position.x = s * 0.842; l.rotation.y = s * Math.PI / 2; head.add(l); earLights.push(l);
  });

  // 天線和訊號圈
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.34, 16), std(COLORS.ink, 0.55));
  stalk.position.y = 0.7; head.add(stalk);
  const ballMat = glow(COLORS.idle);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 16), ballMat);
  ball.position.y = 0.92; head.add(ball);
  const rings = [0, 1].map(() => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 8, 48), new THREE.MeshBasicMaterial({ color: COLORS.call, transparent: true, opacity: 0 }));
    r.rotation.x = Math.PI / 2; r.position.y = 0.92; head.add(r); return r;
  });

  // 手：右手打電話時會舉起話筒
  const mkArm = (s) => {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.64, 0.98, 0); body.add(pivot);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 8, 16), std(COLORS.shell));
    arm.position.y = -0.24; pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 16), std(COLORS.ink, 0.55));
    hand.position.y = -0.48; pivot.add(hand);
    pivot.rotation.z = s * 0.22;
    return pivot;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  const phone = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.36, 0.08, 3, 0.04), std(COLORS.ink, 0.4));
  phone.position.set(0, -0.56, 0.06); phone.visible = false; armR.add(phone);

  // ---- 狀態 ----
  let state = 'idle', talking = false, waveUntil = 0, happyUntil = 0, blinkAt = 0, blinkEnd = 0;
  const target = { x: 0, y: 0 };
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const col = new THREE.Color();

  function setState(s) { state = s || 'idle'; }
  function setTalking(b) { talking = !!b; }
  function wave() { waveUntil = performance.now() + 1600; }
  function happy() { happyUntil = performance.now() + 1800; }

  window.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    target.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    target.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
  });
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  renderer.domElement.addEventListener('click', (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    if (ray.intersectObject(robot, true).length) { wave(); happy(); }
  });

  function resize() {
    const w = el.clientWidth || 300, h = el.clientHeight || 300;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(el); resize();

  const lerp = (a, b, k) => a + (b - a) * k;
  function frame(now) {
    const t = now / 1000;
    // 輕輕上下浮動
    body.position.y = reduce ? 0 : Math.sin(t * 1.6) * 0.035;
    shadow.scale.setScalar(1 - body.position.y * 0.8);

    // 頭跟著滑鼠
    let lookX = target.x * 0.38, lookY = target.y * 0.18, tilt = 0;
    if (state === 'think') { lookY = -0.18; lookX = 0.2; }
    if (state === 'listen') tilt = 0.13;
    head.rotation.y = lerp(head.rotation.y, lookX, 0.08);
    head.rotation.x = lerp(head.rotation.x, lookY, 0.08);
    head.rotation.z = lerp(head.rotation.z, tilt + (state === 'call' ? -0.08 : 0), 0.08);
    eyes.position.x = lerp(eyes.position.x, target.x * 0.035, 0.1);
    eyes.position.y = lerp(eyes.position.y, state === 'think' ? 0.035 : -target.y * 0.02, 0.1);

    // 眨眼
    if (now > blinkAt) { blinkEnd = now + 130; blinkAt = now + 2200 + Math.random() * 3200; }
    const blink = now < blinkEnd ? 0.12 : 1;
    const isHappy = now < happyUntil;
    eyeL.visible = eyeR.visible = !isHappy; happyL.visible = happyR.visible = isHappy;
    eyeL.scale.y = eyeR.scale.y = 1.35 * blink;
    eyeMat.color.set(state === 'alert' ? 0xFFC2BC : COLORS.eye);

    // 說話
    smile.visible = !talking; mouth.visible = talking;
    if (talking) { mouth.scale.set(1, 0.35 + Math.abs(Math.sin(t * 13)) * 0.75 + Math.abs(Math.sin(t * 7.3)) * 0.2, 1); }

    // 天線顏色和閃爍
    const c = COLORS[state] != null ? COLORS[state] : COLORS.idle;
    const pulse = state === 'alert' ? (Math.sin(t * 10) > 0 ? 1 : 0.35) : state === 'call' ? 0.6 + Math.sin(t * 6) * 0.4 : 0.85 + Math.sin(t * 2) * 0.15;
    ballMat.color.copy(col.set(c).multiplyScalar(pulse).lerp(new THREE.Color(c), 0.4));
    earLights.forEach((l) => l.material.color.set(state === 'listen' ? COLORS.listen : 0x9DB0D9));
    const calling = state === 'call' || state === 'alert';
    belly.material.color.set(calling ? (Math.sin(t * 6) > 0 ? COLORS.call : 0xF6C9C4) : state === 'listen' ? 0xCDEBD8 : 0xDCE5F5);
    rings.forEach((r, i) => {
      if (!calling || reduce) { r.material.opacity = 0; return; }
      const p = ((t * 0.9) + i * 0.5) % 1;
      r.scale.setScalar(1 + p * 2.6); r.material.opacity = (1 - p) * 0.8;
    });

    // 手
    const waving = now < waveUntil;
    let rz = 0.22, rx = 0, lz = -0.22;
    if (state === 'call') { rz = 2.55; rx = -0.35; }
    if (waving) { rz = 2.7 + Math.sin(t * 12) * 0.35; rx = 0; }
    if (state === 'listen') lz = -0.45;
    armR.rotation.z = lerp(armR.rotation.z, rz, 0.12);
    armR.rotation.x = lerp(armR.rotation.x, rx, 0.12);
    armL.rotation.z = lerp(armL.rotation.z, lz + (reduce ? 0 : Math.sin(t * 1.6 + 1) * 0.04), 0.12);
    phone.visible = state === 'call' && !waving;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { setState, setTalking, wave, happy };
}

const el = document.getElementById('robot');
if (el) {
  try {
    window.Robot = mount(el);
    window.dispatchEvent(new Event('robot-ready'));
  } catch (e) {
    console.error(e);
    el.classList.add('no-3d');
  }
}
