"use client";

import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Points, PointMaterial, Float, Sparkles, Environment } from '@react-three/drei';
import * as THREE from 'three';

function Constellation() {
  const pointsRef = useRef<THREE.Points>(null);
  
  const count = 400;
  const positions = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const r = 12 * Math.cbrt(Math.random());
        const theta = Math.random() * 2 * Math.PI;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i*3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i*3+2] = r * Math.cos(phi);
    }
    return positions;
  }, []);

  useFrame((state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y -= delta * 0.15;
      pointsRef.current.rotation.x -= delta * 0.08;
      
      // Parallax effect following mouse
      pointsRef.current.position.x = THREE.MathUtils.lerp(pointsRef.current.position.x, state.mouse.x * 2, 0.1);
      pointsRef.current.position.y = THREE.MathUtils.lerp(pointsRef.current.position.y, state.mouse.y * 2, 0.1);
    }
  });

  return (
    <group>
      {/* Network Points */}
      <Points ref={pointsRef} positions={positions} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#1D4ED8" 
          size={0.12}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.6}
        />
      </Points>

      {/* Floating Glassmorphic Shapes */}
      <Float speed={4} rotationIntensity={3} floatIntensity={4} position={[-5, 2, -4]}>
        <mesh>
          <icosahedronGeometry args={[1.2, 0]} />
          <meshPhysicalMaterial 
            color="#EA580C" 
            transmission={1} 
            opacity={1} 
            metalness={0.1} 
            roughness={0.1} 
            ior={1.5} 
            thickness={0.5} 
          />
        </mesh>
      </Float>
      
      <Float speed={3} rotationIntensity={4} floatIntensity={5} position={[5, -3, -5]}>
        <mesh>
          <octahedronGeometry args={[1.5, 0]} />
          <meshPhysicalMaterial 
            color="#1D4ED8" 
            transmission={1} 
            opacity={1} 
            metalness={0.1} 
            roughness={0.1} 
            ior={1.5} 
            thickness={0.5} 
          />
        </mesh>
      </Float>

      <Float speed={5} rotationIntensity={2} floatIntensity={3} position={[0, -5, -8]}>
        <mesh>
          <torusGeometry args={[1, 0.3, 16, 100]} />
          <meshPhysicalMaterial 
            color="#3B82F6" 
            transmission={1} 
            opacity={1} 
            metalness={0} 
            roughness={0.2} 
            ior={1.5} 
            thickness={0.5} 
          />
        </mesh>
      </Float>
      
      {/* Dynamic Sparkles for added premium feel */}
      <Sparkles count={800} scale={20} size={1.5} color="#EA580C" speed={1.5} opacity={0.25} />
    </group>
  );
}

export default function Background3D() {
  return (
    <div className="fixed inset-0 -z-10 w-full h-full bg-background pointer-events-none">
      <Canvas camera={{ position: [0, 0, 8], fov: 60 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#FCFBF8']} />
        <fog attach="fog" args={['#FCFBF8', 5, 20]} />
        <ambientLight intensity={2} />
        <directionalLight position={[10, 10, 10]} intensity={3} />
        
        {/* Environment for glassmorphism reflections */}
        <Environment preset="city" />
        
        <Constellation />
      </Canvas>
    </div>
  );
}
