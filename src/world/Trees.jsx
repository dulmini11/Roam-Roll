import { useMemo } from 'react'
import * as THREE from 'three'
import Instanced from './Instanced'
import { scatter } from './track'

// Low-poly trees: round leafy trees and layered pines, all instanced.
export default function Trees() {
  const { round, pine } = useMemo(() => {
    const all = scatter(260, 7, { roadGap: 9 })
    return {
      round: all.filter((t) => t.r < 0.55),
      pine: all.filter((t) => t.r >= 0.55),
    }
  }, [])

  const g = useMemo(
    () => ({
      trunk: new THREE.CylinderGeometry(0.25, 0.4, 2, 6).translate(0, 1, 0),
      crown: new THREE.IcosahedronGeometry(1.6, 0),
      pineLow: new THREE.ConeGeometry(1.8, 2.4, 7).translate(0, 2.6, 0),
      pineHigh: new THREE.ConeGeometry(1.3, 2, 7).translate(0, 4, 0),
    }),
    []
  )

  const m = useMemo(
    () => ({
      trunk: new THREE.MeshStandardMaterial({ color: '#8a5a3c', flatShading: true }),
      leafA: new THREE.MeshStandardMaterial({ color: '#4f9e4a', flatShading: true }),
      leafB: new THREE.MeshStandardMaterial({ color: '#f0a35e', flatShading: true }),
      pine: new THREE.MeshStandardMaterial({ color: '#2f7f5a', flatShading: true }),
    }),
    []
  )

  // Split round trees into green and autumn-orange groups
  const green = useMemo(() => round.filter((t) => t.s > 0.25), [round])
  const autumn = useMemo(() => round.filter((t) => t.s <= 0.25), [round])

  const scaleOf = (t) => 0.8 + t.s * 0.8

  const placeTrunk = useMemo(
    () => (t, d) => {
      const s = scaleOf(t)
      d.position.set(t.x, 0, t.z)
      d.scale.setScalar(s)
    },
    []
  )
  const placeCrown = useMemo(
    () => (t, d) => {
      const s = scaleOf(t)
      d.position.set(t.x, 2.6 * s, t.z)
      d.rotation.set(t.r * 3, t.s * 6, 0)
      d.scale.set(s, s * 1.1, s)
    },
    []
  )
  const placePine = useMemo(
    () => (t, d) => {
      const s = scaleOf(t)
      d.position.set(t.x, 0, t.z)
      d.rotation.y = t.r * 6
      d.scale.set(s, s * (1 + t.s * 0.4), s)
    },
    []
  )

  return (
    <group>
      <Instanced items={round} geometry={g.trunk} material={m.trunk} place={placeTrunk} />
      <Instanced items={green} geometry={g.crown} material={m.leafA} place={placeCrown} />
      <Instanced items={autumn} geometry={g.crown} material={m.leafB} place={placeCrown} />

      <Instanced items={pine} geometry={g.trunk} material={m.trunk} place={placeTrunk} />
      <Instanced items={pine} geometry={g.pineLow} material={m.pine} place={placePine} />
      <Instanced items={pine} geometry={g.pineHigh} material={m.pine} place={placePine} />
    </group>
  )
}
