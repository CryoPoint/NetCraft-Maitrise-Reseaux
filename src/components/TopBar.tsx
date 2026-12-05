import React from 'react';

export type AppView = 'sim1' | 'sim2' | 'sim3' | 'levels' | 'progression' | 'reference';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onRunGlobalTest: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  onRunGlobalTest,
}) => {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'sim1', label: 'Simulateur 1' },
    { id: 'sim2', label: 'Simulateur 2' },
    { id: 'sim3', label: 'Simulateur 3' },
    { id: 'levels', label: 'Catalogue' },
    { id: 'progression', label: 'Progression' },
    { id: 'reference', label: 'Référence' },
  ];

  return (
    <header className="border-b border-[#233042] bg-[#0B1118] px-6 py-3.5">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectView('sim1')}
          className="text-left text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 hover:text-sky-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
        >
          NetCraft Studio
        </button>

        <nav aria-label="Navigation principale" className="flex items-center gap-5 overflow-x-auto">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isActive
                    ? 'border-sky-400 text-slate-100'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onRunGlobalTest}
            className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            Tester le réseau
          </button>
        </div>
      </div>
    </header>
  );
};
