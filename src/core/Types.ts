import * as THREE from 'three';

export type SceneId = 'orphanage' | 'cathedral' | 'shenlong';
export type DeityId = 'dragon' | 'phoenix' | 'griffin';

export interface Attributes {
  offence: number;
  magic: number;
  defence: number;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  shards: number;
  elixirs: number;
  blessed: boolean;
}

export interface MissionStep {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  completed: boolean;
}

export interface DialogueChoice {
  label: string;
  nextId: string | null;
  onSelect?: () => void;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  speakerColor?: string;
  text: string;
  nextId?: string | null;
  choices?: DialogueChoice[];
  onEnter?: () => void;
  onExit?: () => void;
}

export interface Interactable {
  id: string;
  label: string;
  promptKey?: string;
  position: THREE.Vector3;
  radius: number;
  enabled: boolean;
  onInteract: () => void;
  mesh?: THREE.Object3D;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TriggerZone {
  id: string;
  position: THREE.Vector3;
  radius: number;
  once: boolean;
  triggered: boolean;
  enabled: boolean;
  onEnter: () => void;
}

export type PlayerAnimState =
  | 'Idle'
  | 'Walk'
  | 'Run'
  | 'Jump'
  | 'Attack_Slash1'
  | 'Attack_Slash2'
  | 'Magic_Cast'
  | 'Guard_Block'
  | 'Hit_Recoil';
