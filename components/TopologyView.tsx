
import React, { useMemo } from 'react';
import { AppState, OLT, ODC, ODP, Customer } from '../types';

interface TopologyViewProps {
  appState: AppState;
}

const TopologyView: React.FC<TopologyViewProps> = ({ appState }) => {
  const treeData = useMemo(() => {
    return appState.olts.map(olt => ({
      ...olt,
      children: appState.odcs
        .filter(odc => odc.parentId === olt.id)
        .map(odc => ({
          ...odc,
          children: appState.odps
            .filter(odp => odp.parentId === odc.id)
            .map(odp => ({
              ...odp,
              children: appState.customers.filter(c => c.parentId === odp.id)
            }))
        }))
    }));
  }, [appState]);

  return (
    <div className="h-full w-full bg-gray-900 overflow-auto p-12">
      <div className="min-w-max">
        {treeData.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-gray-400 h-96 border-2 border-dashed border-gray-800 rounded-3xl">
            <p className="text-xl">No infrastructure data found</p>
            <p className="text-sm">Add OLTs and ODCs in the Map View to see the topology</p>
          </div>
        ) : (
          treeData.map(olt => (
            <div key={olt.id} className="mb-16">
              <NodeCard node={olt} color="border-blue-500 bg-blue-500/10" />
              <div className="ml-16 border-l-2 border-gray-700 pl-16 mt-4 space-y-12">
                {olt.children.map(odc => (
                  <div key={odc.id}>
                    <NodeCard node={odc} color="border-purple-500 bg-purple-500/10" />
                    <div className="ml-16 border-l-2 border-gray-700 pl-16 mt-4 space-y-12">
                      {odc.children.map(odp => (
                        <div key={odp.id}>
                          <NodeCard node={odp} color="border-green-500 bg-green-500/10" />
                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 ml-16 mt-4">
                            {odp.children.map(cust => (
                              <NodeCard key={cust.id} node={cust} color="border-orange-500 bg-orange-500/10" compact />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const NodeCard: React.FC<{ node: any; color: string; compact?: boolean }> = ({ node, color, compact = false }) => (
  <div className={`relative flex flex-col p-4 rounded-xl border-2 transition-all hover:scale-105 ${color} ${compact ? 'w-48' : 'w-64'} shadow-lg backdrop-blur-md`}>
    <div className="flex items-center justify-between mb-2">
      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{node.type}</span>
      <span className="px-2 py-0.5 rounded-full bg-black/40 text-[10px] text-white font-mono">{node.id}</span>
    </div>
    <h4 className="text-red-500 font-bold truncate text-sm">{node.customerName || node.label}</h4>
    
    {!compact && node.slots && (
      <div className="mt-4">
        <p className="text-[10px] text-gray-400 mb-1">PORT CAPACITY: {node.qtySlot}</p>
        <div className="grid grid-cols-8 gap-1">
          {node.slots.map((s: boolean, i: number) => (
            <div key={i} className={`h-2 rounded-sm ${s ? 'bg-red-500 shadow-[0_0_5px_red]' : 'bg-green-500 shadow-[0_0_5px_green]'}`}></div>
          ))}
        </div>
      </div>
    )}
    
    {node.type === 'CUSTOMER' && (
      <div className="mt-2 text-xs text-gray-400">
        <p className="text-red-400">{node.speed}</p>
        <p className="font-mono text-[9px] truncate">{node.pppoeId}</p>
      </div>
    )}
  </div>
);

export default TopologyView;
