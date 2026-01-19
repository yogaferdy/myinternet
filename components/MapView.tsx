import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import { Plus, X, Server, Box, Home, HardDrive, Trash2, Navigation2, Eye, EyeOff, Palette, Edit3, Map as MapIcon, Layers, Check, RotateCcw } from 'lucide-react';
import { AppState, OLT, ODC, ODP, Customer, TopologyColors } from '../types';

const MAP_LAYERS = {
  street: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  satellite: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
};

const createNodeIcon = (type: string, id: string, availableSlots: number, totalSlots: number) => {
  const isFull = availableSlots === 0;
  const statusColor = isFull ? '#ef4444' : '#22c55e';
  
  let iconHtml = '';
  let color = '#3b82f6';

  switch(type) {
    case 'OLT':
      color = '#3b82f6';
      iconHtml = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="white" stroke-width="2" fill="none"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6" y2="6"/><line x1="6" y1="18" x2="6" y2="18"/></svg>`;
      break;
    case 'ODC':
      color = '#a855f7';
      iconHtml = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="white" stroke-width="2" fill="none"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`;
      break;
    case 'ODP':
      color = '#22c55e';
      iconHtml = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="white" stroke-width="2" fill="none"><path d="M21 8V21H3V8"/><path d="M1 3H23V8H1V3Z"/><path d="M10 12H14"/></svg>`;
      break;
    case 'CUSTOMER':
      color = '#f97316';
      iconHtml = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="white" stroke-width="2" fill="none"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
      break;
  }

  return L.divIcon({
    html: `
      <div class="relative flex flex-col items-center">
        <div style="background-color: ${color}; padding: 4px; border-radius: 8px; border: 2px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.2);">
          ${iconHtml}
        </div>
        ${type !== 'CUSTOMER' ? `
          <div style="
            position: absolute; 
            top: -28px; 
            white-space: nowrap; 
            background: white; 
            border: 1px solid ${statusColor}; 
            border-radius: 4px; 
            padding: 2px 6px; 
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            display: flex;
            flex-direction: column;
            align-items: center;
          ">
            <span style="color: #e11d48; font-weight: 800; font-size: 10px; font-family: 'Inter', sans-serif;">${id}</span>
            <span style="color: ${statusColor}; font-weight: bold; font-size: 9px;">Slot: ${availableSlots}/${totalSlots}</span>
          </div>
        ` : `<div style="position: absolute; top: -20px; color: #e11d48; font-weight: 800; font-size: 10px; background: white; padding: 0 4px; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">${id}</div>`}
      </div>
    `,
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
};

interface MapViewProps {
  appState: AppState;
  onAddOLT: (data: Omit<OLT, 'id' | 'type' | 'slots'>) => void;
  onUpdateOLT: (id: string, data: Partial<OLT>) => void;
  onAddODC: (data: Omit<ODC, 'id' | 'type' | 'slots'>) => void;
  onUpdateODC: (id: string, data: Partial<ODC>) => void;
  onAddODP: (data: Omit<ODP, 'id' | 'type' | 'slots'>) => void;
  onUpdateODP: (id: string, data: Partial<ODP>) => void;
  onAddCustomer: (data: Omit<Customer, 'id' | 'type'>) => void;
  onUpdateCustomer: (id: string, data: Partial<Customer>) => void;
  onDeleteNode: (id: string, type: string) => void;
  onUpdateTopologyColors: (colors: TopologyColors) => void;
}

const LINE_PATTERNS = [
  { label: 'Solid', value: '0' },
  { label: 'Dashed', value: '10, 10' },
  { label: 'Dotted', value: '2, 6' },
  { label: 'Long Dash', value: '20, 10, 5, 10' }
];

const MapView: React.FC<MapViewProps> = ({ 
  appState, 
  onAddOLT, onUpdateOLT,
  onAddODC, onUpdateODC,
  onAddODP, onUpdateODP,
  onAddCustomer, onUpdateCustomer,
  onDeleteNode,
  onUpdateTopologyColors
}) => {
  const [position] = useState<[number, number]>([-8.1751, 112.6373]);
  const [mapStyle, setMapStyle] = useState<keyof typeof MAP_LAYERS>('street');
  const [isAdding, setIsAdding] = useState<'OLT' | 'ODC' | 'ODP' | 'CUSTOMER' | null>(null);
  const [isEditingPath, setIsEditingPath] = useState<{ id: string, type: string, points: [number, number][] } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState<'OLT' | 'ODC' | 'ODP' | 'CUSTOMER' | null>(null);
  const [editingNode, setEditingNode] = useState<any>(null);
  const [lastClickedPos, setLastClickedPos] = useState<[number, number] | null>(null);
  const [selectedParent, setSelectedParent] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [selectedLineColor, setSelectedLineColor] = useState<string>('');
  const [selectedLinePattern, setSelectedLinePattern] = useState<string>('0');
  const [showTopology, setShowTopology] = useState(true);
  const [showColorPanel, setShowColorPanel] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);

  const MapClickHandler = () => {
    useMapEvents({
      click(e) {
        if (isEditingPath) {
          setIsEditingPath(prev => prev ? { ...prev, points: [...prev.points, [e.latlng.lat, e.latlng.lng]] } : null);
        } else if (isAdding) {
          setLastClickedPos([e.latlng.lat, e.latlng.lng]);
          setShowForm(true);
          setFormType(isAdding);
          setEditingNode(null);
          setSelectedLineColor('');
          setSelectedLinePattern('0');
        }
      }
    });
    return null;
  };

  const useGPSLocation = () => {
    navigator.geolocation.getCurrentPosition(
      (pos) => setLastClickedPos([pos.coords.latitude, pos.coords.longitude]),
      (err) => alert("Gagal mengambil GPS: " + err.message),
      { enableHighAccuracy: true }
    );
  };

  const startEdit = (node: any) => {
    setEditingNode(node);
    setFormType(node.type);
    setLastClickedPos([node.lat, node.lng]);
    setSelectedParent(node.parentId || '');
    setSelectedSlot(node.parentSlotIndex ?? 0);
    setSelectedLineColor(node.lineColor || '');
    setSelectedLinePattern(node.lineDashArray || '0');
    setShowForm(true);
  };

  const startPathEdit = (node: any) => {
    setIsEditingPath({
      id: node.id,
      type: node.type,
      points: node.bendPoints || []
    });
  };

  const savePathEdit = () => {
    if (!isEditingPath) return;
    const { id, type, points } = isEditingPath;
    const updateData = { bendPoints: points };
    
    if (type === 'ODC') onUpdateODC(id, updateData);
    else if (type === 'ODP') onUpdateODP(id, updateData);
    else if (type === 'CUSTOMER') onUpdateCustomer(id, updateData);
    
    setIsEditingPath(null);
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    const baseData = {
      label: (data.label || data.customerName) as string,
      lat: lastClickedPos![0],
      lng: lastClickedPos![1],
      qtySlot: Number(data.qtySlot || 0),
      parentId: selectedParent,
      parentSlotIndex: selectedSlot,
      lineColor: selectedLineColor || undefined,
      lineDashArray: selectedLinePattern || undefined,
    };

    if (editingNode) {
      if (formType === 'OLT') onUpdateOLT(editingNode.id, baseData);
      else if (formType === 'ODC') onUpdateODC(editingNode.id, baseData);
      else if (formType === 'ODP') onUpdateODP(editingNode.id, baseData);
      else if (formType === 'CUSTOMER') {
        onUpdateCustomer(editingNode.id, {
          ...baseData,
          customerName: data.customerName as string,
          phoneNumber: data.phoneNumber as string,
          speed: data.speed as string,
          pppoeId: data.pppoeId as string,
          pppoePass: data.pppoePass as string
        });
      }
    } else {
      if (formType === 'OLT') onAddOLT(baseData);
      else if (formType === 'ODC') onAddODC(baseData as any);
      else if (formType === 'ODP') onAddODP(baseData as any);
      else if (formType === 'CUSTOMER') {
        onAddCustomer({
          ...baseData,
          customerName: data.customerName as string,
          phoneNumber: data.phoneNumber as string,
          speed: data.speed as string,
          pppoeId: data.pppoeId as string,
          pppoePass: data.pppoePass as string
        } as any);
      }
    }
    
    setShowForm(false);
    setIsAdding(null);
    setEditingNode(null);
    setSelectedParent('');
    setSelectedSlot(0);
    setSelectedLineColor('');
    setSelectedLinePattern('0');
  };

  const getAvailableSlots = (nodeId: string, type: string, excludeChildId?: string) => {
    let usedIndices: number[] = [];
    let totalSlots = 0;

    if (type === 'OLT') {
      const node = appState.olts.find(n => n.id === nodeId);
      totalSlots = node?.qtySlot || 0;
      usedIndices = appState.odcs
        .filter(n => n.parentId === nodeId && n.id !== excludeChildId)
        .map(n => n.parentSlotIndex || 0);
    } else if (type === 'ODC') {
      const node = appState.odcs.find(n => n.id === nodeId);
      totalSlots = node?.qtySlot || 0;
      usedIndices = appState.odps
        .filter(n => n.parentId === nodeId && n.id !== excludeChildId)
        .map(n => n.parentSlotIndex || 0);
    } else if (type === 'ODP') {
      const node = appState.odps.find(n => n.id === nodeId);
      totalSlots = node?.qtySlot || 0;
      usedIndices = appState.customers
        .filter(n => n.parentId === nodeId && n.id !== excludeChildId)
        .map(n => n.parentSlotIndex || 0);
    }

    return { used: usedIndices.length, total: totalSlots, usedIndices };
  };

  const getPotentialParents = () => {
    if (formType === 'ODC') return appState.olts;
    if (formType === 'ODP') return appState.odcs;
    if (formType === 'CUSTOMER') return appState.odps;
    return [];
  };

  const parents = getPotentialParents();
  const currentParentSlots = selectedParent ? getAvailableSlots(selectedParent, parents[0]?.type || '', editingNode?.id) : null;

  const topologyLines = useMemo(() => {
    const lines: { path: [number, number][], color: string, id: string, dashArray?: string }[] = [];
    const colors = appState.topologyColors;
    
    const buildPath = (child: any, parent: any) => {
      if (!parent) return [];
      const path: [number, number][] = [[child.lat, child.lng]];
      if (child.bendPoints && child.bendPoints.length > 0) {
        path.push(...child.bendPoints);
      }
      path.push([parent.lat, parent.lng]);
      return path;
    };

    appState.odcs.forEach(odc => {
      const parent = appState.olts.find(o => o.id === odc.parentId);
      if (parent) lines.push({ id: `topo-${odc.id}`, path: buildPath(odc, parent), color: odc.lineColor || colors.olt_odc, dashArray: odc.lineDashArray });
    });
    appState.odps.forEach(odp => {
      const parent = appState.odcs.find(o => o.id === odp.parentId);
      if (parent) lines.push({ id: `topo-${odp.id}`, path: buildPath(odp, parent), color: odp.lineColor || colors.odc_odp, dashArray: odp.lineDashArray });
    });
    appState.customers.forEach(cust => {
      const parent = appState.odps.find(o => o.id === cust.parentId);
      if (parent) lines.push({ id: `topo-${cust.id}`, path: buildPath(cust, parent), color: cust.lineColor || colors.odp_cust, dashArray: cust.lineDashArray });
    });

    return lines;
  }, [appState]);

  return (
    <div className="h-full w-full relative">
      <MapContainer center={position} zoom={15} scrollWheelZoom={true} className="z-0 h-full w-full">
        <TileLayer attribution='&copy; OpenStreetMap' url={MAP_LAYERS[mapStyle]} />
        <MapClickHandler />

        {showTopology && topologyLines.map(line => (
          <Polyline 
            key={line.id} 
            positions={line.path} 
            color={line.color} 
            weight={3} 
            dashArray={line.dashArray || "10, 5"} 
            opacity={0.9} 
          />
        ))}

        {isEditingPath && (
          <>
            <Polyline positions={isEditingPath.points} color="#ffffff" weight={2} dashArray="5, 5" />
            {isEditingPath.points.map((p, i) => (
              <CircleMarker key={i} center={p} radius={4} color="#ffffff" fillColor="#4f46e5" fillOpacity={1} />
            ))}
          </>
        )}

        {[...appState.olts, ...appState.odcs, ...appState.odps].map(node => {
          const slots = getAvailableSlots(node.id, node.type);
          return (
            <Marker key={node.id} position={[node.lat, node.lng]} icon={createNodeIcon(node.type, node.id, slots.total - slots.used, slots.total)}>
              <Popup>
                <div className="p-2 min-w-[140px]">
                  <p className="text-red-600 font-bold border-b border-gray-100 mb-1">{node.id}</p>
                  <p className="text-[10px] text-gray-400 mb-2 uppercase">{node.label}</p>
                  <div className="flex flex-col gap-1">
                    <button onClick={() => startEdit(node)} className="flex items-center justify-center gap-1 text-[9px] text-white bg-indigo-600 p-1 rounded hover:bg-indigo-700 transition-colors w-full">
                      <Edit3 size={10} /> Edit Data
                    </button>
                    {node.type !== 'OLT' && (
                      <button onClick={() => startPathEdit(node)} className="flex items-center justify-center gap-1 text-[9px] text-white bg-slate-700 p-1 rounded hover:bg-slate-600 transition-colors w-full">
                        <MapIcon size={10} /> Edit Jalur (Tikukan)
                      </button>
                    )}
                    <button onClick={() => onDeleteNode(node.id, node.type)} className="flex items-center justify-center gap-1 text-[9px] text-white bg-red-600 p-1 rounded hover:bg-red-700 transition-colors w-full">
                      <Trash2 size={10} /> Hapus Perangkat
                    </button>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {appState.customers.map(node => (
          <Marker key={node.id} position={[node.lat, node.lng]} icon={createNodeIcon('CUSTOMER', node.id, 0, 0)}>
            <Popup>
              <div className="p-2 min-w-[140px]">
                <p className="text-red-600 font-bold border-b border-gray-100 mb-1">{node.customerName}</p>
                <p className="text-[10px] text-gray-500 mb-2 uppercase">Slot ID: {node.parentSlotIndex !== undefined ? node.parentSlotIndex + 1 : '-'}</p>
                <div className="flex flex-col gap-1">
                  <button onClick={() => startEdit(node)} className="flex items-center justify-center gap-1 text-[9px] text-white bg-indigo-600 p-1 rounded hover:bg-indigo-700 transition-colors w-full">
                    <Edit3 size={10} /> Edit Pelanggan
                  </button>
                  <button onClick={() => startPathEdit(node)} className="flex items-center justify-center gap-1 text-[9px] text-white bg-slate-700 p-1 rounded hover:bg-slate-600 transition-colors w-full">
                    <MapIcon size={10} /> Edit Jalur
                  </button>
                  <button onClick={() => onDeleteNode(node.id, 'CUSTOMER')} className="flex items-center justify-center gap-1 text-[9px] text-white bg-red-600 p-1 rounded w-full">
                    <Trash2 size={10} /> Hapus Pelanggan
                  </button>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Path Editor UI */}
      {isEditingPath && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 border border-indigo-500 p-4 rounded-2xl shadow-2xl flex flex-col gap-3 min-w-[300px]">
          <div className="flex items-center justify-between">
            <h4 className="text-white font-bold text-sm">Mode Edit Jalur: {isEditingPath.id}</h4>
            <button onClick={() => setIsEditingPath(null)} className="text-slate-400 hover:text-white"><X size={18}/></button>
          </div>
          <p className="text-[10px] text-slate-400 uppercase">Klik pada peta untuk menambah tikungan kabel</p>
          <div className="flex gap-2 mt-2">
            <button onClick={() => setIsEditingPath(prev => prev ? { ...prev, points: [] } : null)} className="flex-1 flex items-center justify-center gap-2 bg-slate-800 text-slate-300 py-2 rounded-lg text-xs hover:bg-slate-700 font-bold">
              <RotateCcw size={14}/> Reset Lurus
            </button>
            <button onClick={savePathEdit} className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 text-white py-2 rounded-lg text-xs hover:bg-indigo-700 font-bold">
              <Check size={14}/> Simpan Jalur
            </button>
          </div>
        </div>
      )}

      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
        <ToolButton active={isAdding === 'OLT'} onClick={() => setIsAdding('OLT')} icon={<Server className="text-blue-400" />} label="Tambah OLT" />
        <ToolButton active={isAdding === 'ODC'} onClick={() => setIsAdding('ODC')} icon={<Box className="text-purple-400" />} label="Tambah ODC" />
        <ToolButton active={isAdding === 'ODP'} onClick={() => setIsAdding('ODP')} icon={<HardDrive className="text-green-400" />} label="Tambah ODP" />
        <ToolButton active={isAdding === 'CUSTOMER'} onClick={() => setIsAdding('CUSTOMER')} icon={<Home className="text-orange-400" />} label="Tambah User" />
        
        <div className="mt-4 border-t border-slate-800 pt-2 flex flex-col gap-2">
           <ToolButton active={showTopology} onClick={() => setShowTopology(!showTopology)} icon={showTopology ? <Eye className="text-indigo-400" /> : <EyeOff className="text-slate-500" />} label="Garis Topologi" />
           <ToolButton active={showColorPanel} onClick={() => setShowColorPanel(!showColorPanel)} icon={<Palette className="text-yellow-400" />} label="Warna Global" />
           <ToolButton active={showLayerPanel} onClick={() => setShowLayerPanel(!showLayerPanel)} icon={<Layers className="text-emerald-400" />} label="Map View" />
        </div>

        {showLayerPanel && (
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-2xl flex flex-col gap-2">
             <button onClick={() => setMapStyle('street')} className={`flex items-center gap-3 p-2 rounded-lg text-[10px] font-bold ${mapStyle === 'street' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
                Street Map Standard
             </button>
             <button onClick={() => setMapStyle('satellite')} className={`flex items-center gap-3 p-2 rounded-lg text-[10px] font-bold ${mapStyle === 'satellite' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
                Satellite View
             </button>
             <button onClick={() => setMapStyle('dark')} className={`flex items-center gap-3 p-2 rounded-lg text-[10px] font-bold ${mapStyle === 'dark' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
                Night Mode (Dark)
             </button>
          </div>
        )}

        {showColorPanel && (
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-2xl flex flex-col gap-3">
             <div className="flex items-center justify-between gap-4">
                <span className="text-[10px] font-bold text-slate-400">OLT-ODC</span>
                <input type="color" value={appState.topologyColors.olt_odc} onChange={(e) => onUpdateTopologyColors({...appState.topologyColors, olt_odc: e.target.value})} className="w-8 h-8 rounded bg-transparent border-none" />
             </div>
             <div className="flex items-center justify-between gap-4">
                <span className="text-[10px] font-bold text-slate-400">ODC-ODP</span>
                <input type="color" value={appState.topologyColors.odc_odp} onChange={(e) => onUpdateTopologyColors({...appState.topologyColors, odc_odp: e.target.value})} className="w-8 h-8 rounded bg-transparent border-none" />
             </div>
             <div className="flex items-center justify-between gap-4">
                <span className="text-[10px] font-bold text-slate-400">ODP-CUST</span>
                <input type="color" value={appState.topologyColors.odp_cust} onChange={(e) => onUpdateTopologyColors({...appState.topologyColors, odp_cust: e.target.value})} className="w-8 h-8 rounded bg-transparent border-none" />
             </div>
          </div>
        )}
      </div>

      {showForm && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md p-8 relative border border-slate-800 overflow-y-auto max-h-[90vh]">
            <button onClick={() => { setShowForm(false); setEditingNode(null); }} className="absolute top-4 right-4 text-slate-500 hover:text-white">
              <X size={24} />
            </button>
            <h3 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
              {editingNode ? <Edit3 className="text-indigo-500" /> : <Plus className="text-indigo-500" />} 
              {editingNode ? `Edit ${editingNode.id}` : `Tambah ${formType}`}
            </h3>
            
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Lokasi & GPS</label>
                <button type="button" onClick={useGPSLocation} className="flex items-center gap-1 text-[10px] bg-indigo-600 text-white px-2 py-1 rounded hover:bg-indigo-700 font-bold">
                  <Navigation2 size={10} /> Update GPS
                </button>
              </div>
              <div className="bg-slate-800/50 p-3 rounded-lg border border-slate-700">
                <p className="text-sm font-mono text-red-500 font-bold">{lastClickedPos?.[0].toFixed(6)}, {lastClickedPos?.[1].toFixed(6)}</p>
                <p className="text-[10px] text-slate-500 mt-1 uppercase">Klik peta untuk memindahkan titik</p>
              </div>

              {formType === 'CUSTOMER' ? (
                <>
                  <Input label="Nama Pelanggan" name="customerName" defaultValue={editingNode?.customerName} required />
                  <Input label="Nomor Telepon" name="phoneNumber" type="tel" defaultValue={editingNode?.phoneNumber} />
                  <div className="grid grid-cols-2 gap-4">
                    <Input label="Paket Speed" name="speed" placeholder="50Mbps" defaultValue={editingNode?.speed} />
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">ODP Parent</label>
                      <select required className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500" value={selectedParent} onChange={(e) => setSelectedParent(e.target.value)}>
                        <option value="">Pilih ODP</option>
                        {appState.odps.map(odp => <option key={odp.id} value={odp.id}>{odp.id} - {odp.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <Input label="PPPoE ID" name="pppoeId" defaultValue={editingNode?.pppoeId} />
                  <Input label="PPPoE Password" name="pppoePass" type="password" defaultValue={editingNode?.pppoePass} />
                </>
              ) : (
                <>
                  <Input label="Label Nama Alat" name="label" defaultValue={editingNode?.label} required />
                  <Input label="Jumlah Slot / Kapasitas" name="qtySlot" type="number" defaultValue={editingNode?.qtySlot || "8"} />
                  {(formType === 'ODC' || formType === 'ODP') && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Parent Connector</label>
                      <select required className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500" value={selectedParent} onChange={(e) => setSelectedParent(e.target.value)}>
                        <option value="">Pilih Parent</option>
                        {parents.map(p => <option key={p.id} value={p.id}>{p.id} - {p.label}</option>)}
                      </select>
                    </div>
                  )}
                </>
              )}

              {/* Line Configuration (Color and Pattern) */}
              {formType !== 'OLT' && (
                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Konfigurasi Jalur</span>
                      <span className="text-[10px] text-slate-500 uppercase">Garis ke {selectedParent || 'Parent'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      {(selectedLineColor || selectedLinePattern !== '0') && (
                        <button 
                          type="button" 
                          onClick={() => { setSelectedLineColor(''); setSelectedLinePattern('0'); }}
                          className="text-[9px] text-slate-400 hover:text-white uppercase font-bold"
                        >
                          Reset
                        </button>
                      )}
                      <input 
                        type="color" 
                        value={selectedLineColor || (
                          formType === 'ODC' ? appState.topologyColors.olt_odc :
                          formType === 'ODP' ? appState.topologyColors.odc_odp :
                          appState.topologyColors.odp_cust
                        )} 
                        onChange={(e) => setSelectedLineColor(e.target.value)} 
                        className="w-8 h-8 rounded-lg bg-transparent border-none cursor-pointer" 
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Pola Garis (Style)</label>
                    <div className="grid grid-cols-2 gap-2">
                      {LINE_PATTERNS.map((pattern) => (
                        <button
                          key={pattern.value}
                          type="button"
                          onClick={() => setSelectedLinePattern(pattern.value)}
                          className={`flex items-center justify-between px-3 py-2 rounded-lg border text-[10px] font-bold transition-all ${
                            selectedLinePattern === pattern.value 
                              ? 'bg-indigo-600 border-indigo-400 text-white' 
                              : 'bg-slate-700 border-slate-600 text-slate-400 hover:bg-slate-600'
                          }`}
                        >
                          {pattern.label}
                          <div 
                            className="h-[2px] w-8 ml-2" 
                            style={{ 
                              backgroundColor: selectedLinePattern === pattern.value ? 'white' : '#94a3b8',
                              borderBottom: pattern.value !== '0' ? `2px dashed ${selectedLinePattern === pattern.value ? 'white' : '#94a3b8'}` : 'none',
                              height: pattern.value === '0' ? '2px' : '0'
                            }}
                          ></div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {selectedParent && currentParentSlots && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">Pilih Slot ID Parent</label>
                  <div className="grid grid-cols-8 gap-1 p-2 bg-slate-800 rounded-xl border border-slate-700">
                    {Array.from({ length: currentParentSlots.total }).map((_, i) => {
                      const isOccupied = currentParentSlots.usedIndices.includes(i);
                      return (
                        <button key={i} type="button" disabled={isOccupied} onClick={() => setSelectedSlot(i)}
                          className={`aspect-square rounded flex items-center justify-center text-[8px] font-bold border transition-all ${
                            isOccupied ? 'bg-red-900/50 border-red-800 text-red-500 cursor-not-allowed shadow-[0_0_5px_rgba(239,68,68,0.3)]' :
                            selectedSlot === i ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-700 border-slate-600 text-slate-400 hover:border-slate-400'
                          }`}
                        >
                          {i + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold shadow-lg hover:bg-indigo-700 transition-all mt-6">
                {editingNode ? "Update Perubahan" : "Simpan Data & Visualisasi"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const ToolButton = ({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) => (
  <button onClick={onClick} className={`flex items-center gap-3 p-3 rounded-xl border transition-all shadow-xl ${
      active ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
    }`}>
    {icon}
    <span className="text-xs font-bold pr-2">{label}</span>
  </button>
);

const Input = ({ label, ...props }: any) => (
  <div>
    <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">{label}</label>
    <input className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-slate-700 transition-all text-sm outline-none text-white placeholder:text-slate-600" {...props} />
  </div>
);

export default MapView;