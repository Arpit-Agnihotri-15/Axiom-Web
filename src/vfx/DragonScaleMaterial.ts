import * as THREE from 'three';

export interface DragonBossUniforms {
  uTime: { value: number };
  uPowerGlow: { value: number };
  uBlueEnergy: { value: number };
  uHasBaseTex: { value: number };
}

export function createDragonBossMaterial(baseMaterial?: THREE.Material): THREE.MeshStandardMaterial {
  const mat =
    baseMaterial instanceof THREE.MeshStandardMaterial
      ? baseMaterial.clone()
      : new THREE.MeshStandardMaterial();
  mat.color.setHex(0x20232b);
  mat.roughness = 0.38;
  mat.metalness = 0.28;
  mat.envMapIntensity = 1.25;

  const uniforms: DragonBossUniforms = {
    uTime: { value: 0 },
    uPowerGlow: { value: 0.16 },
    uBlueEnergy: { value: 0.08 },
    uHasBaseTex: { value: 0.0 },
  };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPowerGlow = uniforms.uPowerGlow;
    shader.uniforms.uBlueEnergy = uniforms.uBlueEnergy;
    shader.uniforms.uHasBaseTex = uniforms.uHasBaseTex;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDragonLocalPos;
        varying vec3 vDragonWorldPos;
        varying vec3 vDragonWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vDragonLocalPos = position;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 dWp = modelMatrix * vec4(transformed, 1.0);
        vDragonWorldPos = dWp.xyz;
        vDragonWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uPowerGlow;
        uniform float uBlueEnergy;
        uniform float uHasBaseTex;
        varying vec3 vDragonLocalPos;
        varying vec3 vDragonWorldPos;
        varying vec3 vDragonWorldNormal;

        float scalePattern(vec3 p) {
          vec3 q = p * 42.0;
          float s1 = sin(q.x * 1.4 + sin(q.y * 2.0)) * cos(q.z * 1.5);
          float s2 = sin(q.y * 2.2 - q.z * 1.7);
          return smoothstep(0.68, 0.98, abs(s1 * s2));
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uHasBaseTex < 0.5) {
          float ridge = smoothstep(0.15, 0.85, abs(sin(vDragonLocalPos.x * 38.0) * cos(vDragonLocalPos.y * 38.0 + vDragonLocalPos.z * 28.0)));
          vec3 obsidian = vec3(0.06, 0.065, 0.09);
          vec3 darkBronze = vec3(0.26, 0.14, 0.09);
          diffuseColor.rgb = mix(obsidian, darkBronze, ridge * 0.45);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 viewDirW = normalize(cameraPosition - vDragonWorldPos);
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(vDragonWorldNormal), viewDirW)), 0.0, 1.0), 2.8);
        float pulseWave = 0.5 + 0.5 * sin(vDragonLocalPos.y * 8.0 + vDragonLocalPos.z * 6.0 - uTime * 4.5);
        float veins = scalePattern(vDragonLocalPos);

        vec3 crimsonFlame = vec3(1.5, 0.20, 0.04);
        vec3 arcaneBlue = vec3(0.12, 0.65, 1.85);

        float veinIntensity = veins * (0.25 + 0.75 * pulseWave) * uPowerGlow;
        float rimIntensity = fresnel * (0.30 + 1.25 * uPowerGlow);

        vec3 scaleGlow = mix(crimsonFlame, arcaneBlue, clamp(uBlueEnergy * 0.75 + fresnel * uBlueEnergy * 0.5, 0.0, 1.0));
        totalEmissiveRadiance += scaleGlow * (veinIntensity * 1.2 + rimIntensity * 0.75);`
      );
  };

  mat.userData.bossUniforms = uniforms;
  return mat;
}
