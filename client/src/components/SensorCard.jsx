import clsx from 'clsx';

export default function SensorCard({ label, value, unit, percent, color = 'green', status, trend, deviceStatus }) {
    const hasValue = value !== null && value !== undefined;
    const pct = Math.min(100, Math.max(0, percent ?? 0));
    const isWarn = status === 'warn';
    const isOffline = deviceStatus === 'offline';

    return (
        <div className={clsx(
            'bg-white/5 border border-white/10 p-6 rounded-2xl flex flex-col items-center justify-center gap-4 transition-all duration-300',
            'hover:bg-white/10 hover:border-white/20',
            isWarn && 'border-orange-500/50 bg-orange-500/10',
            isOffline && 'opacity-40 grayscale pointer-events-none'
        )}>
            {hasValue && trend !== undefined && (
                <span className={clsx('text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 mb-1',
                    trend >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
          {trend >= 0 ? '▲' : '▼'} {Math.abs(trend).toFixed(1)}
        </span>
            )}

            <div className="text-center">
                <p className="text-sm uppercase tracking-[0.2em] text-white font-bold mb-3">
                    {label}
                </p>

                <div className="flex flex-col items-center justify-center">
            <span className="text-5xl font-extrabold text-white tabular-nums leading-none">
              {hasValue ? value : '—'}
            </span>
                    <span className="text-xs font-bold text-white/40 uppercase mt-3 tracking-widest">
              {unit}
            </span>
                </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden mt-2">
                <div
                    className={clsx(
                        'h-full rounded-full transition-all duration-1000',
                        !hasValue ? 'bg-transparent' :
                            isWarn ? 'bg-orange-400' : {
                                'bg-teal-400': color === 'teal',
                                'bg-yellow-400': color === 'yellow',
                                'bg-amber-600': color === 'brown',
                                'bg-blue-500': color === 'blue',
                                'bg-emerald-400': color === 'green',
                            }
                    )}
                    style={{ width: `${pct}%` }}
                />
            </div>
            {isOffline && (
                <span className="text-[8px] font-black uppercase tracking-widest text-white/20 mt-2">
            Offline
          </span>
            )}
        </div>
    );
}