
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Map as MapIcon, 
  Network, 
  Plus, 
  Settings, 
  Database, 
  Users, 
  Activity, 
  Trash2,
  Maximize2,
  Palette,
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import MapView from './components/MapView';
import TopologyView from './components/TopologyView';
import { AppState, OLT, ODC, ODP, Customer, TopologyColors } from './types';

// NOTE: Replace with your actual Client ID from Google Cloud Console
const CLIENT_ID = 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
const SCOPES = 'https://www.googleapis.com/auth/drive.file';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'map' | 'topology' | 'database'>('map');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'connecting' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSynced, setLastSynced] = useState<string | null>(localStorage.getItem('last_cloud_sync'));
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  
  const tokenClientRef = useRef<any>(null);

  const [appState, setAppState] = useState<AppState>(() => {
    const saved = localStorage.getItem('fiber_app_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!parsed.topologyColors) {
        parsed.topologyColors = {
          olt_odc: '#00ffff',
          odc_odp: '#ff00ff',
          odp_cust: '#ffff00'
        };
      }
      return parsed;
    }
    return {
      olts: [],
      odcs: [],
      odps: [],
      customers: [],
      topologyColors: {
        olt_odc: '#00ffff',
        odc_odp: '#ff00ff',
        odp_cust: '#ffff00'
      }
    };
  });

  // Initialize Google SDKs
  useEffect(() => {
    const initGoogle = () => {
      // @ts-ignore
      if (window.google) {
        // @ts-ignore
        tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: (response: any) => {
            if (response.access_token) {
              setGoogleToken(response.access_token);
              performDriveSync(response.access_token);
            }
          },
        });
      }
    };

    // Load GAPI
    // @ts-ignore
    window.gapi?.load('client', async () => {
      // @ts-ignore
      await window.gapi.client.init({});
      // @ts-ignore
      await window.gapi.client.load('drive', 'v3');
      initGoogle();
    });
  }, []);

  const performDriveSync = async (token: string) => {
    setSyncStatus('syncing');
    try {
      // @ts-ignore
      const gapi = window.gapi;
      gapi.client.setToken({ access_token: token });

      // 1. Search for existing backup file
      const response = await gapi.client.drive.files.list({
        q: "name = 'FTTH_Network_Backup.json' and trashed = false",
        fields: 'files(id, name)',
      });

      const files = response.result.files;
      const fileContent = JSON.stringify(appState, null, 2);
      const metadata = {
        name: 'FTTH_Network_Backup.json',
        mimeType: 'application/json',
      };

      if (files && files.length > 0) {
        // Update existing
        const fileId = files[0].id;
        await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: fileContent,
        });
      } else {
        // Create new
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', new Blob([fileContent], { type: 'application/json' }));

        await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
      }

      const now = new Date().toLocaleString();
      setLastSynced(now);
      localStorage.setItem('last_cloud_sync', now);
      setSyncStatus('synced');
      setTimeout(() => setSyncStatus('idle'), 3000);
    } catch (error) {
      console.error('Cloud sync error:', error);
      setSyncStatus('error');
    }
  };

  const handleCloudSync = () => {
    if (!googleToken) {
      setSyncStatus('connecting');
      tokenClientRef.current?.requestAccessToken({ prompt: 'consent' });
    } else {
      performDriveSync(googleToken);
    }
  };

  useEffect(() => {
    localStorage.setItem('fiber_app_state', JSON.stringify(appState));
  }, [appState]);

  const handleUpdateTopologyColors = (colors: TopologyColors) => {
    setAppState(prev => ({ ...prev, topologyColors: colors }));
  };

  const handleAddOLT = useCallback((data: Omit<OLT, 'id' | 'type' | 'slots'>) => {
    const nextId = `OLT-${String(appState.olts.length + 1).padStart(3, '0')}`;
    const newOLT: OLT = {
      ...data,
      id: nextId,
      type: 'OLT',
      slots: new Array(data.qtySlot).fill(false)
    };
    setAppState(prev => ({ ...prev, olts: [...prev.olts, newOLT] }));
  }, [appState.olts.length]);

  const handleUpdateOLT = useCallback((id: string, data: Partial<OLT>) => {
    setAppState(prev => ({
      ...prev,
      olts: prev.olts.map(o => o.id === id ? { ...o, ...data } : o)
    }));
  }, []);

  const handleAddODC = useCallback((data: Omit<ODC, 'id' | 'type' | 'slots'>) => {
    const nextId = `ODC-${String(appState.odcs.length + 1).padStart(3, '0')}`;
    const newODC: ODC = {
      ...data,
      id: nextId,
      type: 'ODC',
      slots: new Array(data.qtySlot).fill(false)
    };
    setAppState(prev => ({ ...prev, odcs: [...prev.odcs, newODC] }));
  }, [appState.odcs.length]);

  const handleUpdateODC = useCallback((id: string, data: Partial<ODC>) => {
    setAppState(prev => ({
      ...prev,
      odcs: prev.odcs.map(o => o.id === id ? { ...o, ...data } : o)
    }));
  }, []);

  const handleAddODP = useCallback((data: Omit<ODP, 'id' | 'type' | 'slots'>) => {
    const nextId = `ODP-${String(appState.odps.length + 1).padStart(3, '0')}`;
    const newODP: ODP = {
      ...data,
      id: nextId,
      type: 'ODP',
      slots: new Array(data.qtySlot).fill(false)
    };
    setAppState(prev => ({ ...prev, odps: [...prev.odps, newODP] }));
  }, [appState.odps.length]);

  const handleUpdateODP = useCallback((id: string, data: Partial<ODP>) => {
    setAppState(prev => ({
      ...prev,
      odps: prev.odps.map(o => o.id === id ? { ...o, ...data } : o)
    }));
  }, []);

  const handleAddCustomer = useCallback((data: Omit<Customer, 'id' | 'type'>) => {
    const nextId = `CUST-${String(appState.customers.length + 1).padStart(3, '0')}`;
    const newCustomer: Customer = {
      ...data,
      id: nextId,
      type: 'CUSTOMER'
    };
    setAppState(prev => ({ ...prev, customers: [...prev.customers, newCustomer] }));
  }, [appState.customers.length]);

  const handleUpdateCustomer = useCallback((id: string, data: Partial<Customer>) => {
    setAppState(prev => ({
      ...prev,
      customers: prev.customers.map(c => c.id === id ? { ...c, ...data } : c)
    }));
  }, []);

  const handleDeleteNode = useCallback((id: string, type: string) => {
    if (!confirm(`Hapus data ${id}? Tindakan ini tidak bisa dibatalkan.`)) return;
    
    setAppState(prev => {
      const newState = { ...prev };
      if (type === 'OLT') newState.olts = prev.olts.filter(n => n.id !== id);
      if (type === 'ODC') newState.odcs = prev.odcs.filter(n => n.id !== id);
      if (type === 'ODP') newState.odps = prev.odps.filter(n => n.id !== id);
      if (type === 'CUSTOMER') newState.customers = prev.customers.filter(n => n.id !== id);
      return newState;
    });
  }, []);

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 relative flex flex-col min-w-0">
        <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 z-20">
          <div className="flex items-center gap-3">
            <Activity className="text-indigo-400" />
            <h1 className="text-xl font-bold text-white">FiberOptic Management <span className="text-xs font-normal text-slate-400">Gondanglegi Tech</span></h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-end">
               <button 
                onClick={handleCloudSync}
                disabled={syncStatus === 'syncing'}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-lg ${
                  syncStatus === 'synced' ? 'bg-emerald-600 text-white' : 
                  syncStatus === 'error' ? 'bg-rose-600 text-white' :
                  'bg-indigo-600 hover:bg-indigo-700 text-white'
                }`}
              >
                {syncStatus === 'idle' && <Cloud size={16} />}
                {syncStatus === 'connecting' && <RefreshCw size={16} className="animate-spin" />}
                {syncStatus === 'syncing' && <RefreshCw size={16} className="animate-spin" />}
                {syncStatus === 'synced' && <CheckCircle2 size={16} />}
                {syncStatus === 'error' && <CloudOff size={16} />}
                {syncStatus === 'idle' ? 'Sync GDrive' : 
                 syncStatus === 'synced' ? 'Backup Sukses' : 
                 syncStatus === 'error' ? 'Sync Gagal' : 'Syncing...'}
              </button>
              {lastSynced && (
                <span className="text-[9px] text-slate-500 mt-1 uppercase font-bold tracking-tighter">Last Sync: {lastSynced}</span>
              )}
            </div>
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700 cursor-pointer hover:bg-slate-700 transition-colors">
              <Settings size={20} className="text-slate-400" />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-hidden relative">
          {activeTab === 'map' && (
            <MapView 
              appState={appState} 
              onAddOLT={handleAddOLT}
              onUpdateOLT={handleUpdateOLT}
              onAddODC={handleAddODC}
              onUpdateODC={handleUpdateODC}
              onAddODP={handleAddODP}
              onUpdateODP={handleUpdateODP}
              onAddCustomer={handleAddCustomer}
              onUpdateCustomer={handleUpdateCustomer}
              onDeleteNode={handleDeleteNode}
              onUpdateTopologyColors={handleUpdateTopologyColors}
            />
          )}
          {activeTab === 'topology' && (
            <TopologyView appState={appState} />
          )}
          {activeTab === 'database' && (
            <div className="p-8 h-full overflow-y-auto bg-slate-950">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-white">Network Inventory</h2>
                <div className="flex items-center gap-4 bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <Palette size={18} className="text-indigo-400" />
                  <div className="flex gap-3">
                    <ColorPicker label="OLT-ODC" color={appState.topologyColors.olt_odc} onChange={(c) => handleUpdateTopologyColors({...appState.topologyColors, olt_odc: c})} />
                    <ColorPicker label="ODC-ODP" color={appState.topologyColors.odc_odp} onChange={(c) => handleUpdateTopologyColors({...appState.topologyColors, odc_odp: c})} />
                    <ColorPicker label="ODP-CUST" color={appState.topologyColors.odp_cust} onChange={(c) => handleUpdateTopologyColors({...appState.topologyColors, odp_cust: c})} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard label="Total OLTs" value={appState.olts.length} icon={<Network />} color="bg-blue-600" />
                <StatCard label="Total ODCs" value={appState.odcs.length} icon={<Maximize2 />} color="bg-purple-600" />
                <StatCard label="Total ODPs" value={appState.odps.length} icon={<Plus />} color="bg-green-600" />
                <StatCard label="Total Customers" value={appState.customers.length} icon={<Users />} color="bg-orange-600" />
              </div>
              
              <div className="mt-12 bg-slate-900 rounded-xl border border-slate-800 shadow-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-800 border-b border-slate-700">
                    <tr>
                      <th className="px-6 py-4 text-sm font-semibold text-slate-300">ID</th>
                      <th className="px-6 py-4 text-sm font-semibold text-slate-300">Tipe</th>
                      <th className="px-6 py-4 text-sm font-semibold text-slate-300">Kapasitas</th>
                      <th className="px-6 py-4 text-sm font-semibold text-slate-300">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {[...appState.olts, ...appState.odcs, ...appState.odps].map(o => (
                      <tr key={o.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="px-6 py-4 font-mono text-sm text-red-500 font-bold">{o.id}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-[10px] font-bold ${
                            o.type === 'OLT' ? 'bg-blue-900/50 text-blue-400' : 
                            o.type === 'ODC' ? 'bg-purple-900/50 text-purple-400' : 'bg-green-900/50 text-green-400'
                          }`}>
                            {o.type}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-400">{(o as any).qtySlot} Port</td>
                        <td className="px-6 py-4">
                          <button onClick={() => handleDeleteNode(o.id, o.type)} className="p-2 text-slate-500 hover:text-red-500 transition-colors">
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

const ColorPicker = ({ label, color, onChange }: { label: string, color: string, onChange: (c: string) => void }) => (
  <div className="flex flex-col items-center">
    <span className="text-[8px] text-slate-500 font-bold uppercase mb-1">{label}</span>
    <input 
      type="color" 
      value={color} 
      onChange={(e) => onChange(e.target.value)} 
      className="w-6 h-6 bg-transparent border-none cursor-pointer rounded overflow-hidden" 
    />
  </div>
);

const StatCard = ({ label, value, icon, color }: { label: string, value: number, icon: React.ReactNode, color: string }) => (
  <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-lg flex items-center gap-4">
    <div className={`w-12 h-12 rounded-lg ${color} text-white flex items-center justify-center shadow-lg shadow-${color}/20`}>
      {icon}
    </div>
    <div>
      <p className="text-slate-400 text-sm font-medium">{label}</p>
      <p className="text-2xl font-bold text-white">{value}</p>
    </div>
  </div>
);

export default App;
