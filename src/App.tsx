import { useEffect, useRef, useState } from 'react';
import { TrainSimulatorView } from './components/TrainSimulatorView';
import { TrainHudOverlay } from './components/TrainHudOverlay';
import { SnowPlowGameView } from './components/SnowPlowGameView';
import { SnowPlowHudOverlay } from './components/SnowPlowHudOverlay';
import {
  AppPhase,
  GameMode,
  PlowControlActions,
  PlowHudState,
  TrainControlActions,
  TrainHudState,
} from './types/app';

const INITIAL_TRAIN_HUD: TrainHudState = {
  speedKmh: 0,
  accelerationMs2: 0,
  throttle: 0,
  brake: 45,
  reverser: 1,
  bpPressure: 3.1,
  mrPressure: 9.0,
  tractionLock: true,
  tractionLockReason: 'Release air brakes (A) to build BP > 4.6',
  headlights: 1,
  markerLights: 'white',
  emergencyFlasher: false,
  doorsOpen: false,
  cameraMode: 'exterior',
  distanceM: 0,
  nextStationName: 'New Delhi (NDLS)',
  nextStationDistM: 780,
  signalAspect: 'green',
  announcementText: '',
  announcementLang: null,
  activeHorn: null,
  atStation: true,
  stationName: 'Chandigarh Jn (CDG)',
  journeyCompleted: false,
};

const INITIAL_PLOW_HUD: PlowHudState = {
  coins: 0,
  score: 0,
  bestScore: 0,
  clearedPct: 0,
  wave: 1,
  speedKmh: 0,
  isDrifting: false,
  driftCombo: 0,
  driftMultiplier: 1,
  comboTimerPct: 0,
  driftPointsPending: 0,
  upgrades: { blade: 0, engine: 0, tires: 0, salt: 0, beacon: 0 },
  shopOpen: false,
  waveBannerText: '',
};

export default function App() {
  const [mode, setMode] = useState<GameMode>('train');
  const [phase, setPhase] = useState<AppPhase>('title');
  const [muted, setMuted] = useState(false);

  const [trainHud, setTrainHud] = useState<TrainHudState>(INITIAL_TRAIN_HUD);
  const [plowHud, setPlowHud] = useState<PlowHudState>(INITIAL_PLOW_HUD);

  const trainActionsRef = useRef<TrainControlActions | null>(null);
  const plowActionsRef = useRef<PlowControlActions | null>(null);

  // Global keyboard shortcuts: Enter/Space on title starts game, Esc toggles pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
      } else if (phase === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const handleSelectMode = (nextMode: GameMode) => {
    setMode(nextMode);
    setPhase('playing');
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Live Isolated 3D WebGL Viewport */}
      {mode === 'train' ? (
        <TrainSimulatorView
          phase={phase}
          muted={muted}
          onHudUpdate={setTrainHud}
          actionsRef={trainActionsRef}
        />
      ) : (
        <SnowPlowGameView
          phase={phase}
          muted={muted}
          onHudUpdate={setPlowHud}
          actionsRef={plowActionsRef}
        />
      )}

      {/* Atmospheric Full-Viewport Title Screen over Live 3D World */}
      {phase === 'title' && (
        <div
          className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10"
          style={{
            background:
              mode === 'train'
                ? 'linear-gradient(105deg, rgba(9, 14, 20, 0.88) 0%, rgba(9, 14, 20, 0.42) 52%, rgba(9, 14, 20, 0.12) 100%)'
                : 'linear-gradient(105deg, rgba(11, 18, 30, 0.88) 0%, rgba(11, 18, 30, 0.4) 54%, rgba(11, 18, 30, 0.14) 100%)',
          }}
        >
          <div className="max-w-lg mt-auto mb-auto">
            {/* Bespoke Inline SVG Title Lockup */}
            {mode === 'train' ? (
              <svg viewBox="0 0 460 118" className="w-full max-w-[440px] h-auto" aria-label="WAP-7 Indian Railways Simulator">
                <rect x="0" y="10" width="54" height="5" fill="#d97706" />
                <text x="66" y="17" fill="#fcd34d" fontFamily="JetBrains Mono, monospace" fontSize="12" fontWeight="700" letterSpacing="2">
                  NORTHERN RAILWAY · 12006
                </text>
                <text x="0" y="72" fill="#f8fafc" fontFamily="Barlow Condensed, sans-serif" fontSize="62" fontWeight="800" letterSpacing="1">
                  WAP-7 EXPRESS
                </text>
                <rect x="0" y="84" width="380" height="4" fill="#b91c1c" />
                <text x="0" y="108" fill="#cbd5e1" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="15" fontWeight="500">
                  Chandigarh Jn — New Delhi · 3D Cab &amp; LHB Coach Simulator
                </text>
              </svg>
            ) : (
              <svg viewBox="0 0 460 118" className="w-full max-w-[440px] h-auto" aria-label="Alpine Plow Cozy Mountain Town">
                <rect x="0" y="10" width="54" height="5" fill="#38bdf8" />
                <text x="66" y="17" fill="#bae6fd" fontFamily="JetBrains Mono, monospace" fontSize="12" fontWeight="700" letterSpacing="2">
                  COZY MOUNTAIN TOWN
                </text>
                <text x="0" y="72" fill="#f8fafc" fontFamily="Barlow Condensed, sans-serif" fontSize="62" fontWeight="800" letterSpacing="1">
                  ALPINE PLOW
                </text>
                <rect x="0" y="84" width="340" height="4" fill="#f59e0b" />
                <text x="0" y="108" fill="#cbd5e1" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="15" fontWeight="500">
                  Isometric Drift Combos · Garage Upgrades · Endless Snow
                </text>
              </svg>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setPhase('playing')}
                className="rounded-lg bg-amber-400 px-7 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer whitespace-nowrap"
              >
                {mode === 'train' ? 'Enter Cab & Drive' : 'Start Plowing'}
              </button>

              <button
                onClick={() => setMode((m) => (m === 'train' ? 'snowplow' : 'train'))}
                className="rounded-lg border border-slate-400/50 px-5 py-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(11, 17, 23, 0.72)' }}
              >
                {mode === 'train' ? 'Switch to Snow Plow' : 'Switch to Train Sim'}
              </button>
            </div>

            <div className="mt-5 text-xs text-slate-300 font-medium">
              {mode === 'train'
                ? 'W/S Throttle · A/D Brakes · R Reverser · H/J Horns · O Doors · C Camera · Space E-Stop'
                : 'WASD / Arrows Drive · Space Handbrake Drift · U Upgrade Shop · H Horn · Esc Pause'}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>Enter or Space to start</span>
            <span>·</span>
            <button
              onClick={() => setMuted((m) => !m)}
              className="underline hover:text-slate-200 cursor-pointer"
            >
              Audio {muted ? 'Off' : 'On'}
            </button>
          </div>
        </div>
      )}

      {/* Active Playing HUD */}
      {phase === 'playing' && mode === 'train' && (
        <TrainHudOverlay
          hud={trainHud}
          actionsRef={trainActionsRef}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onSwitchToPlow={() => handleSelectMode('snowplow')}
          onPause={() => setPhase('paused')}
        />
      )}

      {phase === 'playing' && mode === 'snowplow' && (
        <SnowPlowHudOverlay
          hud={plowHud}
          actionsRef={plowActionsRef}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onSwitchToTrain={() => handleSelectMode('train')}
          onPause={() => setPhase('paused')}
        />
      )}

      {/* Pause / Mode Switch Modal */}
      {phase === 'paused' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8, 12, 18, 0.78)' }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-700 p-6 text-center shadow-2xl"
            style={{ backgroundColor: 'rgba(13, 20, 30, 0.96)' }}
          >
            <h2 className="font-display text-3xl font-bold text-slate-100">Paused</h2>
            <p className="mt-1 text-xs text-slate-400">
              {mode === 'train' ? 'WAP-7 Express · Chandigarh to New Delhi' : 'Alpine Plow · Cozy Mountain Town'}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => setPhase('playing')}
                className="rounded-lg bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                Resume
              </button>
              <button
                onClick={() => {
                  if (mode === 'train') trainActionsRef.current?.resetJourney();
                  else plowActionsRef.current?.resetTown();
                  setPhase('playing');
                }}
                className="rounded-lg border border-slate-600 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Restart
              </button>
              <button
                onClick={() => handleSelectMode(mode === 'train' ? 'snowplow' : 'train')}
                className="rounded-lg border border-slate-600 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Play {mode === 'train' ? 'Alpine Snow Plow' : 'WAP-7 Train Simulator'}
              </button>
              <button
                onClick={() => setPhase('title')}
                className="rounded-lg py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Back to Title
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
