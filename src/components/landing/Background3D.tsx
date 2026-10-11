"use client";

import { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Points, PointMaterial, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { createThreeTimer } from '@/lib/threeTimer';

function InteractiveSwarm() {
  const count = 3000;
  
  const { positions, velocities, colors } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    
    const color1 = new THREE.Color('#1D4ED8'); // Blue
    const color2 = new THREE.Color('#EA580C'); // Orange
    
    for (let i = 0; i < count; i++) {
      // Start in a random spherical distribution
      const r = 10 * Math.cbrt(Math.random());
      const theta = Math.random() * 2 * Math.PI;
      const phi = Math.acos(2 * Math.random() - 1);
      
      pos[i*3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i*3+2] = r * Math.cos(phi);
      
      vel[i*3] = (Math.random() - 0.5) * 0.1;
      vel[i*3+1] = (Math.random() - 0.5) * 0.1;
      vel[i*3+2] = (Math.random() - 0.5) * 0.1;
      
      // Mix blue and orange
      const mixedColor = Math.random() > 0.8 ? color2 : color1;
      col[i*3] = mixedColor.r;
      col[i*3+1] = mixedColor.g;
      col[i*3+2] = mixedColor.b;
    }
    return { positions: pos, velocities: vel, colors: col };
  }, [count]);

  const pointsRef = useRef<THREE.Points>(null);
  
  // Track mouse target in Normalized Device Coordinates globally
  const mouseNDC = useRef({ x: 0, y: 0 });
  const isScattered = useRef(0); // Tracks click scatter effect

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      mouseNDC.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseNDC.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    
    const handleClick = () => {
      // Trigger a massive scatter force
      isScattered.current = 1.0; 
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('click', handleClick);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  const targetPos = useRef(new THREE.Vector3(0, 0, 0));
  const timerRef = useRef<THREE.Timer | null>(null);

  useEffect(() => {
    return () => {
      timerRef.current?.dispose();
    };
  }, []);

  useFrame((_state, delta) => {
    if (!pointsRef.current) return;

    if (!timerRef.current) {
      timerRef.current = createThreeTimer();
    }
    timerRef.current.update();
    const time = timerRef.current.getElapsed();
    
    // Map NDC mouse coordinates to 3D world space (approximate viewing plane)
    targetPos.current.x = THREE.MathUtils.lerp(targetPos.current.x, mouseNDC.current.x * 12, 0.1);
    targetPos.current.y = THREE.MathUtils.lerp(targetPos.current.y, mouseNDC.current.y * 8, 0.1);
    
    // Decay scatter effect
    if (isScattered.current > 0) {
      isScattered.current -= delta * 1.5;
    }
    
    const posArray = pointsRef.current.geometry.attributes.position.array as Float32Array;
    
    for (let i = 0; i < count; i++) {
      let x = posArray[i*3];
      let y = posArray[i*3+1];
      let z = posArray[i*3+2];
      
      let vx = velocities[i*3];
      let vy = velocities[i*3+1];
      let vz = velocities[i*3+2];
      
      // Distance to mouse target
      const dx = targetPos.current.x - x;
      const dy = targetPos.current.y - y;
      const dz = -z; // pull towards z=0
      
      const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
      
      // Pull particles towards the mouse
      let force = Math.min(0.05, 2 / (dist + 1));
      
      // If clicked, massively repulse them instead
      if (isScattered.current > 0) {
        force = -2.0 * isScattered.current / (dist + 0.1); 
      }
      
      vx += dx * force * 0.1;
      vy += dy * force * 0.1;
      vz += dz * force * 0.1;
      
      // Add natural ambient swirl/noise
      vx += Math.sin(y * 1.5 + time) * 0.005;
      vy += Math.cos(z * 1.5 + time) * 0.005;
      vz += Math.sin(x * 1.5 + time) * 0.005;
      
      // Friction / Drag
      vx *= 0.92;
      vy *= 0.92;
      vz *= 0.92;
      
      velocities[i*3] = vx;
      velocities[i*3+1] = vy;
      velocities[i*3+2] = vz;
      
      posArray[i*3] += vx;
      posArray[i*3+1] += vy;
      posArray[i*3+2] += vz;
    }
    
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
    
    // Slowly rotate the whole swarm for a 3D galaxy feel
    pointsRef.current.rotation.y += delta * 0.1;
    pointsRef.current.rotation.z = Math.sin(time * 0.5) * 0.1;
  });

  return (
    <Points ref={pointsRef} positions={positions} colors={colors} stride={3} frustumCulled={false}>
      <PointMaterial
        transparent
        vertexColors
        size={0.12}
        sizeAttenuation={true}
        depthWrite={false}
        opacity={0.8}
        blending={THREE.NormalBlending}
      />
    </Points>
  );
}

export default function Background3D() {
  return (
    <div className="fixed inset-0 z-0 w-full h-full bg-background pointer-events-none">
      <Canvas camera={{ position: [0, 0, 15], fov: 60 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#FCFBF8']} />
        <fog attach="fog" args={['#FCFBF8', 10, 25]} />
        <ambientLight intensity={1.5} />
        <directionalLight position={[10, 20, 10]} intensity={2} />
        <Environment preset="city" />
        
        <InteractiveSwarm />
      </Canvas>
    </div>
  );
}
