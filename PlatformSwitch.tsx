import React from 'react';
import { usePlatform } from '@/contexts/PlatformContext';
import { PLATFORM_CONFIG, TradingPlatform } from '@/data/constants';
import { Zap, Globe, CheckCircle2 } from 'lucide-react';

const PlatformSwitch: React.FC = () => {
  const { activePlatform, setActivePlatform } = usePlatform();

  const platforms: { id: TradingPlatform; icon: React.ElementType }[] = [
    { id: 'pocket_option', icon: Zap },
    { id: 'quotex', icon: Globe },
  ];

  return (
    <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">Platform Engine</h3>
          <p className="text-[10px] text-gray-500">Select active trading platform — only one engine runs at a time</p>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[9px] font-bold text-emerald-400 uppercase">
            {PLATFORM_CONFIG[activePlatform].shortName} Active
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {platforms.map(({ id, icon: Icon }) => {
          const config = PLATFORM_CONFIG[id];
          const isActive = activePlatform === id;
          const isPO = id === 'pocket_option';

          return (
            <button
              key={id}
              onClick={() => setActivePlatform(id)}
              className={`relative rounded-xl border-2 p-3.5 text-left transition-all duration-300 group ${
                isActive
                  ? isPO
                    ? 'border-amber-500/60 bg-gradient-to-br from-amber-500/15 to-yellow-500/10 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/20'
                    : 'border-cyan-500/60 bg-gradient-to-br from-cyan-500/15 to-blue-500/10 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-500/20'
                  : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
              }`}
            >
              {isActive && (
                <div className="absolute top-2.5 right-2.5">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center shadow-lg ${
                    isPO ? 'bg-amber-500 shadow-amber-500/30' : 'bg-cyan-500 shadow-cyan-500/30'
                  }`}>
                    <CheckCircle2 className="w-4 h-4 text-white" />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 mb-2">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                  isActive
                    ? isPO
                      ? 'bg-amber-500/20 border border-amber-500/30'
                      : 'bg-cyan-500/20 border border-cyan-500/30'
                    : 'bg-white/5 border border-white/10'
                }`}>
                  <Icon className={`w-5 h-5 transition-colors ${
                    isActive
                      ? isPO ? 'text-amber-400' : 'text-cyan-400'
                      : 'text-gray-400'
                  }`} />
                </div>
                <div>
                  <div className={`text-sm font-black transition-colors ${
                    isActive
                      ? isPO ? 'text-amber-400' : 'text-cyan-400'
                      : 'text-white'
                  }`}>
                    {config.name}
                  </div>
                  <div className="text-[9px] text-gray-500 uppercase tracking-wider">
                    ROI {'\u2265'} {config.minROI}%
                  </div>
                </div>
              </div>

              <div className={`text-[10px] mb-2 ${isActive ? (isPO ? 'text-amber-400/80' : 'text-cyan-400/80') : 'text-gray-500'}`}>
                {isPO ? 'Proprietary AI-powered signal engine with customizable expiry' : '2-minute expiry with proprietary dual-mode AI signal logic'}
              </div>

              <div className="flex flex-wrap gap-1">
                {['AI Engine', 'Smart Filter', 'Signal Core'].map((label, i) => (
                  <span
                    key={i}
                    className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${
                      isActive
                        ? isPO
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                        : 'bg-white/5 text-gray-500 border border-white/10'
                    }`}
                  >
                    {label}
                  </span>
                ))}
              </div>

              <div className="mt-2 flex items-center gap-2 text-[9px] text-gray-500">
                <span>Expiry: {config.expiryOptions.join(' / ')}</span>
              </div>

              {isActive && (
                <div className={`mt-2 px-2 py-1 rounded-lg ${
                  isPO ? 'bg-amber-500/20 border border-amber-500/30' : 'bg-cyan-500/20 border border-cyan-500/30'
                }`}>
                  <div className={`text-[9px] font-bold uppercase tracking-wider text-center ${
                    isPO ? 'text-amber-400' : 'text-cyan-400'
                  }`}>
                    Engine Active
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Engine Summary */}
      <div className={`mt-3 px-3 py-2 rounded-xl border text-[10px] ${
        activePlatform === 'pocket_option'
          ? 'border-amber-500/20 bg-amber-500/5 text-gray-400'
          : 'border-cyan-500/20 bg-cyan-500/5 text-gray-400'
      }`}>
        {activePlatform === 'pocket_option' ? (
          <span>
            <span className="text-amber-400 font-bold">Pocket Option Engine:</span> Proprietary AI signal system.
            ROI {'\u2265'} 92%. All OTC + Forex pairs.
            Signals, alerts, and history exclusive to this engine.
          </span>
        ) : (
          <span>
            <span className="text-cyan-400 font-bold">Quotex Engine:</span> Proprietary dual-mode AI signal system.
            2-minute expiry. Non-OTC currency pairs only. ROI {'\u2265'} 90%.
            Fully isolated from Pocket Option engine.
          </span>
        )}
      </div>
    </div>
  );
};

export default PlatformSwitch;
