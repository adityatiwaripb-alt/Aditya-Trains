export type GameMode = 'train' | 'snowplow';
export type AppPhase = 'title' | 'playing' | 'paused';

export type TrainCameraMode = 'cab' | 'exterior' | 'passenger' | 'walk';
export type ReverserState = -1 | 0 | 1; // -1 Reverse, 0 Neutral, 1 Forward
export type HeadlightState = 0 | 1 | 2; // 0 Off, 1 Low, 2 High
export type MarkerLightState = 'off' | 'white' | 'red';
export type SignalAspect = 'green' | 'yellow' | 'red';

export interface TrainHudState {
  speedKmh: number;
  accelerationMs2: number;
  throttle: number; // 0..100
  brake: number; // 0..100
  reverser: ReverserState;
  bpPressure: number; // Brake pipe pressure kg/cm^2 (0..5.0)
  mrPressure: number; // Main reservoir pressure kg/cm^2 (6.0..9.5)
  tractionLock: boolean;
  tractionLockReason: string;
  headlights: HeadlightState;
  markerLights: MarkerLightState;
  emergencyFlasher: boolean;
  doorsOpen: boolean;
  cameraMode: TrainCameraMode;
  distanceM: number;
  nextStationName: string;
  nextStationDistM: number;
  signalAspect: SignalAspect;
  announcementText: string;
  announcementLang: 'hi' | 'en' | null;
  activeHorn: 'low' | 'high' | null;
  atStation: boolean;
  stationName: string;
  journeyCompleted: boolean;
}

export interface TrainControlActions {
  setThrottle: (val: number) => void;
  setBrake: (val: number) => void;
  releaseBrakes: () => void;
  emergencyStop: () => void;
  cycleReverser: (dir?: 1 | -1) => void;
  setHeadlights: (mode: HeadlightState) => void;
  cycleMarkerLights: () => void;
  toggleEmergencyFlasher: () => void;
  toggleDoors: () => void;
  cycleCamera: (mode?: TrainCameraMode) => void;
  triggerHorn: (type: 'low' | 'high', active: boolean) => void;
  triggerAnnouncement: (lang?: 'both' | 'hi' | 'en') => void;
  resetJourney: () => void;
}

export type PlowUpgradeId = 'blade' | 'engine' | 'tires' | 'salt' | 'beacon';

export interface PlowUpgradeLevels {
  blade: number;
  engine: number;
  tires: number;
  salt: number;
  beacon: number;
}

export interface PlowUpgradeDef {
  id: PlowUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costMult: number;
  maxLevel: number;
}

export const PLOW_UPGRADES: PlowUpgradeDef[] = [
  {
    id: 'blade',
    name: 'Wide V-Blade',
    description: 'Expands plow clearing width and steel wing span',
    baseCost: 60,
    costMult: 1.65,
    maxLevel: 5,
  },
  {
    id: 'engine',
    name: 'Turbo Diesel',
    description: 'Boosts top driving speed and uphill torque',
    baseCost: 75,
    costMult: 1.7,
    maxLevel: 5,
  },
  {
    id: 'tires',
    name: 'Snow-Chain Tires',
    description: 'Sharper drift angle control and combo bonus',
    baseCost: 55,
    costMult: 1.6,
    maxLevel: 5,
  },
  {
    id: 'salt',
    name: 'Heated Salt Rig',
    description: 'Bonus coins per cleared patch and rear trail melt',
    baseCost: 90,
    costMult: 1.75,
    maxLevel: 5,
  },
  {
    id: 'beacon',
    name: 'Amber Beacon Pro',
    description: 'Longer drift combo timer and brighter beams',
    baseCost: 50,
    costMult: 1.6,
    maxLevel: 5,
  },
];

export function getUpgradeCost(def: PlowUpgradeDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(def.costMult, currentLevel));
}

export interface PlowHudState {
  coins: number;
  score: number;
  bestScore: number;
  clearedPct: number;
  wave: number;
  speedKmh: number;
  isDrifting: boolean;
  driftCombo: number;
  driftMultiplier: number;
  comboTimerPct: number;
  driftPointsPending: number;
  upgrades: PlowUpgradeLevels;
  shopOpen: boolean;
  waveBannerText: string;
}

export interface PlowControlActions {
  buyUpgrade: (id: PlowUpgradeId) => void;
  toggleShop: () => void;
  honkHorn: () => void;
  startNextWave: () => void;
  resetTown: () => void;
}
