import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { 
  Trash2, 
  RotateCcw, 
  History, 
  ShieldCheck, 
  ShieldAlert, 
  FileText, 
  Music, 
  Clock, 
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Layers,
  Sparkles
} from 'lucide-react';

export const TrashAuditWorkspace = ({ repo, userRole }) => {
  const { toast } = useToast();
  const [trashItems, setTrashItems] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('trash'); // 'trash' or 'audit'

  useEffect(() => {
    loadData();
  }, [repo._id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [trashRes, logsRes] = await Promise.all([
        api.getTrash(repo._id),
        api.getAuditLog(repo._id)
      ]);
      setTrashItems(trashRes.trash || []);
      setAuditLogs(logsRes.logs || []);
    } catch (err) {
      console.error('Failed to load trash/audit:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (assetId) => {
    try {
      const res = await api.restoreTrashAsset(repo._id, assetId);
      toast.success(res.message);
      await loadData();
    } catch (err) {
      toast.error('Restore failed: ' + err.message);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header & Sub-nav Pills */}
      <div className="studio-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('trash')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 ${
 activeTab === 'trash'
 ? 'bg-[#121a15]/60 backdrop-blur-xl text-white shadow-sm'
 : 'bg-[#120e0b] text-white/75 hover:bg-[#221b16]'
 }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Recoverable Trash Bin ({trashItems.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 ${
 activeTab === 'audit'
 ? 'bg-[#121a15]/60 backdrop-blur-xl text-white shadow-sm'
 : 'bg-[#120e0b] text-white/75 hover:bg-[#221b16]'
 }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit Trail ({auditLogs.length})</span>
          </button>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-950/50 text-emerald-300 font-medium border border-emerald-700/50">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Zero-Data-Loss Active</span>
          </div>

          <button 
            onClick={loadData} 
            className="p-2 rounded-xl bg-[#120e0b] text-white/75 hover:text-white hover:bg-[#221b16] transition-all"
            title="Refresh Audit Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="studio-card p-16 text-center text-white/50 space-y-3">
          <RefreshCw className="w-8 h-8 mx-auto animate-spin text-[#e89a48]" />
          <p className="font-mono text-xs uppercase tracking-wider">Querying immutable audit log and recovery registry...</p>
        </div>
      ) : activeTab === 'trash' ? (
        
        /* Recoverable Trash Bin */
        <div className="studio-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-white">Soft-Deleted Stems & Takes</h3>
              <p className="text-xs text-white/50 mt-0.5">
                Stems removed from multitrack views are preserved in object storage and can be restored anytime with a single click.
              </p>
            </div>
            <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-[#120e0b] text-white/75 font-semibold">
              {trashItems.length} deleted {trashItems.length === 1 ? 'stem' : 'stems'}
            </span>
          </div>

          <div className="p-5 space-y-3">
            {trashItems.length === 0 ? (
              <div className="p-12 text-center text-white/50 space-y-2">
                <Trash2 className="w-8 h-8 mx-auto text-white/75" />
                <p className="font-bold text-sm text-white">Trash bin is empty</p>
                <p className="text-xs">No deleted audio tracks or stem takes in this repository.</p>
              </div>
            ) : (
              trashItems.map(item => (
                <div 
                  key={item._id} 
                  className="p-4 rounded-2xl bg-[#0b0f0d] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#ded8cc] transition-all"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#e89a48]/15 text-[#e89a48] flex items-center justify-center">
                        <Music className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-bold text-sm text-white">{item.trackName}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#ece8e1] text-white/75 uppercase">
                        {item.category}
                      </span>
                    </div>
                    <div className="text-xs text-white/50 flex flex-wrap items-center gap-2">
                      <span>{item.takes?.length || 0} takes preserved</span>
                      <span>•</span>
                      <span>Deleted by @{item.deletedBy?.username || 'member'}</span>
                      <span>•</span>
                      <span>{new Date(item.deletedAt).toLocaleString()}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleRestore(item._id)}
                    className="studio-btn-amber px-4 py-2 font-bold text-xs flex items-center justify-center space-x-1.5 self-start sm:self-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Track</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

      ) : (

        /* Immutable Audit Trail */
        <div className="studio-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-white">Immutable Audit Log</h3>
              <p className="text-xs text-white/50 mt-0.5">
                Cryptographically preserved timeline of all contributor actions, audio uploads, lyrics saves, and branch merges.
              </p>
            </div>
            <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-[#120e0b] text-white/75 font-semibold">
              {auditLogs.length} events logged
            </span>
          </div>

          <div className="divide-y divide-white/10 max-h-[550px] overflow-y-auto">
            {auditLogs.length === 0 ? (
              <div className="p-12 text-center text-white/50 space-y-2">
                <Clock className="w-8 h-8 mx-auto text-white/75" />
                <p className="font-bold text-sm text-white">No audit entries yet</p>
                <p className="text-xs">All commits, uploads, and branch actions will appear here in chronological order.</p>
              </div>
            ) : (
              auditLogs.map((log, idx) => (
                <div key={log._id || idx} className="p-4 sm:p-5 flex items-start justify-between gap-4 hover:bg-[#0b0f0d] transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#121a15]/60 backdrop-blur-xl text-[#e5a83b] uppercase">
                        {log.action}
                      </span>
                      <span className="font-bold text-xs text-white">
                        @{log.user?.username || 'system'}
                      </span>
                    </div>
                    <p className="text-white/75 text-xs font-sans leading-relaxed">
                      {log.details}
                    </p>
                  </div>

                  <div className="text-[11px] font-mono text-white/40 whitespace-nowrap pl-2">
                    {new Date(log.createdAt).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      )}

    </div>
  );
};
