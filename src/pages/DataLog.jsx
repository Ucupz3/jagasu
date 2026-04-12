import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  Calendar, Database, Search, FileSpreadsheet,
  Loader2, AlertCircle, RefreshCw
} from 'lucide-react';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

/* Hitung status kondisi dari nilai sensor (tidak perlu kolom di DB) */
function getStatus(suhu, kelembaban) {
  if (suhu > 35)         return 'Panas';
  if (suhu < 20)         return 'Dingin';
  if (kelembaban > 80)   return 'Lembab';
  if (kelembaban < 40)   return 'Butuh Air';
  return 'Normal';
}

export default function DataLog() {
  const [logs, setLogs]                   = useState([]);
  const [tanaman, setTanaman]             = useState([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState(null);
  const [filterDate, setFilterDate]       = useState('');
  const [filterTanaman, setFilterTanaman] = useState('');

  /* ── Fetch ── */
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      /* Fetch tanaman */
      const { data: tanamanData, error: errTanaman } = await supabase
        .from('tanaman')
        .select('*')
        .order('id', { ascending: true });
      if (errTanaman) throw errTanaman;

      /* Fetch sensor_data + join nama_tanaman */
      let query = supabase
        .from('sensor_data')
        .select('*, tanaman(nama_tanaman)')
        .order('waktu', { ascending: false })
        .limit(500);

      if (filterTanaman) query = query.eq('tanaman_id', filterTanaman);

      const { data: sensorData, error: errSensor } = await query;
      if (errSensor) throw errSensor;

      /* Flatten join + hitung status_kondisi di frontend */
      const logsFlat = (sensorData ?? []).map(r => ({
        ...r,
        nama_tanaman:   r.tanaman?.nama_tanaman ?? `T${r.tanaman_id}`,
        status_kondisi: getStatus(r.suhu, r.kelembaban),
      }));

      setTanaman(tanamanData ?? []);
      setLogs(logsFlat);
    } catch (err) {
      setError(err.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }, [filterTanaman]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── Filter tanggal (client-side) ── */
  const filteredLogs = filterDate
    ? logs.filter(log => new Date(log.waktu).toISOString().slice(0, 10) === filterDate)
    : logs;

  /* ── Helpers ── */
  const formatWaktu = (iso) =>
    new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });

  const formatTanggal = (iso) =>
    new Date(iso).toLocaleDateString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric',
    });

  const suhuColor = (val) => {
    if (val > 35) return 'bg-red-100 text-red-700';
    if (val > 30) return 'bg-amber-100 text-amber-700';
    return 'text-slate-700';
  };

  const lembabColor = (val) => {
    if (val < 40) return 'bg-red-100 text-red-700';
    if (val < 50) return 'bg-amber-100 text-amber-700';
    return 'text-emerald-700';
  };

  const statusColor = (status) => {
    const map = {
      Normal:       'bg-emerald-100 text-emerald-700',
      Panas:        'bg-red-100 text-red-700',
      Dingin:       'bg-blue-100 text-blue-700',
      Lembab:       'bg-cyan-100 text-cyan-700',
      'Butuh Air':  'bg-amber-100 text-amber-700',
    };
    return map[status] ?? 'bg-slate-100 text-slate-600';
  };

  /* ── Export CSV ── */
  const handleExportCSV = () => {
    const headers = ['Tanggal', 'Waktu', 'Tanaman', 'Suhu (°C)', 'Kelembaban (%)', 'Status'];
    const rows = filteredLogs.map(log => [
      new Date(log.waktu).toISOString().slice(0, 10),
      formatWaktu(log.waktu),
      log.nama_tanaman,
      log.suhu,
      log.kelembaban,
      log.status_kondisi,
    ].join(','));

    const csv  = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href  = url;
    link.setAttribute('download', `DataLog_JAGASU_${filterDate || 'Semua'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /* ── Render ── */
  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">

      {/* Header */}
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold text-blue-900">
          JAGASU <span className="text-emerald-500 text-lg font-medium ml-2">| Riwayat Data Sensor</span>
        </h2>
        <p className="text-slate-500">Pantau dan unduh log data historis sistem secara detail.</p>
      </div>

      <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden">

        {/* Toolbar */}
        <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="bg-blue-100 p-2 rounded-lg text-blue-600">
              <Database size={20} />
            </div>
            <h3 className="font-bold text-slate-800">Tabel Log Sensor</h3>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Tanaman */}
            <select
              value={filterTanaman}
              onChange={(e) => setFilterTanaman(e.target.value)}
              className="text-sm rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 bg-white"
            >
              <option value="">Semua Tanaman</option>
              {tanaman.map(t => (
                <option key={t.id} value={t.id}>{t.nama_tanaman}</option>
              ))}
            </select>

            {/* Filter Tanggal */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Calendar size={15} />
              </div>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 bg-white"
              />
            </div>

            {(filterDate || filterTanaman) && (
              <button
                onClick={() => { setFilterDate(''); setFilterTanaman(''); }}
                className="text-sm text-slate-500 hover:text-red-500 transition-colors"
              >
                Reset
              </button>
            )}

            {/* Refresh */}
            <button
              onClick={fetchData}
              className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-blue-900 border border-slate-200 rounded-xl px-3 py-2 bg-white hover:bg-blue-50 transition-colors"
            >
              <RefreshCw size={14} /> Refresh
            </button>

            {/* Export CSV */}
            <button
              onClick={handleExportCSV}
              disabled={filteredLogs.length === 0}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold py-2 px-4 rounded-xl flex items-center gap-2 transition-colors"
            >
              <FileSpreadsheet size={15} /> Export CSV
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="m-5 bg-red-50 border border-red-200 rounded-xl px-5 py-3 text-red-700 text-sm flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center gap-3 py-16 text-slate-400">
            <Loader2 size={22} className="animate-spin" /> Memuat data…
          </div>
        )}

        {/* Tabel */}
        {!loading && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-blue-900 text-white text-xs uppercase tracking-wide">
                  <th className="p-4 font-semibold whitespace-nowrap">Tanggal</th>
                  <th className="p-4 font-semibold whitespace-nowrap">Waktu</th>
                  <th className="p-4 font-semibold whitespace-nowrap">Tanaman</th>
                  <th className="p-4 font-semibold text-center whitespace-nowrap">Suhu (°C)</th>
                  <th className="p-4 font-semibold text-center whitespace-nowrap">Kelembaban (%)</th>
                  <th className="p-4 font-semibold text-center whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="text-slate-700">
                {filteredLogs.length > 0 ? (
                  filteredLogs.map((log, index) => {
                    const tIdx    = tanaman.findIndex(t => t.id === log.tanaman_id);
                    const dotColor = COLORS[tIdx % COLORS.length] ?? '#94a3b8';
                    return (
                      <tr
                        key={log.id}
                        className={`border-b border-slate-50 hover:bg-blue-50/40 transition-colors ${
                          index % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'
                        }`}
                      >
                        <td className="p-4 font-medium text-slate-900 whitespace-nowrap">
                          {formatTanggal(log.waktu)}
                        </td>
                        <td className="p-4 text-slate-500 whitespace-nowrap font-mono text-xs">
                          {formatWaktu(log.waktu)}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <span className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: dotColor }}
                            />
                            <span className="font-medium">{log.nama_tanaman}</span>
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-2 py-0.5 rounded font-semibold text-xs ${suhuColor(log.suhu)}`}>
                            {parseFloat(log.suhu).toFixed(1)}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-2 py-0.5 rounded font-semibold text-xs ${lembabColor(log.kelembaban)}`}>
                            {parseFloat(log.kelembaban).toFixed(1)}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusColor(log.status_kondisi)}`}>
                            {log.status_kondisi}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6" className="py-16 text-center text-slate-400">
                      <Search size={32} className="mx-auto mb-3 text-slate-300" />
                      <p>Tidak ada data{filterDate ? ` untuk tanggal ${filterDate}` : ''}</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        {!loading && (
          <div className="p-4 bg-slate-50 border-t border-slate-100 text-sm text-slate-500 flex justify-between items-center">
            <span>
              Menampilkan <strong>{filteredLogs.length}</strong> dari <strong>{logs.length}</strong> baris data
            </span>
            {logs.length >= 500 && (
              <span className="text-xs text-amber-600">
                Limit 500 baris — gunakan filter tanggal untuk data lebih spesifik
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}