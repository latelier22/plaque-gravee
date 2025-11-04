// src/pages/Relief.jsx — Planche (bois/métal/verre) + PNG N&B qui CREUSE (displacement négatif)
// UI Leva : taille X/Z, position X/Z, rotation, force, luminosité, contraste, inversion, répétition on/off
// Lumières contrôlables (intensités + azimut/élévation). Ombres activées.

import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Leva, useControls } from 'leva'
import { useEffect, useMemo, useRef, useState } from 'react'

// Option texture bois locale (sinon couleur brune fallback)
const WOOD_DIFFUSE = '/wood.jpg' // mets un fichier dans public/wood.jpg (sinon la plaque sera marron uni)

// ------------- Helpers -------------

/** applique luminosité/contraste/inversion sur un ImageBitmap/HTMLImageElement */
function applyBCIToImage(ctx, w, h, brightness = 0, contrast = 1, invert = false) {
  const imgData = ctx.getImageData(0, 0, w, h)
  const d = imgData.data
  for (let i = 0; i < d.length; i += 4) {
    let v = d[i] / 255 // assume gray
    if (invert) v = 1 - v
    v = (v - 0.5) * contrast + 0.5
    v = v + brightness
    v = Math.min(1, Math.max(0, v))
    const a = d[i + 3] / 255
    const out = Math.round(v * 255)
    d[i] = d[i + 1] = d[i + 2] = out
    d[i + 3] = Math.round(a * 255)
  }
  ctx.putImageData(imgData, 0, 0)
}

/**
 * Construit une height map (THREE.Texture) à partir d'une image
 * - Si tile=true : on utilise repeat/offset (plus rapide)
 * - Si tile=false : on RASTERIZE (scale/position/rotation) dans le canvas pour ne pas répéter
 * planeW/planeH : dimensions de la plaque (3 x 2)
 */
function makeHeightTexture({
  img,
  planeW,
  planeH,
  sizeX,
  sizeZ,
  posX,
  posZ,
  rotationDeg,
  brightness,
  contrast,
  invert,
  tile,
}) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = img.naturalWidth || img.width)
  const h = (canvas.height = img.naturalHeight || img.height)
  const ctx = canvas.getContext('2d')

  if (tile) {
    // Simple : on dessine l’image telle quelle (BCI + invert), la mise à l’échelle/position/rot se fera via repeat/offset/rotation texture
    ctx.drawImage(img, 0, 0, w, h)
    applyBCIToImage(ctx, w, h, brightness, contrast, invert)
    const tex = new THREE.Texture(canvas)
    tex.needsUpdate = true
    tex.colorSpace = THREE.NoColorSpace
    // mapping paramétrable dans le mat :
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.center.set(0.5, 0.5)
    tex.rotation = THREE.MathUtils.degToRad(rotationDeg)

    // plaque 3x2 ⇒ size 1 = pleine plaque
    const repX = 1 / Math.max(sizeX, 0.0001)
    const repZ = 1 / Math.max(sizeZ, 0.0001)
    tex.repeat.set(repX, repZ)

    const ox = (posX + planeW / 2) / planeW * (1 - repX)
    const oz = (posZ + planeH / 2) / planeH * (1 - repZ)
    tex.offset.set(ox, oz)
    return tex
  } else {
    // Pas de répétition : on dessine l’image TRANSFORMÉE dans le canvas pour refléter size/pos/rot
    // On crée un canvas au ratio de la plaque pour un mapping 1:1
    const W = (canvas.width = 1024)
    const H = (canvas.height = Math.round((planeH / planeW) * 1024))
    // fond noir transparent
    ctx.clearRect(0, 0, W, H)

    // Calcul transform : sizeX/Z = 1 recouvre la plaque entière (W x H)
    const targetW = W * sizeX
    const targetH = H * sizeZ
    const cx = W * ((posX + planeW / 2) / planeW) // centre X (0..W)
    const cz = H * ((posZ + planeH / 2) / planeH) // centre Y (0..H)
    const rot = THREE.MathUtils.degToRad(rotationDeg)

    ctx.translate(cx, cz)
    ctx.rotate(rot)
    ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH)
    ctx.setTransform(1, 0, 0, 1, 0, 0) // reset

    applyBCIToImage(ctx, W, H, brightness, contrast, invert)

    const tex = new THREE.Texture(canvas)
    tex.needsUpdate = true
    tex.colorSpace = THREE.NoColorSpace
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    tex.repeat.set(1, 1)
    tex.offset.set(0, 0)
    return tex
  }
}

// ------------- Matériau plaque -------------

function usePlaqueMaterial(materialType, woodTex) {
  return useMemo(() => {
    if (materialType === 'metal') {
      return new THREE.MeshStandardMaterial({
        color: 0xb0b0b0,
        metalness: 1,
        roughness: 0.35,
        envMapIntensity: 1.0,
      })
    }
    if (materialType === 'glass') {
      return new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.05,
        transmission: 0.92,
        thickness: 0.25,
        ior: 1.5,
      })
    }
    // WOOD par défaut
    return new THREE.MeshStandardMaterial({
      map: woodTex ?? null,
      color: woodTex ? 0xffffff : 0x8a5a2b,
      roughness: 0.85,
      metalness: 0.0,
    })
  }, [materialType, woodTex])
}

// ------------- Composants -------------

function Plaque({
  planeW = 3,
  planeH = 2,
  subdivisions = 384,
  heightMap,
  displacementScale,
  material,
}) {
  const mat = useMemo(() => {
    // clone pour ajouter displacement sans casser le material partagé
    const m = material.clone()
    m.displacementMap = heightMap ?? null
    m.displacementScale = heightMap ? -Math.abs(displacementScale) : 0 // négatif → creuser
    m.displacementBias = 0
    return m
  }, [material, heightMap, displacementScale])

  return (
    <mesh rotation-x={-Math.PI / 2} castShadow receiveShadow>
      <planeGeometry args={[planeW, planeH, subdivisions, subdivisions]} />
      <primitive object={mat} attach="material" />
    </mesh>
  )
}

export default function Relief() {
  // ----------- UI Leva -----------
  const {
    materialType,              // bois / métal / verre
    strength,                  // force (profondeur)
    posX, posZ,                // position (mètres)
    sizeX, sizeZ,              // taille (1 = plein format)
    rotation,                  // rotation °

    brightness, contrast,      // image
    invert,                    // inversion N&B
    tile,                      // répétition

    hemiI, dirI, azimuth, elevation, // lumières
  } = useControls('Paramètres', {
    materialType: { value: 'wood', options: { Bois: 'wood', Métal: 'metal', Verre: 'glass' }, label: 'Matériau' },
    strength:     { value: 0.12, min: 0, max: 0.6, step: 0.001, label: 'Force (creusé)' },
    posX:         { value: 0, min: -1.5, max: 1.5, step: 0.001, label: 'Pos X' },
    posZ:         { value: 0, min: -1.0, max: 1.0, step: 0.001, label: 'Pos Z' },
    sizeX:        { value: 1.0, min: 0.2, max: 3.0, step: 0.001, label: 'Taille X' },
    sizeZ:        { value: 1.0, min: 0.2, max: 3.0, step: 0.001, label: 'Taille Z' },
    rotation:     { value: 0, min: -180, max: 180, step: 1, label: 'Rotation (°)' },
    brightness:   { value: 0.0, min: -1.0, max: 1.0, step: 0.01, label: 'Luminosité' },
    contrast:     { value: 1.0, min: 0.0, max: 3.0, step: 0.01, label: 'Contraste' },
    invert:       { value: false, label: 'Inverser N&B' },
    tile:         { value: true, label: 'Répéter' },
    hemiI:        { value: 0.35, min: 0, max: 2, step: 0.01, label: 'Lumière hém.' },
    dirI:         { value: 2.1, min: 0, max: 6, step: 0.05, label: 'Dir. intensité' },
    azimuth:      { value: -45, min: -180, max: 180, step: 1, label: 'Azimut (°)' },
    elevation:    { value: 35, min: 5, max: 85, step: 1, label: 'Élévation (°)' },
  })

  // ----------- Chargement image N&B -----------
  const [fileUrl, setFileUrl] = useState(null)
  const [img, setImg] = useState(null)
  const [heightTex, setHeightTex] = useState(null)

  // uploader
  function onPick(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setFileUrl((old) => {
      if (old && old.startsWith('blob:')) URL.revokeObjectURL(old)
      return URL.createObjectURL(f)
    })
  }

  // charge l'image
  useEffect(() => {
    if (!fileUrl) { setImg(null); return }
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => setImg(image)
    image.onerror = () => setImg(null)
    image.src = fileUrl
    return () => {
      if (fileUrl && fileUrl.startsWith('blob:')) URL.revokeObjectURL(fileUrl)
    }
  }, [fileUrl])

  // (re)génère la height map selon les contrôles
  const PLANE_W = 3, PLANE_H = 2
  useEffect(() => {
    if (!img) { setHeightTex(null); return }
    const tex = makeHeightTexture({
      img,
      planeW: PLANE_W,
      planeH: PLANE_H,
      sizeX,
      sizeZ,
      posX,
      posZ,
      rotationDeg: rotation,
      brightness,
      contrast,
      invert,
      tile,
    })
    // qualité filtres
    if (tile) {
      tex.anisotropy = 4
    } else {
      tex.generateMipmaps = false
      tex.minFilter = THREE.LinearFilter
      tex.magFilter = THREE.LinearFilter
    }
    setHeightTex(tex)
  }, [img, sizeX, sizeZ, posX, posZ, rotation, brightness, contrast, invert, tile])

  // ----------- Texture bois (optionnelle) -----------
  const [woodTex, setWoodTex] = useState(null)
  useEffect(() => {
    const loader = new THREE.TextureLoader()
    loader.load(
      WOOD_DIFFUSE,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping
        tex.repeat.set(2, 1.6)
        setWoodTex(tex)
      },
      undefined,
      () => setWoodTex(null) // fallback couleur si introuvable
    )
  }, [])

  // ----------- Matériau plaque selon choix -----------
  const baseMaterial = usePlaqueMaterial(materialType, woodTex)

  // ----------- Lumières : orienter la directionnelle par azimut/élévation -----------
  const r = 6
  const phi = THREE.MathUtils.degToRad(90 - elevation)
  const theta = THREE.MathUtils.degToRad(azimuth)
  const dirPos = [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)]

  return (
    <>
      <Leva collapsed={false} />

      {/* Uploader */}
      <div style={{position:'fixed', left:16, top:16, zIndex:10, background:'#fff', padding:'8px 10px', borderRadius:8, boxShadow:'0 6px 16px rgba(0,0,0,.15)'}}>
        <div style={{fontSize:12, fontWeight:700, marginBottom:6}}>PNG N&B (fond transparent conseillé)</div>
        <input type="file" accept="image/png,image/*" onChange={onPick} />
        <div style={{fontSize:11, opacity:.7, marginTop:6}}>
          Blanc = haut, noir = bas. On creuse avec “Force”.
        </div>
      </div>

      <Canvas
        style={{ width: '100vw', height: '100vh' }}
        shadows
        camera={{ position: [0.9, 2.0, 2.2], fov: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#f5f5f5']} />

        {/* Lumières */}
        <hemisphereLight intensity={hemiI} groundColor="#777" />
        <directionalLight
          position={dirPos}
          intensity={dirI}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.0002}
          shadow-normalBias={0.02}
        />

        {/* Plaque (displacement négatif avec heightTex) */}
        <Plaque
          planeW={PLANE_W}
          planeH={PLANE_H}
          subdivisions={tile ? 384 : 512}  // un peu plus dense si pas de tiling
          heightMap={heightTex}
          displacementScale={strength}
          material={baseMaterial}
        />

        {/* Sol pour ombres */}
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.11, 0]} receiveShadow>
          <planeGeometry args={[12, 12]} />
          <meshStandardMaterial color="#e6e9ef" roughness={0.95} />
        </mesh>

        <OrbitControls enableDamping />
      </Canvas>
    </>
  )
}
