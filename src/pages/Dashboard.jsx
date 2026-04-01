import React, { useState, useEffect, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { Thermometer, Droplets, CheckCircle, AlertCircle, RefreshCw, Wifi, WifiOff } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function useAPI(url, interval = 10000, onSuccess) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const onSuccessRef = React.useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}${url}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
      setError(null);
      onSuccessRef.current?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, interval);
    return () => clearInterval(id);
  }, [fetchData, interval]);

  return { data, loading, error, refetch: fetchData };
}

function StatusBadge({ status }) {
  const map = {
    Normal: { label: 'Sehat', color: 'text-emerald-700 bg-emerald-50 border-emerald-200', icon: <CheckCircle size={14} /> },
    Panas:  { label: 'Panas',  color: 'text-red-700 bg-red-50 border-red-200',         icon: <AlertCircle size={14} /> },
    Lembab: { label: 'Lembab', color: 'text-amber-700 bg-amber-50 border-amber-200',   icon: <AlertCircle size={14} /> },
    'Butuh Air': { label: 'Butuh Air', color: 'text-orange-700 bg-orange-50 border-orange-200', icon: <AlertCircle size={14} /> },
  };
  const s = map[status] ?? map['Normal'];
  return (
    <span className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold border ${s.color}`}>
      {s.icon} {s.label}
    </span>
  );
}

function PlantCard({ tanaman, sensorLatest }) {
  const sensor = sensorLatest?.find(s => s.tanaman_id === tanaman.id);
  return (
    <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden hover:shadow-md transition-shadow">
      <div className="bg-blue-900 px-5 py-4 flex justify-between items-center">
        <div>
          <h3 className="text-white font-bold">{tanaman.nama_tanaman}</h3>
          <p className="text-blue-300 text-xs mt-0.5">{tanaman.media_tanam} · {tanaman.lokasi}</p>
        </div>
        {sensor && <StatusBadge status={sensor.status_kondisi} />}
      </div>
      <div className="p-5 grid grid-cols-2 gap-4">
        <div className="flex items-center gap-3 bg-blue-50 p-4 rounded-xl">
          <div className="bg-blue-600 p-2.5 rounded-lg text-white">
            <Thermometer size={20} />
          </div>
          <div>
            <p className="text-xs text-blue-800 font-semibold uppercase tracking-wide">Suhu</p>
            <p className="text-2xl font-bold text-slate-800">
              {sensor ? `${sensor.suhu}°C` : <span className="text-slate-400 text-base">—</span>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-emerald-50 p-4 rounded-xl">
          <div className="bg-emerald-500 p-2.5 rounded-lg text-white">
            <Droplets size={20} />
          </div>
          <div>
            <p className="text-xs text-emerald-800 font-semibold uppercase tracking-wide">Lembab</p>
            <p className="text-2xl font-bold text-slate-800">
              {sensor ? `${sensor.kelembaban}%` : <span className="text-slate-400 text-base">—</span>}
            </p>
          </div>
        </div>
      </div>
      {sensor && (
        <div className="px-5 pb-4 text-xs text-slate-400">
          Update: {new Date(sensor.waktu).toLocaleString('id-ID')}
        </div>
      )}
    </div>
  );
}

function buildChartData(sensorAll, tanamanList) {
  const grouped = {};
  sensorAll.forEach(s => {
    const key = new Date(s.waktu).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    if (!grouped[key]) grouped[key] = { waktu: key };
    const tanaman = tanamanList.find(t => t.id === s.tanaman_id);
    const label = tanaman?.nama_tanaman ?? `T${s.tanaman_id}`;
    grouped[key][`suhu_${label}`] = parseFloat(s.suhu);
    grouped[key][`lembab_${label}`] = parseFloat(s.kelembaban);
  });
  return Object.values(grouped).slice(-12);
}

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function Dashboard() {
  const [lastUpdate, setLastUpdate] = useState(null);
  const { data: tanamanList, loading: ltanaman } = useAPI('/api/tanaman');
  const { data: sensorAll, loading: lsensor, error: serr, refetch } = useAPI(
    '/api/sensor',
    8000,
    () => setLastUpdate(new Date())
  );

  const loading = ltanaman || lsensor;

  const sensorLatest = tanamanList?.map(t => {
    const records = sensorAll?.filter(s => s.tanaman_id === t.id) ?? [];
    return records[0] ?? null;
  }).filter(Boolean);

  const chartData = tanamanList && sensorAll ? buildChartData(sensorAll, tanamanList) : [];

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-blue-900">
            JAGASU <span className="text-emerald-500 text-lg font-medium ml-2">| Monitoring Sistem</span>
          </h1>
          <p className="text-slate-500 text-sm mt-1">Pantau kesehatan tanaman secara real-time.</p>
        </div>
        <div className="flex items-center gap-3">
          {serr
            ? <span className="flex items-center gap-1.5 text-red-600 text-xs font-medium"><WifiOff size={14}/> Offline</span>
            : <span className="flex items-center gap-1.5 text-emerald-600 text-xs font-medium"><Wifi size={14}/> Live</span>
          }
          <button
            onClick={refetch}
            className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-blue-900 border border-slate-200 rounded-lg px-3 py-1.5 bg-white hover:bg-blue-50 transition-colors"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Error banner */}
      {serr && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-xl px-5 py-3 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle size={16} />
          Gagal terhubung ke backend: <code className="font-mono">{serr}</code>. Pastikan server berjalan di <code className="font-mono">{API_BASE}</code>.
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {[0,1].map(i => (
            <div key={i} className="bg-white rounded-2xl border border-blue-100 overflow-hidden animate-pulse">
              <div className="bg-slate-200 h-16" />
              <div className="p-5 grid grid-cols-2 gap-4">
                <div className="bg-slate-100 h-20 rounded-xl" />
                <div className="bg-slate-100 h-20 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Plant cards */}
      {!loading && tanamanList && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {tanamanList.map(t => (
            <PlantCard key={t.id} tanaman={t} sensorLatest={sensorLatest} />
          ))}
          {tanamanList.length === 0 && (
            <div className="col-span-2 text-center text-slate-400 py-12">
              Belum ada tanaman. Tambahkan lewat <code className="font-mono">POST /api/tanaman</code>.
            </div>
          )}
        </div>
      )}

      {/* Charts */}
      {!loading && chartData.length > 0 && tanamanList && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Suhu */}
          <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-blue-900">Analisis suhu harian</h3>
              <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-1 rounded font-bold uppercase">°C</span>
            </div>
            <div className="p-5 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="waktu" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
                  <Legend iconType="circle" />
                  {tanamanList.map((t, i) => (
                    <Line
                      key={t.id}
                      type="monotone"
                      dataKey={`suhu_${t.nama_tanaman}`}
                      name={t.nama_tanaman}
                      stroke={CHART_COLORS[i % CHART_COLORS.length]}
                      strokeWidth={3}
                      dot={{ r: 3 }}
                      activeDot={{ r: 7 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Kelembaban */}
          <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-blue-900">Level kelembaban</h3>
              <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-1 rounded font-bold uppercase">%</span>
            </div>
            <div className="p-5 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="waktu" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
                  <Legend iconType="circle" />
                  {tanamanList.map((t, i) => (
                    <Line
                      key={t.id}
                      type="monotone"
                      dataKey={`lembab_${t.nama_tanaman}`}
                      name={t.nama_tanaman}
                      stroke={CHART_COLORS[i % CHART_COLORS.length]}
                      strokeWidth={3}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {lastUpdate && (
        <p className="text-xs text-slate-400 text-right mt-6">
          Terakhir update: {lastUpdate.toLocaleTimeString('id-ID')} · Auto-refresh tiap 8 detik
        </p>
      )}
    </div>
  );
}