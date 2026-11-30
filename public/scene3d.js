// Adegan 3D kartun untuk hero Aanjutawan Tiket (three.js, toon shading + outline)
import * as THREE from './vendor/three.module.min.js';

export function mountScene(canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    canvas.style.display = 'none';
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0.6, 11);

  // ---- toon gradient (3 tingkat) ----
  const grad = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...extra });
  const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1b1020, side: THREE.BackSide });
  const outlined = (mesh, s = 1.06) => {
    const o = new THREE.Mesh(mesh.geometry, OUTLINE);
    o.scale.setScalar(s);
    mesh.add(o);
    return mesh;
  };

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b3a8a, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(4, 6, 6);
  scene.add(sun);

  // ---- tekstur kanvas ----
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const stripes = canvasTex(256, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff3b3b'; g.fillRect((i * w) / 8, 0, w / 8 + 1, h); }
  });

  // ================= MASKOT POPCORN =================
  const mascot = new THREE.Group();
  scene.add(mascot);
  const bucketGeo = new THREE.CylinderGeometry(1.25, 0.9, 2.1, 40, 1, true);
  const bucket = outlined(new THREE.Mesh(bucketGeo, toon(0xffffff, { map: stripes, side: THREE.DoubleSide })), 1.05);
  mascot.add(bucket);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), toon(0xd92b2b));
  bottom.rotation.x = Math.PI / 2; bottom.position.y = -1.05; mascot.add(bottom);
  const rim = outlined(new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.09, 12, 48), toon(0xff3b3b)), 1.08);
  rim.rotation.x = Math.PI / 2; rim.position.y = 1.05; mascot.add(rim);

  // butiran popcorn di atas
  const kernelGeo = new THREE.IcosahedronGeometry(0.32, 1);
  const kernelMats = [toon(0xfff3c4), toon(0xffe08a), toon(0xfff8e1)];
  const kernels = new THREE.Group();
  mascot.add(kernels);
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 1.1;
    const k = outlined(new THREE.Mesh(kernelGeo, kernelMats[i % 3]), 1.12);
    k.position.set(Math.cos(a) * r, 1.15 + (1.15 - r) * 0.55 + Math.random() * 0.2, Math.sin(a) * r);
    k.scale.setScalar(0.8 + Math.random() * 0.5);
    k.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    kernels.add(k);
  }

  // wajah
  const face = new THREE.Group();
  face.position.set(0, 0.15, 1.08);
  mascot.add(face);
  const eyes = [];
  const pupils = [];
  for (const x of [-0.38, 0.38]) {
    const white = outlined(new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), toon(0xffffff)), 1.1);
    white.scale.z = 0.55; white.position.x = x;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0x1b1020 }));
    pupil.position.set(0.03, 0.02, 0.2);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine.position.set(0.05, 0.06, 0.12); pupil.add(shine);
    white.add(pupil);
    pupils.push(pupil);
    face.add(white);
    eyes.push(white);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 10, 24, Math.PI), new THREE.MeshBasicMaterial({ color: 0x1b1020 }));
  smile.rotation.z = Math.PI; smile.position.set(0, -0.35, 0.02); face.add(smile);
  for (const x of [-0.7, 0.7]) {
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), new THREE.MeshBasicMaterial({ color: 0xff8fb1, transparent: true, opacity: 0.8 }));
    blush.position.set(x, -0.2, 0.0); face.add(blush);
  }
  // tangan kecil
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(1.12 * s, -0.1, 0.1);
    const stick = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.55, 6, 12), toon(0xffd34d)), 1.15);
    stick.position.y = -0.3; arm.add(stick);
    const hand = outlined(new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), toon(0xffffff)), 1.12);
    hand.position.y = -0.65; arm.add(hand);
    arm.rotation.z = 0.5 * s;
    mascot.add(arm);
    arms.push(arm);
  }

  // ================= TIKET 3D =================
  const ticketTex = canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#ffcf3f'); gr.addColorStop(1, '#ff8a2a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.setLineDash([10, 10]); g.strokeStyle = 'rgba(80,20,0,.5)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(370, 10); g.lineTo(370, h - 10); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#4a1600'; g.font = 'bold 34px "Baloo 2", system-ui, sans-serif'; g.fillText('AANJUTAWAN', 30, 70);
    g.font = '900 86px "Baloo 2", system-ui, sans-serif'; g.fillText('-30%', 30, 170);
    g.font = 'bold 26px "Baloo 2", system-ui, sans-serif'; g.fillText('KURSI REGULAR', 30, 215);
    g.save(); g.translate(440, 128); g.rotate(-Math.PI / 2); g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.fillText('ADMIT ONE', 0, 10); g.restore();
  });
  const ticket = new THREE.Group();
  const ticketBody = outlined(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.08), [
    toon(0xff9d2e), toon(0xff9d2e), toon(0xff9d2e), toon(0xff9d2e), toon(0xffffff, { map: ticketTex }), toon(0xffffff, { map: ticketTex }),
  ]), 1.04);
  ticket.add(ticketBody);
  scene.add(ticket);

  // ================= GULUNGAN FILM =================
  const reel = new THREE.Group();
  const disc = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.18, 40), toon(0x7d8cff)), 1.06);
  disc.rotation.x = Math.PI / 2; reel.add(disc);
  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 20), new THREE.MeshBasicMaterial({ color: 0x2a1a4a }));
    const a = (i / 6) * Math.PI * 2;
    hole.rotation.x = Math.PI / 2; hole.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0); reel.add(hole);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 16), toon(0xffffff));
  hub.rotation.x = Math.PI / 2; reel.add(hub);
  scene.add(reel);

  // ================= BINTANG & POPCORN MELAYANG =================
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.16 : 0.38, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  starGeo.center();
  const floaters = [];
  for (let i = 0; i < 14; i++) {
    const isStar = i % 2 === 0;
    const m = outlined(new THREE.Mesh(isStar ? starGeo : kernelGeo, isStar ? toon([0xffe14d, 0xff7ab8, 0x6fe3ff][i % 3]) : kernelMats[i % 3]), 1.1);
    m.position.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 6, -2 - Math.random() * 3);
    m.userData = { sp: 0.3 + Math.random() * 0.6, ph: Math.random() * 6, rs: (Math.random() - 0.5) * 2 };
    scene.add(m);
    floaters.push(m);
  }

  // ---- tata letak responsif ----
  let wide = true;
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wide = w / h > 1.2;
    mascot.position.set(wide ? -1.2 : -0.3, -0.6, 0);
    mascot.scale.setScalar(wide ? 1 : 0.85);
    ticket.position.set(wide ? 2.4 : 1.6, 1.2, 0.5);
    ticket.scale.setScalar(wide ? 1 : 0.7);
    reel.position.set(wide ? 2.9 : 1.9, -1.5, -0.5);
    reel.scale.setScalar(wide ? 1 : 0.7);
  }
  new ResizeObserver(layout).observe(canvas);
  layout();

  // parallax mouse
  let mx = 0, my = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  // klik maskot = lompat
  let jumpT = -10;
  canvas.addEventListener('pointerdown', () => { jumpT = performance.now() / 1000; });

  const clock = new THREE.Clock();
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  function frame() {
    if (!canvas.isConnected) { renderer.dispose(); return; }
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = reduce ? 1.2 : clock.getElapsedTime();
    // maskot memantul dengan squash & stretch
    const b = Math.abs(Math.sin(t * 2.4));
    const jt = performance.now() / 1000 - jumpT;
    const jump = jt < 0.8 ? Math.sin((jt / 0.8) * Math.PI) * 1.4 : 0;
    mascot.position.y = -0.6 + b * 0.35 + jump;
    const squash = 1 - (1 - b) * 0.12;
    mascot.scale.y = (wide ? 1 : 0.85) * squash;
    mascot.scale.x = mascot.scale.z = (wide ? 1 : 0.85) * (2 - squash);
    mascot.rotation.y = Math.sin(t * 0.8) * 0.35 + mx * 0.6;
    mascot.rotation.z = Math.sin(t * 1.2) * 0.05 + (jt < 0.8 ? Math.sin(jt * 8) * 0.15 : 0);
    arms[0].rotation.z = -0.5 - Math.sin(t * 5) * 0.5;      // melambai
    arms[1].rotation.z = 0.5 + Math.sin(t * 2.4) * 0.15;
    kernels.children.forEach((k, i) => { k.position.y += Math.sin(t * 6 + i) * 0.0015; });
    // kedip
    const blink = (t % 3.2) < 0.12 ? 0.1 : 1;
    eyes.forEach((e) => (e.scale.y = blink));
    pupils.forEach((p) => { p.position.x = 0.03 + mx * 0.12; p.position.y = 0.02 - my * 0.1; });

    ticket.rotation.y = Math.sin(t * 0.9) * 0.6 + 0.2;
    ticket.rotation.x = Math.sin(t * 1.3) * 0.15;
    ticket.position.y = (wide ? 1.2 : 1.3) + Math.sin(t * 1.6) * 0.2;
    reel.rotation.z = -t * 1.2;
    reel.position.y = -1.5 + Math.sin(t * 1.1 + 1) * 0.15;

    floaters.forEach((f) => {
      const u = f.userData;
      f.position.y += Math.sin(t * u.sp + u.ph) * 0.004;
      f.rotation.y = t * u.rs; f.rotation.x = t * u.rs * 0.5;
    });

    camera.position.x += (mx * 1.2 - camera.position.x) * 0.05;
    camera.position.y += (0.6 - my * 0.8 - camera.position.y) * 0.05;
    camera.lookAt(0.6, 0, 0);
    renderer.render(scene, camera);
  }
  frame();
}
