// src/components/ReliefLayer.jsx
import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useControls } from 'leva'
import { useFrame, useLoader } from '@react-three/fiber'

/**
 * Calque de RELIEF posé au-dessus de la plaque bois.
 * - Utilise TON image NB (fileUrl) comme displacement/bump.
 * - Reprend la même texture bois que la plaque pour se fondre visuellement.
 */
export default function ReliefLayer({
  width = 3,
  height = 2,
  y = 0.101,           // un poil au-dessus de la surface (si plaque épaisseur 0.2 → top à +0.1)
  fileUrl,            // URL de l'image NB (blob: ou /img/...)
  // woodColorUrl = 'https://threejs.org/examples/textures/hardwood2_diffuse.jpg',
  // woodNormalUrl = 'https://threejs.org/examples/textures/hardwood2_normal.jpg',
}) {
  const mesh = useRef()

  // ⚙️ Contrôles visibles
  const { strength, engrave, px, pz, scl, rotDeg, bump, wire } = useControls('Relief (Image)', {
    strength: { value: 0.08, min: -0.35, max: 0.35, step: 0.001, label: 'Intensité (±)' },
    engrave:  { value: false, label: 'Mode gravure (creux)' },
    px:       { value: 0, min: -width/2, max: width/2, step: 0.001, label: 'Pos X' },
    pz:       { value: 0, min: -height/2, max: height/2, step: 0.001, label: 'Pos Z' },
    scl:      { value: 1.0, min: 0.2, max: 3, step: 0.001, label: 'Échelle' },
    rotDeg:   { value: 0, min: -180, max: 180, step: 1, label: 'Rotation (°)' },
    bump:     { value: 0.02, min: 0, max: 0.12, step: 0.001, label: 'Micro-relief (bump)' },
    wire:     { value: false, label: 'Wireframe (debug)' },
  })

  // 🔃 Textures
  const heightMap = useLoader(THREE.TextureLoader, fileUrl)
  const woodMap   = useLoader(THREE.TextureLoader, woodColorUrl)
  const woodNorm  = useLoader(THREE.TextureLoader, woodNormalUrl)

  // Config bois (mêmes réglages que la plaque)
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping
  woodMap.repeat.set(2, 1.6)
  woodMap.colorSpace = THREE.SRGBColorSpace
  woodNorm.wrapS = woodNorm.wrapT = THREE.RepeatWrapping
  woodNorm.repeat.set(2, 1.6)

  // Config image NB
  useMemo(() => {
    if (!heightMap) return
    heightMap.wrapS = heightMap.wrapT = THREE.RepeatWrapping
    heightMap.center.set(0.5, 0.5)
    heightMap.rotation = THREE.MathUtils.degToRad(rotDeg)
    const s = 1 / Math.max(scl, 0.0001)
    heightMap.repeat.set(s, s)
    // placer le motif par rapport au centre de la plaque
    const ox = (px + width/2) / width * (1 - s)
    const oz = (pz + height/2) / height * (1 - s)
    heightMap.offset.set(ox, oz)
    heightMap.needsUpdate = true
  }, [heightMap, rotDeg, scl, px, pz, width, height])

  // 🎨 Matériau — on REND le bois (pas transparent), mais on le déforme avec ta height map
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: woodMap,
      normalMap: woodNorm,
      displacementMap: heightMap,
      displacementScale: (engrave ? -1 : 1) * strength,
      bumpMap: heightMap,
      bumpScale: bump,
      roughness: 0.85,
      metalness: 0.0,
      wireframe: wire,
    })
    return m
  }, [woodMap, woodNorm, heightMap, strength, engrave, bump, wire])

  // Suivi de pose (position/rotation/échelle)
  useFrame(() => {
    if (!mesh.current) return
    mesh.current.position.x = px
    mesh.current.position.z = pz
    mesh.current.rotation.y = THREE.MathUtils.degToRad(rotDeg)
    mesh.current.scale.set(scl, 1, scl)
  })

  // Plan ultra-maillé pour bien voir le relief
  return (
    <mesh ref={mesh} position={[0, y, 0]} castShadow receiveShadow>
      <planeGeometry args={[width, height, 512, 512]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}
