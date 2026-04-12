import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, BarChart, Bar
} from 'recharts';
import {
  BrainCircuit, Activity, Thermometer, Droplets,
  Lightbulb, TrendingUp, Loader2, RefreshCw, AlertCircle
} from 'lucide-react';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

// ── Hitung statistik per tanaman ─────────────────────────────
function hitungStats(sensorRows, tanamanId) {
  const rows = sensorRows.filter(r => r.tanaman_id === tanamanId);
  if (rows.length === 0) return null;
  const suhuArr  = rows.map(r => parseFloat(r.suhu));
  const lembabArr = rows.map(r => parseFloat(r.kelembaban));
  const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
  return {
    suhuAvg:    +avg(suhuArr).toFixed(1),
    suhuMin:    +Math.min(...suhuArr).toFixed(1),
    suhuMax:    +Math.max(...suhuArr).toFixed(1),
    lembabAvg:  +avg(lembabArr).toFixed(1),
    lembabMin:  +Math.min(...lembabArr).toFixed(1),
    lembabMax:  +Math.max(...lembabArr).toFixed(1),
    total:      rows.length,
  };
}

// ── Generate AI Summary dari data real (JS) ──────────────────
function generateSummary(tanamanList, statsMap, growthMap) {
  if (tanamanList.length < 2) return { kesimpulan: '—', rekomendasi: '—' };

  const [a, b] = tanamanList;
  const sA = statsMap[a.id];
  const sB = statsMap[b.id];
  if (!sA || !sB) return { kesimpulan: 'Data belum cukup untuk analisis.', rekomendasi: 'Pastikan sensor mengirim data.' };

  // Tanaman mana yang lebih hangat
  const lebihhangat = sA.suhuAvg > sB.suhuAvg ? a.nama_tanaman : b.nama_tanaman;
  const selisihSuhu = Math.abs(sA.suhuAvg - sB.suhuAvg).toFixed(1);

  // Tanaman mana yang lebih lembab
  const lebihLembab = sA.lembabAvg > sB.lembabAvg ? a.nama_tanaman : b.nama_tanaman;

  // Pertumbuhan terakhir
  const tinggiA = growthMap[a.id];
  const tinggiB = growthMap[b.id];
  let pertumbuhanNote = '';
  if (tinggiA && tinggiB) {
    const lebihTinggi = tinggiA > tinggiB ? a.nama_tanaman : b.nama_tanaman;
    pertumbuhanNote = `${lebihTinggi} saat ini lebih tinggi secara fisik berdasarkan data pertumbuhan terakhir.`;
  }

  const kesimpulan = `Dalam 3 hari terakhir, ${lebihhangat} memiliki rata-rata suhu lebih tinggi (selisih ${selisihSuhu}°C). ${lebihLembab} berada di lingkungan lebih lembab (rata-rata ${sA.lembabAvg > sB.lembabAvg ? sA.lembabAvg : sB.lembabAvg}%). ${pertumbuhanNote}`;

  const suhuIdeal = (sA.suhuAvg + sB.suhuAvg) / 2;
  const rekomendasi = suhuIdeal > 30
    ? `Rata-rata suhu cukup tinggi (${suhuIdeal.toFixed(1)}°C). Pertimbangkan peneduhan atau ventilasi tambahan agar tanaman tidak stres panas.`
    : `Suhu rata-rata dalam rentang ideal. Pertahankan kelembaban di atas 55% untuk menjaga laju fotosintesis tetap optimal.`;

  return { kesimpulan, rekomendasi };
}

// ── StatCard ─────────────────────────────────────────────────
function StatCard({ title, value, icon, color }) {
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-blue-100 flex items-center gap-4">
      <div className={`${color} p-3 rounded-xl`}>{icon}</div>
      <div>
        <p className="text-xs font-bold text-slate-400 uppercase">{title}</p>
        <p className="text-xl font-black text-slate-800">{value ?? '—'}</p>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
export default function Analisis() {
  const [tanamanList, setTanamanList] = useState([]);
  const [statsMap,    setStatsMap]    = useState({});   // { tanaman_id: { suhuAvg, ... } }
  const [korelasi,    setKorelasi]    = useState([]);   // scatter data
  const [growthMap,   setGrowthMap]   = useState({});   // { tanaman_id: tinggi_cm terbaru }
  const [summary,     setSummary]     = useState({ kesimpulan: '—', rekomendasi: '—' });
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tiga_hari_lalu = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

      // 1. Tanaman
      const { data: tanaman, error: e1 } = await supabase
        .from('tanaman').select('*').order('id', { ascending: true });
      if (e1) throw e1;

      // 2. Sensor 3 hari terakhir
      const { data: sensor, error: e2 } = await supabase
        .from('sensor_data')
        .select('tanaman_id, suhu, kelembaban, waktu')
        .gte('waktu', tiga_hari_lalu)
        .order('waktu', { ascending: true });
      if (e2) throw e2;

      // 3. Pertumbuhan (untuk scatter & tinggi terakhir)
      const { data: growth, error: e3 } = await supabase
        .from('pertumbuhan')
        .select('tanaman_id, tinggi_cm, tanggal')
        .order('tanggal', { ascending: true });
      if (e3) throw e3;

      // ── Hitung stats ──
      const stats = {};
      (tanaman ?? []).forEach(t => {
        stats[t.id] = hitungStats(sensor ?? [], t.id);
      });

      // ── Growth map (tinggi terbaru per tanaman) ──
      const gMap = {};
      (growth ?? []).forEach(r => { gMap[r.tanaman_id] = parseFloat(r.tinggi_cm); });

      // ── Scatter: suhu vs tinggi_cm per tanaman ──
      const scatterRows = (growth ?? []).map(g => {
        // ambil sensor terdekat dengan tanggal pertumbuhan
        const match = (sensor ?? []).find(s =>
          s.tanaman_id === g.tanaman_id &&
          s.waktu.slice(0, 10) === g.tanggal.slice(0, 10)
        );
        const t = (tanaman ?? []).find(t => t.id === g.tanaman_id);
        return match ? {
          suhu:   parseFloat(match.suhu),
          tinggi: parseFloat(g.tinggi_cm),
          tipe:   t?.nama_tanaman ?? `T${g.tanaman_id}`,
          tanamanId: g.tanaman_id,
        } : null;
      }).filter(Boolean);

      setTanamanList(tanaman ?? []);
      setStatsMap(stats);
      setGrowthMap(gMap);
      setKorelasi(scatterRows);
      setSummary(generateSummary(tanaman ?? [], stats, gMap));
    } catch (err) {
      setError(err.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Bar chart data: rata-rata suhu per tanaman
  const barData = tanamanList.map(t => ({
    name: t.nama_tanaman,
    val:  statsMap[t.id]?.suhuAvg ?? 0,
  }));

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">

      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h2 className="text-3xl font-extrabold text-blue-900">
            JAGASU <span className="text-purple-600 text-lg font-medium ml-2">| AI Analysis & Insights</span>
          </h2>
          <p className="text-slate-500">Hasil analisis statistik 3 hari terakhir dari data sensor.</p>
        </div>
        <button
          onClick={fetchAll}
          className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-blue-900 border border-slate-200 rounded-lg px-3 py-1.5 bg-white hover:bg-blue-50 transition-colors"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-xl px-5 py-3 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center h-64 text-slate-400 gap-3">
          <Loader2 size={24} className="animate-spin" /> Memuat analisis…
        </div>
      ) : (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {tanamanList.map((t, i) => {
              const s = statsMap[t.id];
              const color = i === 0 ? 'bg-blue-100' : 'bg-emerald-100';
              const iconColor = i === 0 ? 'text-blue-600' : 'text-emerald-600';
              return (
                <React.Fragment key={t.id}>
                  <StatCard
                    title={`Rata-rata Suhu ${t.nama_tanaman}`}
                    value={s ? `${s.suhuAvg}°C` : '—'}
                    icon={<Thermometer className={iconColor} />}
                    color={color}
                  />
                  <StatCard
                    title={`Kelembaban ${t.nama_tanaman}`}
                    value={s ? `${s.lembabAvg}%` : '—'}
                    icon={<Droplets className={iconColor} />}
                    color={color}
                  />
                </React.Fragment>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Scatter Chart */}
            <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-blue-100 overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Activity size={18} className="text-purple-500" /> Analisis Korelasi Suhu vs Tinggi
                </h3>
                <div className="flex gap-4 text-[10px] font-bold uppercase tracking-wider">
                  {tanamanList.map((t, i) => (
                    <span key={t.id} className="flex items-center gap-1" style={{ color: COLORS[i] }}>
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                      {t.nama_tanaman}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-6 h-[380px]">
                {korelasi.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-slate-300 text-sm">
                    Belum ada data korelasi (butuh data sensor + pertumbuhan di tanggal yang sama)
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis
                        type="number" dataKey="suhu" name="Suhu" unit="°C"
                        domain={['dataMin - 2', 'dataMax + 2']}
                        axisLine={false} tickLine={false}
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        label={{ value: 'Suhu Lingkungan (°C)', position: 'bottom', offset: 0, fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
                      />
                      <YAxis
                        type="number" dataKey="tinggi" name="Tinggi" unit="cm"
                        axisLine={false} tickLine={false}
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        label={{ value: 'Tinggi Tanaman (cm)', angle: -90, position: 'insideLeft', fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
                      />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3', stroke: '#cbd5e1' }}
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                              <div className="bg-white p-3 shadow-xl rounded-lg border border-slate-100">
                                <p className="text-xs font-bold text-slate-400 mb-1">DATA POINT</p>
                                <p className="text-sm font-bold text-slate-800">{d.tipe}</p>
                                <div className="mt-1 text-xs text-slate-600">
                                  <p>Suhu: <span className="font-bold text-blue-600">{d.suhu}°C</span></p>
                                  <p>Tinggi: <span className="font-bold text-emerald-600">{d.tinggi} cm</span></p>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      {tanamanList.map((t, i) => (
                        <Scatter
                          key={t.id}
                          name={t.nama_tanaman}
                          data={korelasi.filter(d => d.tanamanId === t.id)}
                          fill={COLORS[i]}
                          line={{ stroke: COLORS[i], strokeWidth: 1, strokeDasharray: '5 5' }}
                        />
                      ))}
                    </ScatterChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Kolom kanan */}
            <div className="lg:col-span-1 space-y-6">

              {/* AI Summary */}
              <div className="bg-gradient-to-br from-purple-600 to-blue-700 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex items-center gap-2 mb-4">
                  <BrainCircuit size={24} />
                  <h3 className="font-bold text-lg">AI Summary</h3>
                </div>
                <div className="space-y-4">
                  <div className="bg-white/10 p-4 rounded-xl backdrop-blur-sm">
                    <p className="text-sm font-medium opacity-80 mb-1 flex items-center gap-2">
                      <Lightbulb size={14} /> Kesimpulan Utama:
                    </p>
                    <p className="text-sm leading-relaxed">{summary.kesimpulan}</p>
                  </div>
                  <div className="bg-white/10 p-4 rounded-xl backdrop-blur-sm">
                    <p className="text-sm font-medium opacity-80 mb-1 flex items-center gap-2">
                      <TrendingUp size={14} /> Rekomendasi:
                    </p>
                    <p className="text-sm leading-relaxed">{summary.rekomendasi}</p>
                  </div>
                </div>
              </div>

              {/* Bar Chart rata-rata suhu */}
              <div className="bg-white rounded-2xl shadow-sm border border-blue-100 p-6">
                <h4 className="text-sm font-bold text-slate-700 mb-4 uppercase tracking-wider">Rata-rata Suhu (3 Hari)</h4>
                <div className="h-[150px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barData}>
                      <Bar dataKey="val" radius={[4, 4, 0, 0]}>
                        {barData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Bar>
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                      <Tooltip
                        formatter={(val) => [`${val}°C`, 'Rata-rata Suhu']}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-slate-400 mt-2 text-center italic">Komparatif rata-rata suhu per tanaman</p>
              </div>

            </div>
          </div>
        </>
      )}
    </div>
  );
}