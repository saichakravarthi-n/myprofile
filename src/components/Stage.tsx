"use client";

import { useEffect, useRef } from "react";

export function Stage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed) return;

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x07080d, 8, 16);
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
      camera.position.set(0, 0.2, 7.4);

      scene.add(new THREE.AmbientLight(0x243044, 1.1));
      const key = new THREE.DirectionalLight(0xffd7b0, 2.6);
      key.position.set(3.2, 2.6, 4);
      const rim = new THREE.DirectionalLight(0x8ec8ff, 3.1);
      rim.position.set(-4.2, 1.1, -1.5);
      const fill = new THREE.PointLight(0xf0a35e, 8, 12);
      fill.position.set(1.8, -1.4, 2.2);
      scene.add(key, rim, fill);

      const knot = new THREE.Mesh(
        new THREE.TorusKnotGeometry(1.05, 0.28, 220, 28, 2, 3),
        new THREE.MeshPhysicalMaterial({
          color: 0x12161e,
          metalness: 1,
          roughness: 0.16,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
          iridescence: 1,
          iridescenceIOR: 1.35,
          iridescenceThicknessMinimum: 140,
          iridescenceThicknessMaximum: 460,
        }),
      );
      knot.position.set(2.45, 0.2, -0.15);
      knot.scale.setScalar(1.18);
      scene.add(knot);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(2.25, 0.012, 12, 160),
        new THREE.MeshBasicMaterial({
          color: 0xf0a35e,
          transparent: true,
          opacity: 0.7,
        }),
      );
      halo.rotation.x = 1.15;
      halo.position.copy(knot.position);
      scene.add(halo);

      const orbit = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.008, 12, 120),
        new THREE.MeshBasicMaterial({
          color: 0xb7d7ff,
          transparent: true,
          opacity: 0.45,
        }),
      );
      orbit.rotation.x = 0.4;
      orbit.rotation.y = 0.8;
      orbit.position.copy(knot.position);
      scene.add(orbit);

      const count = 220;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        const radius = 2.2 + Math.random() * 3.1;
        const theta = Math.random() * Math.PI * 2;
        positions[i * 3] = Math.cos(theta) * radius + 0.8;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
        positions[i * 3 + 2] = Math.sin(theta) * radius * 0.72;
      }
      const pointsGeo = new THREE.BufferGeometry();
      pointsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const points = new THREE.Points(
        pointsGeo,
        new THREE.PointsMaterial({
          color: 0xe7eef8,
          size: 0.02,
          transparent: true,
          opacity: 0.72,
        }),
      );
      scene.add(points);

      const pointer = { x: 0, y: 0 };
      const onMove = (event: PointerEvent) => {
        pointer.x = event.clientX / window.innerWidth - 0.5;
        pointer.y = event.clientY / window.innerHeight - 0.5;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      const resize = () => {
        const width = parent.clientWidth;
        const height = parent.clientHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / Math.max(height, 1);
        camera.updateProjectionMatrix();
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(parent);

      let frame = 0;
      let raf = 0;
      const tick = () => {
        frame += 1;
        if (!reduced) {
          knot.rotation.y += 0.004;
          knot.rotation.x = Math.sin(frame * 0.005) * 0.22;
          halo.rotation.z += 0.002;
          orbit.rotation.z -= 0.003;
          points.rotation.y += 0.0007;
        }
        const targetX = pointer.x * 0.7;
        const targetY = 0.2 - pointer.y * 0.35;
        camera.position.x += (targetX - camera.position.x) * 0.045;
        camera.position.y += (targetY - camera.position.y) * 0.045;
        camera.lookAt(1.15, 0.05, 0);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      };
      tick();

      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onMove);
        observer.disconnect();
        knot.geometry.dispose();
        (knot.material as { dispose: () => void }).dispose();
        halo.geometry.dispose();
        (halo.material as { dispose: () => void }).dispose();
        orbit.geometry.dispose();
        (orbit.material as { dispose: () => void }).dispose();
        pointsGeo.dispose();
        (points.material as { dispose: () => void }).dispose();
        renderer.dispose();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <canvas ref={ref} className="stage-canvas" aria-hidden="true" />;
}
