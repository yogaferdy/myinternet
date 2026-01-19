
import React from 'react';
import { Map as MapIcon, Network, Database, Settings, HelpCircle } from 'lucide-react';

interface SidebarProps {
  activeTab: 'map' | 'topology' | 'database';
  setActiveTab: (tab: 'map' | 'topology' | 'database') => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const navItems = [
    { id: 'map', icon: <MapIcon size={22} />, label: 'Peta Jaringan' },
    { id: 'topology', icon: <Network size={22} />, label: 'Topologi Tree' },
    { id: 'database', icon: <Database size={22} />, label: 'Data & Aset' },
  ];

  return (
    <aside className="w-20 lg:w-64 bg-slate-900 h-full flex flex-col transition-all duration-300 z-30 border-r border-slate-800 shadow-2xl">
      <div className="p-6 flex items-center justify-center lg:justify-start gap-3 border-b border-slate-800">
        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-600/20">
          <Settings className="text-white animate-spin-slow" />
        </div>
        <div className="hidden lg:block">
          <span className="text-white font-black text-xl tracking-tighter">FTTH <span className="text-indigo-400">OPS</span></span>
        </div>
      </div>

      <nav className="flex-1 mt-6 px-4 space-y-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id as any)}
            className={`w-full flex items-center gap-4 px-4 py-4 rounded-xl transition-all ${
              activeTab === item.id 
                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' 
                : 'text-slate-500 hover:bg-slate-800 hover:text-slate-100'
            }`}
          >
            {item.icon}
            <span className="hidden lg:block font-bold text-sm">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-4 mt-auto border-t border-slate-800">
        <button className="w-full flex items-center gap-4 px-4 py-4 text-slate-500 hover:text-white transition-colors">
          <HelpCircle size={22} />
          <span className="hidden lg:block text-sm font-medium">Bantuan</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
