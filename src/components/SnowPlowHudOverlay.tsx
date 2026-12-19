import { Bell, Coins, RotateCcw, ShoppingBag, Snowflake, Volume2, VolumeX, X } from 'lucide-react';
import { getUpgradeCost, PLOW_UPGRADES, PlowControlActions, PlowHudState } from '../types/app';

interface Props {
  hud: PlowHudState;
  actionsRef: React.MutableRefObject<PlowControlActions | null>;
  muted: boolean;
  onToggleMute: () => void;
  onSwitchToTrain: () => void;
  onPause: () => void;
}

export function SnowPlowHudOverlay({ hud, actionsRef, muted, onToggleMute, onSwitchToTrain, onPause }: Props) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Stats */}
      <div className="flex items-start justify-between gap-3">
        <div
          className="pointer-events-auto flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-slate-600/50 px-4 py-2 text-slate-100 shadow-lg"
          style={{ backgroundColor: 'rgba(15, 24, 38, 0.88)' }}
        >
          <div className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-mono-hud text-lg font-bold text-amber-300">{hud.coins}</span>
          </div>

          <div className="h-5 w-px bg-slate-700/80" />

          <div className="flex flex-col leading-tight">
            <span className="text-[10px] text-slate-400">Score · Best</span>
            <span className="font-mono-hud text-xs font-semibold">
              {hud.score} <span className="text-slate-500">·</span>{' '}
              <span className="text-slate-300">{hud.bestScore}</span>
            </span>
          </div>

          <div className="flex flex-col leading-tight">
            <span className="text-[10px] text-slate-400">Town Cleared</span>
            <div className="flex items-center gap-2">
              <span className="font-mono-hud text-xs font-semibold text-sky-300">
                {Math.round(hud.clearedPct)}%
              </span>
              <div className="w-16 h-1.5 rounded bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.min(1, hud.clearedPct / 100)})` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col leading-tight">
            <span className="text-[10px] text-slate-400">Wave</span>
            <span className="font-mono-hud text-xs font-semibold text-slate-100">{hud.wave}</span>
          </div>
        </div>

        {/* Right Switch & Controls */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            onClick={onSwitchToTrain}
            className="rounded-lg border border-red-400/40 px-3 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/20 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 24, 38, 0.88)' }}
          >
            Train Simulator
          </button>
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="rounded-lg border border-slate-600/50 p-2 text-slate-200 hover:bg-slate-800 cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 24, 38, 0.88)' }}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            className="rounded-lg border border-slate-600/50 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 24, 38, 0.88)' }}
          >
            Menu
          </button>
        </div>
      </div>

      {/* Drift Combo Callout & Wave Banner */}
      <div className="flex flex-col items-center gap-2">
        {hud.waveBannerText && (
          <div
            className="rounded-lg border border-sky-400/60 px-5 py-2 font-display text-xl font-bold text-sky-200 shadow-xl"
            style={{ backgroundColor: 'rgba(15, 24, 38, 0.92)' }}
          >
            {hud.waveBannerText}
          </div>
        )}

        {hud.comboTimerPct > 0 && hud.driftMultiplier >= 2 && (
          <div
            className="flex flex-col items-center rounded-lg border border-amber-400/70 px-4 py-1.5 shadow-lg"
            style={{ backgroundColor: 'rgba(15, 24, 38, 0.9)' }}
          >
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold text-amber-400">
                {hud.driftMultiplier}× {hud.isDrifting ? 'DRIFT!' : 'COMBO'}
              </span>
              <span className="font-mono-hud text-sm font-semibold text-slate-100">
                +{Math.round(hud.driftPointsPending * hud.driftMultiplier)}
              </span>
            </div>
            <div className="w-32 h-1 mt-1 rounded bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-amber-400 origin-left"
                style={{ transform: `scaleX(${hud.comboTimerPct / 100})` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Shop Upgrade Drawer */}
      {hud.shopOpen && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7, 12, 20, 0.65)' }}>
          <div
            className="w-full max-w-lg rounded-xl border border-slate-600/70 p-5 shadow-2xl"
            style={{ backgroundColor: 'rgba(15, 24, 38, 0.97)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-700/80">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-100">Alpine Garage Upgrades</h2>
                <div className="flex items-center gap-1.5 text-xs text-amber-300 mt-0.5">
                  <Coins className="w-3.5 h-3.5" />
                  <span className="font-mono-hud font-semibold">{hud.coins} coins available</span>
                </div>
              </div>
              <button
                onClick={() => actionsRef.current?.toggleShop()}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-2.5">
              {PLOW_UPGRADES.map((def) => {
                const lvl = hud.upgrades[def.id];
                const isMax = lvl >= def.maxLevel;
                const cost = getUpgradeCost(def, lvl);
                const canAfford = !isMax && hud.coins >= cost;
                return (
                  <div
                    key={def.id}
                    className="flex items-center justify-between gap-4 rounded-lg border border-slate-700/70 px-3.5 py-2.5"
                    style={{ backgroundColor: 'rgba(25, 38, 56, 0.65)' }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">{def.name}</span>
                        <span className="font-mono-hud text-xs text-slate-400">
                          Lv {lvl}/{def.maxLevel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{def.description}</p>
                    </div>
                    <button
                      disabled={!canAfford}
                      onClick={() => actionsRef.current?.buyUpgrade(def.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isMax
                          ? 'bg-slate-800 text-slate-500 cursor-default'
                          : canAfford
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? 'Maxed' : `${cost} Coins`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Compact Dock */}
      <div className="flex justify-center">
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-600/60 px-4 py-2 shadow-xl"
          style={{ backgroundColor: 'rgba(15, 24, 38, 0.9)' }}
        >
          <span className="font-mono-hud text-xs font-semibold text-sky-300 mr-1">
            {hud.speedKmh} km/h
          </span>
          <button
            onClick={() => actionsRef.current?.toggleShop()}
            className="flex items-center gap-1.5 rounded-md bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Shop (U)
          </button>
          <button
            onClick={() => actionsRef.current?.honkHorn()}
            className="flex items-center gap-1 rounded-md border border-slate-600/70 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            Horn (H)
          </button>
          <button
            onClick={() => actionsRef.current?.startNextWave()}
            className="flex items-center gap-1 rounded-md border border-sky-500/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
          >
            <Snowflake className="w-3.5 h-3.5" />
            New Snowfall
          </button>
          <button
            onClick={() => actionsRef.current?.resetTown()}
            aria-label="Reset town"
            className="rounded-md border border-slate-600/70 bg-slate-800 p-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <span className="hidden md:inline text-[11px] text-slate-400 ml-2">
            WASD / Arrows Drive · Space Drift · U Shop · H Horn
          </span>
        </div>
      </div>
    </div>
  );
}
