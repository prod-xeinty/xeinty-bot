'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { audioEngine } from '@/lib/audioEngine';

interface SonicValleyCanvasProps {
  hoverDisperse: boolean;
  onReady?: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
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

export default function SonicValleyCanvas({
  hoverDisperse,
  onReady,
}: SonicValleyCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hoverTargetRef = useRef(0);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    hoverTargetRef.current = hoverDisperse ? 1 : 0;
  }, [hoverDisperse]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let scrollProgress = 0;
    let hoverVal = 0;
    let elapsed = 0;
    let lastNow = performance.now();

    const handlePointerMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      mouse.ty = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
    };

    const handleScroll = () => {
      const h = Math.max(window.innerHeight, 1);
      scrollProgress = Math.min(1, window.scrollY / h);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    const isSoftwareGl = detectSoftwareWebGL();
    document.documentElement.dataset.gpu = isSoftwareGl ? 'false' : 'true';
    let renderer: THREE.WebGLRenderer | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      renderer = null;
    }

    if (!renderer) {
      // Graceful 2D Canvas fallback if WebGL is completely unavailable
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.className = 'block w-full h-full';
      container.appendChild(fallbackCanvas);
      const ctx = fallbackCanvas.getContext('2d');

      const resize2D = () => {
        fallbackCanvas.width = window.innerWidth;
        fallbackCanvas.height = window.innerHeight;
      };
      resize2D();
      window.addEventListener('resize', resize2D);

      const draw2D = () => {
        if (disposed || !ctx) return;
        elapsed += prefersReducedMotion ? 0.002 : 0.018;
        const lvl = audioEngine.getAudioLevels();
        ctx.fillStyle = 'rgba(5, 5, 6, 0.28)';
        ctx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
        for (let r = 0; r < 18; r++) {
          ctx.beginPath();
          const yBase = fallbackCanvas.height * (0.34 + r * 0.036);
          for (let x = 0; x <= fallbackCanvas.width; x += 24) {
            const y =
              yBase +
              Math.sin(x * 0.008 + elapsed + r * 0.5) * (18 + lvl.bass * 62);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle =
            r % 2 === 0
              ? 'rgba(255, 255, 255, 0.22)'
              : 'rgba(161, 161, 170, 0.16)';
          ctx.stroke();
        }
        rafId = requestAnimationFrame(draw2D);
      };
      draw2D();
      onReadyRef.current?.();

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('resize', resize2D);
        fallbackCanvas.remove();
      };
    }

    // Configure Three.js WebGLRenderer
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.className = 'block w-full h-full';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050507);
    scene.fog = new THREE.FogExp2(0x050507, 0.0135);

    const camera = new THREE.PerspectiveCamera(
      54,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      240,
    );
    camera.position.set(0, 7.6, 16);

    // 1. Acoustic Soundwave Canyon Particle Field (140 x 96 = 13,440 nodes)
    const cols = 140;
    const rows = 96;
    const count = cols * rows;
    const positions = new Float32Array(count * 3);
    const randoms = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        const v = r / (rows - 1);
        const x = u * 64 + (Math.random() - 0.5) * 0.42;
        const z = -v * 145 + 14;
        const canyon = Math.pow(Math.abs(u), 1.82) * 17.0;
        const y = canyon - 5.6;

        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;

        randoms[idx * 3] = (Math.random() - 0.5) * 2;
        randoms[idx * 3 + 1] = Math.random();
        randoms[idx * 3 + 2] = (Math.random() - 0.5) * 2;

        sizes[idx] = 1.75 + Math.random() * 2.85;
        idx++;
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3),
    );
    terrainGeo.setAttribute('aRand', new THREE.BufferAttribute(randoms, 3));
    terrainGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const uniforms = {
      uTime: { value: 0 },
      uTravel: { value: 0 },
      uBass: { value: 0 },
      uMid: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uDisperse: { value: 0 },
      uPixelRatio: {
        value: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
      },
    };

    const terrainMat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime;
        uniform float uTravel;
        uniform float uBass;
        uniform float uMid;
        uniform vec2 uMouse;
        uniform float uDisperse;
        uniform float uPixelRatio;

        attribute vec3 aRand;
        attribute float aSize;

        varying float vGlow;
        varying float vCrest;
        varying float vDepth;

        void main() {
          vec3 pos = position;

          float span = 145.0;
          pos.z = mod(pos.z + uTravel + 131.0, span) - 131.0;

          float freqX = pos.x * 0.16;
          float freqZ = (pos.z - uTravel) * 0.11;
          float wave1 = sin(freqX + uTime * 0.85) * cos(freqZ * 1.15);
          float wave2 = sin(pos.x * 0.34 - uTime * 1.3 + pos.z * 0.08) * 0.52;
          float equalizerPeak = pow(abs(sin(pos.x * 0.24 + uTime * 0.45)), 3.0) * (1.35 + uBass * 9.0);

          float height = (wave1 * 2.5 + wave2 * 1.5) * (1.0 + uMid * 2.3) + equalizerPeak;
          pos.y += height;

          vec3 burst = vec3(aRand.x * 16.5, aRand.y * 14.0 + 3.0, aRand.z * 14.0);
          pos += burst * uDisperse;

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          vec4 proj = projectionMatrix * mvPos;

          vec2 ndc = proj.xy / max(proj.w, 0.001);
          vec2 toMouse = ndc - uMouse;
          float dist = length(toMouse);
          float push = smoothstep(0.42, 0.0, dist);
          if (dist > 0.0001) {
            proj.xy += normalize(toMouse) * push * 0.16 * proj.w;
          }

          vGlow = push;
          vCrest = clamp((height + 2.2) / 7.2, 0.0, 1.0);
          vDepth = clamp((-mvPos.z - 6.0) / 138.0, 0.0, 1.0);

          float sizeBoost = 1.0 + push * 1.65 + uBass * 1.35 + uDisperse * 0.75;
          gl_PointSize = (aSize * 40.0 * sizeBoost * uPixelRatio) / max(-mvPos.z, 2.0);
          gl_Position = proj;
        }
      `,
      fragmentShader: `
        varying float vGlow;
        varying float vCrest;
        varying float vDepth;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          float core = smoothstep(0.5, 0.05, d);
          // Pure monochrome graphite -> brushed chrome -> frost white crests
          vec3 deepCol = vec3(0.32, 0.33, 0.37);
          vec3 chromeCol = vec3(0.74, 0.76, 0.80);
          vec3 frostCol = vec3(0.98, 0.99, 1.0);

          vec3 col = mix(deepCol, chromeCol, smoothstep(0.14, 0.68, vCrest));
          col = mix(col, frostCol, smoothstep(0.58, 1.0, vCrest) * 0.86 + vGlow * 0.90);

          float alpha = core * (1.0 - vDepth * 0.80) * (0.62 + vCrest * 0.48 + vGlow * 0.52);
          gl_FragColor = vec4(col, min(alpha, 1.0));
        }
      `,
    });

    const terrainPoints = new THREE.Points(terrainGeo, terrainMat);
    terrainPoints.frustumCulled = false;
    scene.add(terrainPoints);

    // 2. Distant Architectural Chrome Horizon Rings receding down the valley
    const ringsGroup = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(19, 0.075, 12, 96, Math.PI);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd4d4d8,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, -1.5, -18 - i * 22);
      ring.scale.setScalar(1 + i * 0.16);
      ringsGroup.add(ring);
      ringMeshes.push(ring);
    }
    scene.add(ringsGroup);

    // 3. Atmospheric floating circular frequency dust (soft radial glow, never squares)
    const dustCount = 360;
    const dustPos = new Float32Array(dustCount * 3);
    const dustSizes = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 92;
      dustPos[i * 3 + 1] = Math.random() * 24 - 1;
      dustPos[i * 3 + 2] = -Math.random() * 115 + 10;
      dustSizes[i] = 1.4 + Math.random() * 2.4;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aDustSize', new THREE.BufferAttribute(dustSizes, 1));
    const dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: uniforms.uPixelRatio,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uPixelRatio;
        attribute float aDustSize;
        varying float vFade;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vFade = clamp(1.0 - (-mvPos.z / 120.0), 0.15, 1.0);
          gl_PointSize = (aDustSize * 26.0 * uPixelRatio) / max(-mvPos.z, 2.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying float vFade;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(0.92, 0.93, 0.96, glow * glow * 0.42 * vFade);
        }
      `,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!renderer) return;
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const afterDraw = (cb: () => void) => {
      if (!renderer || disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync
            ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
            : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 5);
      } else {
        timeoutId = window.setTimeout(cb, 90);
      }
    };

    const tick = () => {
      if (disposed || !renderer) return;

      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.06);
      lastNow = now;

      const levels = audioEngine.getAudioLevels();
      const dampFast = 1 - Math.exp(-8 * dt);
      const dampSmooth = 1 - Math.exp(-4.5 * dt);

      hoverVal += (hoverTargetRef.current - hoverVal) * dampSmooth;
      const motionScale = prefersReducedMotion ? 0.12 : 1;
      const speed =
        motionScale * (1 - hoverVal * 0.85) * (8.5 + levels.bass * 13.5) * dt;
      elapsed += dt * motionScale;

      mouse.x += (mouse.tx - mouse.x) * dampSmooth;
      mouse.y += (mouse.ty - mouse.y) * dampSmooth;

      uniforms.uTime.value = elapsed;
      uniforms.uTravel.value += speed;
      uniforms.uBass.value += (levels.bass - uniforms.uBass.value) * dampFast;
      uniforms.uMid.value += (levels.mid - uniforms.uMid.value) * dampFast;
      uniforms.uMouse.value.set(mouse.x, mouse.y);
      uniforms.uDisperse.value = hoverVal;

      // Subtle ring breathing with bass energy
      ringMat.opacity = 0.1 + uniforms.uBass.value * 0.16;
      for (let i = 0; i < ringMeshes.length; i++) {
        const ring = ringMeshes[i];
        const baseScale = 1 + i * 0.16;
        ring.scale.setScalar(
          baseScale + uniforms.uBass.value * 0.14 * (1 - hoverVal * 0.5),
        );
      }

      camera.position.x = mouse.x * 2.5 + Math.sin(elapsed * 0.26) * 0.85;
      camera.position.y = 7.5 + mouse.y * 1.35 - scrollProgress * 2.1;
      camera.lookAt(mouse.x * 3.8, 1.5 - scrollProgress * 1.9, -36);

      dustPoints.rotation.y = elapsed * 0.016;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();
    onReadyRef.current?.();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      renderer?.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );
      terrainGeo.dispose();
      terrainMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="sonic-valley-canvas"
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
