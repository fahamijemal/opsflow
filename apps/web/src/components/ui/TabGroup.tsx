'use client';

type TabItem = {
  id: string;
  label: string;
};

type Props = {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
};

export function TabGroup({ tabs, activeId, onChange, className = '' }: Props) {
  return (
    <div
      role="tablist"
      className={`flex flex-wrap gap-1 border-b border-opsflow-border ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={
              active
                ? '-mb-px border-b-2 border-opsflow-sidebar-accent px-3 py-2 text-sm font-semibold text-opsflow-text-primary'
                : '-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-opsflow-text-secondary hover:text-opsflow-text-primary'
            }
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
