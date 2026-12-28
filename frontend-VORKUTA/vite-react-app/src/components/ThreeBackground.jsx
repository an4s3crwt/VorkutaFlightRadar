import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export default function ThreeBackground() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const getSize = () => ({
      width: mount.clientWidth || window.innerWidth,
      height: mount.clientHeight || window.innerHeight,
    });

    const { width, height } = getSize();

    // Escena y cámara
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050505);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.z = 5;

    // Renderer (pixelRatio limitado a 2 para no sobrecargar pantallas 4K/Retina)
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    // Plano oscuro
    const geometry = new THREE.PlaneGeometry(14, 14);
    const material = new THREE.MeshStandardMaterial({
      color: 0x161616,
      roughness: 0.85,
      metalness: 0.1,
    });
    const plane = new THREE.Mesh(geometry, material);
    scene.add(plane);

    // Luces
    const cursorLight = new THREE.PointLight(0xffffff, 1.5, 10, 2);
    cursorLight.position.set(0, 0, 1);
    scene.add(cursorLight);

    const ambientLight = new THREE.AmbientLight(0x222222);
    scene.add(ambientLight);

    // Control de ratón relativo al contenedor
    const mouse = new THREE.Vector2(0, 0);
    const smoothedMouse = new THREE.Vector2(0, 0);
    const raycaster = new THREE.Raycaster();
    const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const intersectPoint = new THREE.Vector3();

    let fadeOpacity = 1;
    let lastMoveTime = Date.now();
    const FADE_DELAY = 1000;
    const FADE_DURATION = 1500;

    const onMouseMove = (e) => {
      const rect = mount.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      lastMoveTime = Date.now();
      fadeOpacity = 1;
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });

    // Se adapta automáticamente si abres/cierras el Navbar o redimensionas la ventana
    const handleResize = () => {
      const size = getSize();
      camera.aspect = size.width / size.height;
      camera.updateProjectionMatrix();
      renderer.setSize(size.width, size.height);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mount);

    let animationFrameId;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      smoothedMouse.lerp(mouse, 0.12);
      raycaster.setFromCamera(smoothedMouse, camera);
      raycaster.ray.intersectPlane(planeZ, intersectPoint);

      cursorLight.position.copy(intersectPoint).add(new THREE.Vector3(0, 0, 1));

      const timeSinceMove = Date.now() - lastMoveTime;
      if (timeSinceMove > FADE_DELAY) {
        const fadeProgress = Math.min(1, (timeSinceMove - FADE_DELAY) / FADE_DURATION);
        fadeOpacity = Math.max(0, 1 - fadeProgress);
      }
      cursorLight.intensity = 1.5 * fadeOpacity;

      renderer.render(scene, camera);
    };
    animate();

    // Limpieza real de WebGL para evitar fugas de RAM/GPU
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("mousemove", onMouseMove);
      resizeObserver.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: 2,
        pointerEvents: "none",
      }}
    />
  );
}