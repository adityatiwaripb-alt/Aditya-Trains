import { useState } from 'react';
import {
  Bell,
  Camera,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Lightbulb,
  Lock,
  Megaphone,
  OctagonAlert,
  RotateCcw,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TrainCameraMode, TrainControlActions, TrainHudState } from '../types/app';

interface Props {
  hud: TrainHudState;
  actionsRef: React.MutableRefObject<TrainControlActions | null>;
  muted: boolean;
  onToggleMute: () => void;
  onSwitchToPlow: () => void;
  onPause: () => void;
}

const CAM_LABELS: { id: TrainCameraMode; label: string }[] = [
  { id: 'cab', label: 'Cab' },
  { id: 'exterior', label: 'Exterior' },
  { id: 'passenger', label: 'Passenger' },
  { id: 'walk', label: 'Walk' },
];

export function TrainHudOverlay({ hud, actionsRef, muted, onToggleMute, onSwitchToPlow, onPause }: Props) {
  const [dockOpen, setDockOpen] = useState(true);

  const signalColor =
    hud.signalAspect === 'green'
      ? 'text-emerald-400'
      : hud.signalAspect === 'yellow'
      ? 'text-amber-400'
      : 'text-red-400';

  const revLabel = hud.reverser === 1 ? 'FWD' : hud.reverser === -1 ? 'REV' : 'N';
  const hlLabel = hud.headlights === 2 ? 'HIGH' : hud.headlights === 1 ? 'LOW' : 'OFF';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Bar — Compact & Low Occlusion */}
      <div className="flex items-start justify-between gap-3">
        {/* Cab Telemetry Strip (Left) */}
        <div
          className="pointer-events-auto flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-slate-700/70 px-4 py-2 text-slate-100 shadow-lg"
          style={{ backgroundColor: 'rgba(11, 17, 23, 0.88)' }}
        >
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-hud text-2xl font-bold leading-none text-amber-400">
              {Math.abs(hud.speedKmh).toFixed(0)}
            </span>
            <span className="text-[11px] font-medium text-slate-400">km/h</span>
          </div>

          <div className="h-5 w-px bg-slate-700/80" />

          <div className="flex flex-col leading-tight">
            <span className="text-[10px] text-slate-400">Accel</span>
            <span className="font-mono-hud text-xs font-semibold text-slate-100">
              {hud.accelerationMs2 >= 0 ? '+' : ''}
              {hud.accelerationMs2.toFixed(2)} m/s²
            </span>
          </div>

          <div className="flex flex-col leading-tight">
            <span className="text-[10px] text-slate-400">Brake Pipe</span>
            <span
              className={`font-mono-hud text-xs font-semibold ${
                hud.bpPressure >= 4.6 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {hud.bpPressure.toFixed(1)} kg/cm²
            </span>
          </div>

          <div className="flex flex-col leading-tight">
            <span className="text-[10px] text-slate-400">Main Res</span>
            <span className="font-mono-hud text-xs font-semibold text-sky-400">
              {hud.mrPressure.toFixed(1)} kg/cm²
            </span>
          </div>

          <div className="h-5 w-px bg-slate-700/80 hidden sm:block" />

          <div className="hidden sm:flex flex-col leading-tight">
            <span className="text-[10px] text-slate-400">Signal · Next</span>
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <span className={signalColor}>{hud.signalAspect.toUpperCase()}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-200">{hud.nextStationName}</span>
              <span className="font-mono-hud text-slate-400">{Math.round(hud.nextStationDistM)}m</span>
            </div>
          </div>
        </div>

        {/* Right Quick Utility Actions */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            onClick={onSwitchToPlow}
            className="rounded-lg border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 17, 23, 0.88)' }}
          >
            Snow Plow Mode
          </button>
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="rounded-lg border border-slate-700/70 p-2 text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 17, 23, 0.88)' }}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            className="rounded-lg border border-slate-700/70 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 17, 23, 0.88)' }}
          >
            Menu
          </button>
        </div>
      </div>

      {/* Live Bilingual Announcement Banner or Traction Lock Prompt */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        {hud.announcementText && (
          <div
            className="max-w-2xl rounded-lg border border-amber-500/50 px-4 py-2 text-center shadow-lg"
            style={{ backgroundColor: 'rgba(11, 17, 23, 0.92)' }}
          >
            <div className="text-[11px] font-semibold text-amber-400">
              {hud.announcementLang === 'hi' ? 'स्टेशन उद्घोषणा · Hindi' : 'Station Announcement · English'}
            </div>
            <p className="mt-0.5 text-sm text-slate-100 leading-snug">{hud.announcementText}</p>
          </div>
        )}

        {hud.journeyCompleted && (
          <div
            className="pointer-events-auto flex items-center gap-4 rounded-lg border border-emerald-500/60 px-5 py-3 shadow-xl"
            style={{ backgroundColor: 'rgba(11, 17, 23, 0.94)' }}
          >
            <div>
              <div className="font-display text-xl font-bold tracking-wide text-emerald-400">
                Arrived at New Delhi (NDLS)
              </div>
              <div className="text-xs text-slate-300">
                Doors open on Platform 1 · Journey complete
              </div>
            </div>
            <button
              onClick={() => actionsRef.current?.resetJourney()}
              className="rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
            >
              Drive Again
            </button>
          </div>
        )}
      </div>

      {/* Unified Collapsible Bottom Cab Control Dock */}
      <div className="flex flex-col items-center w-full">
        {/* Traction Lock / Camera Hint Pill Strip attached directly to dock top */}
        <div className="flex items-center gap-2 mb-1.5">
          {hud.tractionLock && (
            <button
              onClick={() => {
                if (hud.doorsOpen) actionsRef.current?.toggleDoors();
                else if (hud.brake > 4 || hud.bpPressure < 4.55) actionsRef.current?.releaseBrakes();
                else if (hud.reverser === 0) actionsRef.current?.cycleReverser(1);
              }}
              className="pointer-events-auto flex items-center gap-1.5 rounded-md border border-red-500/60 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/20 cursor-pointer"
              style={{ backgroundColor: 'rgba(30, 12, 14, 0.92)' }}
            >
              <Lock className="w-3.5 h-3.5 text-red-400" />
              <span>Traction Locked · {hud.tractionLockReason}</span>
            </button>
          )}
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto flex items-center gap-1 rounded-md border border-slate-700/80 px-3 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 17, 23, 0.88)' }}
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
          </button>
        </div>

        {dockOpen && (
          <div
            className="pointer-events-auto w-full max-w-[980px] rounded-xl border border-slate-700/80 px-4 py-3 shadow-2xl"
            style={{ backgroundColor: 'rgba(11, 17, 23, 0.92)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Throttle & Brake Sliders */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex flex-col w-32 sm:w-36">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-semibold text-amber-400">Throttle (W/S)</span>
                    <span className="font-mono-hud text-slate-200">{Math.round(hud.throttle)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={hud.throttle}
                    onChange={(e) => actionsRef.current?.setThrottle(Number(e.target.value))}
                    className="cab-slider cab-slider-throttle w-full"
                  />
                </div>

                <div className="flex flex-col w-32 sm:w-36">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-semibold text-red-400">Brake (A/D)</span>
                    <span className="font-mono-hud text-slate-200">{Math.round(hud.brake)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={hud.brake}
                    onChange={(e) => actionsRef.current?.setBrake(Number(e.target.value))}
                    className="cab-slider cab-slider-brake w-full"
                  />
                </div>

                <button
                  onClick={() => actionsRef.current?.releaseBrakes()}
                  className="flex items-center gap-1 rounded-md border border-emerald-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/15 cursor-pointer whitespace-nowrap"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Release
                </button>
              </div>

              {/* Locomotive Control Switches */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => actionsRef.current?.cycleReverser(1)}
                  className="rounded-md border border-slate-600/70 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                >
                  Rev: <span className="font-mono-hud text-amber-400">{revLabel}</span>
                </button>

                <button
                  onPointerDown={() => actionsRef.current?.triggerHorn('low', true)}
                  onPointerUp={() => actionsRef.current?.triggerHorn('low', false)}
                  onPointerLeave={() => actionsRef.current?.triggerHorn('low', false)}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    hud.activeHorn === 'low'
                      ? 'border-amber-400 bg-amber-500/30 text-amber-200'
                      : 'border-slate-600/70 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  LT Horn (H)
                </button>

                <button
                  onPointerDown={() => actionsRef.current?.triggerHorn('high', true)}
                  onPointerUp={() => actionsRef.current?.triggerHorn('high', false)}
                  onPointerLeave={() => actionsRef.current?.triggerHorn('high', false)}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    hud.activeHorn === 'high'
                      ? 'border-amber-400 bg-amber-500/30 text-amber-200'
                      : 'border-slate-600/70 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  HT Horn (J)
                </button>

                <button
                  onClick={() => actionsRef.current?.setHeadlights(((hud.headlights + 1) % 3) as 0 | 1 | 2)}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    hud.headlights > 0
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : 'border-slate-600/70 bg-slate-800/80 text-slate-300'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Beam: {hlLabel}
                </button>

                <button
                  onClick={() => actionsRef.current?.cycleMarkerLights()}
                  className="rounded-md border border-slate-600/70 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                >
                  Marker: <span className="uppercase">{hud.markerLights}</span>
                </button>

                <button
                  onClick={() => actionsRef.current?.toggleEmergencyFlasher()}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    hud.emergencyFlasher
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                      : 'border-slate-600/70 bg-slate-800/80 text-slate-300'
                  }`}
                >
                  <OctagonAlert className="w-3.5 h-3.5" />
                  Flasher
                </button>

                <button
                  onClick={() => actionsRef.current?.toggleDoors()}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    hud.doorsOpen
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-slate-600/70 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  {hud.doorsOpen ? 'Close Doors (O)' : 'Open Doors (O)'}
                </button>

                <button
                  onClick={() => actionsRef.current?.triggerAnnouncement('both')}
                  className="flex items-center gap-1 rounded-md border border-slate-600/70 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="w-3.5 h-3.5 text-amber-400" />
                  HI/EN
                </button>

                <button
                  onClick={() => actionsRef.current?.resetJourney()}
                  aria-label="Reset journey"
                  className="rounded-md border border-slate-600/70 bg-slate-800/80 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Camera View Selector Row */}
            <div className="mt-2.5 pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1">
                <Camera className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {CAM_LABELS.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => actionsRef.current?.cycleCamera(cam.id)}
                    className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      hud.cameraMode === cam.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
              <div className="text-slate-400">
                W/S Throttle · A/D Brakes · R Reverser · H/J Horn · C Camera · Drag to look · Space E-Stop
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
