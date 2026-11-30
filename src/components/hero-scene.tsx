"use client";

import { useEffect, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import gsap from "gsap";
import type { Group } from "three";

function GoldOrbit() {
  const orbitRef = useRef<Group>(null);

  useEffect(() => {
    if (!orbitRef.current) return;
    const animation = gsap.to(orbitRef.current.rotation, {
      y: Math.PI * 2,
      x: 0.28,
      duration: 42,
      repeat: -1,
      ease: "none",
    });
    return () => {
      animation.kill();
    };
  }, []);

  return (
    <group ref={orbitRef} rotation={[0.32, 0, -0.22]}>
      <mesh>
        <torusGeometry args={[1.04, 0.012, 8, 120]} />
        <meshStandardMaterial color="#d5b67e" metalness={0.92} roughness={0.2} />
      </mesh>
      <mesh rotation={[Math.PI / 2.7, 0.12, 0]}>
        <torusGeometry args={[0.77, 0.006, 8, 100]} />
        <meshStandardMaterial color="#f0ddba" metalness={0.86} roughness={0.28} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.42, 2]} />
        <meshStandardMaterial
          color="#c9aa72"
          metalness={0.78}
          roughness={0.34}
          wireframe
        />
      </mesh>
    </group>
  );
}

export function HeroScene() {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 0, 4.2], fov: 42 }}
      dpr={[1, 1.35]}
      gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
    >
      <ambientLight intensity={0.8} />
      <directionalLight color="#fff4dd" intensity={2} position={[3, 3, 4]} />
      <pointLight color="#c9aa72" intensity={3} position={[-2, 0, 2]} />
      <GoldOrbit />
    </Canvas>
  );
}
