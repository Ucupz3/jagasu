import React, { useState, useEffect, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, AreaChart, Area
} from 'recharts';
import {
  Sprout, Calendar, Ruler, Save, TrendingUp,
  AlertCircle, CheckCircle, Loader2
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const MONTH_ID = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

/* ─── Helpers ──────────────────────────────────────────────── */

// Diperbaiki: Menggunakan Date() agar menyesuaikan dengan Timezone lokal
function extractIsoDate(raw) {
  if (!raw) return '';
  const strRaw = String(raw);

  // Jika mengandung waktu 'T' (contoh: "2026-03-31T17:00:00.000Z"),
  // konversi ke objek Date agar dikembalikan ke timezone lokal (WIB, dsb)
  if (strRaw.includes('T')) {
    const d = new Date(strRaw);
    if (!isNaN(d.getTime())) {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
  }

  // Jika formatnya sudah YYYY-MM-DD murni atau gagal parsing
  return strRaw.split('T')[0].slice(0, 10);
}

// Format "YYYY-MM-DD" => "01-Apr"
function formatTanggal(iso) {
  const [, mm, dd] = iso.split('-');
  return `${dd}-${MONTH_ID[parseInt(mm, 10) - 1]}`;
}

// Format "YYYY-MM-DD" => "01 Apr 2026"
function formatTanggalPanjang(iso) {
  const [yyyy, mm, dd] = iso.split('-');
  return `${dd} ${MONTH_ID[parseInt(mm, 10) - 1]} ${yyyy}`;
}

function buildChartData(rows) {
  const map = {};
  rows.forEach(r => {
    const iso = extractIsoDate(r.tanggal);
    if (!map[iso]) map[iso] = { tanggal: formatTanggal(iso), _iso: iso };
    map[iso][r.nama_tanaman] = parseFloat(r.tinggi_cm);
  });
  return Object.values(map)
    .sort((a, b) => a._iso.localeCompare(b._iso))
    .map(({ _iso, ...rest }) => rest);
}

function getLatestHeight(rows, tanamanId) {
  const records = rows
    .filter(r => r.tanaman_id === tanamanId)
    .sort((a, b) => extractIsoDate(b.tanggal).localeCompare(extractIsoDate(a.tanggal)));
  return records[0]?.tinggi_cm ?? null;
}

/* ─── Toast ─────────────────────────────────────────────────── */
function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [onClose]);

  const cls = type === 'success'
    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
    : 'bg-red-50 border-red-200 text-red-800';
  const Icon = type === 'success' ? CheckCircle : AlertCircle;

  return (
    <div className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${cls}`}>
      <Icon size={16} /> {message}
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────── */
export default function Pertumbuhan() {
  const [tanamanList, setTanamanList] = useState([]);
  const [growthRows, setGrowthRows]   = useState([]);
  const [chartData, setChartData]     = useState([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [saving, setSaving]           = useState(false);
  const [toast, setToast]             = useState(null);

  const [formData, setFormData] = useState({
    tanaman_id: '',
    tanggal: '',
    tinggi: '',
    catatan: '',
  });

  const showToast = (message, type = 'success') => setToast({ message, type });

  const fetchAll = useCallback(async () => {
    try {
      const [resTanaman, resGrowth] = await Promise.all([
        fetch(`${API_BASE}/api/tanaman`),
        fetch(`${API_BASE}/api/pertumbuhan`),
      ]);
      if (!resTanaman.ok || !resGrowth.ok) throw new Error('Gagal fetch data');

      const tanaman = await resTanaman.json();
      const growth  = await resGrowth.json();

      setTanamanList(tanaman);
      setGrowthRows(growth);
      setChartData(buildChartData(growth));

      if (tanaman.length > 0) {
        setFormData(prev => prev.tanaman_id ? prev : { ...prev, tanaman_id: String(tanaman[0].id) });
      }
    } catch (err) {
      showToast('Gagal memuat data: ' + err.message, 'error');
    } finally {
      setLoadingPage(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.tanaman_id || !formData.tanggal || !formData.tinggi) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/pertumbuhan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tanaman_id: parseInt(formData.tanaman_id),
          tanggal:    formData.tanggal,
          tinggi_cm:  parseFloat(formData.tinggi),
          catatan:    formData.catatan || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? 'Gagal menyimpan');
      }
      showToast('Data pertumbuhan berhasil disimpan!', 'success');
      setFormData(prev => ({ ...prev, tanggal: '', tinggi: '', catatan: '' }));
      await fetchAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="mb-8">
        <h2 className="text-3xl font-extrabold text-blue-900">
          JAGASU <span className="text-emerald-500 text-lg font-medium ml-2">| Catatan Pertumbuhan</span>
        </h2>
        <p className="text-slate-500">Pantau perkembangan tinggi tanaman dari waktu ke waktu.</p>
      </div>

      {loadingPage ? (
        <div className="flex items-center justify-center h-64 text-slate-400 gap-3">
          <Loader2 size={24} className="animate-spin" /> Memuat data…
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* KOLOM KIRI: Form */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden sticky top-8">
              <div className="p-5 border-b border-slate-100 bg-blue-900">
                <h3 className="font-bold text-white flex items-center gap-2">
                  <Sprout size={18} /> Input Data Pertumbuhan
                </h3>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Pilih Tanaman</label>
                  {tanamanList.length === 0 ? (
                    <p className="text-slate-400 text-sm">Belum ada tanaman di database.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {tanamanList.map((t, i) => (
                        <label
                          key={t.id}
                          className={`cursor-pointer rounded-xl border-2 p-3 flex items-center justify-center text-sm font-bold transition-all text-center ${
                            formData.tanaman_id === String(t.id)
                              ? 'bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                          }`}
                          style={formData.tanaman_id === String(t.id) ? { borderColor: COLORS[i % COLORS.length] } : {}}
                        >
                          <input
                            type="radio"
                            name="tanaman_id"
                            value={String(t.id)}
                            checked={formData.tanaman_id === String(t.id)}
                            onChange={handleChange}
                            className="hidden"
                          />
                          {t.nama_tanaman}
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Tanggal Pengukuran</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Calendar size={16} />
                    </div>
                    <input
                      type="date"
                      name="tanggal"
                      value={formData.tanggal}
                      onChange={handleChange}
                      required
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Tinggi Tanaman (cm)</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Ruler size={16} />
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="9999"
                      name="tinggi"
                      value={formData.tinggi}
                      onChange={handleChange}
                      required
                      placeholder="Contoh: 15.5"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Catatan <span className="font-normal text-slate-400">(opsional)</span>
                  </label>
                  <textarea
                    name="catatan"
                    value={formData.catatan}
                    onChange={handleChange}
                    rows={2}
                    placeholder="Contoh: setelah pemupukan"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 resize-none text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving || tanamanList.length === 0}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  {saving
                    ? <><Loader2 size={16} className="animate-spin" /> Menyimpan…</>
                    : <><Save size={16} /> Simpan Data</>
                  }
                </button>
              </form>

              {tanamanList.length > 0 && (
                <div className="px-6 pb-6">
                  <div className="border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Tinggi terakhir</p>
                    <div className="space-y-2">
                      {tanamanList.map((t, i) => {
                        const latest = getLatestHeight(growthRows, t.id);
                        return (
                          <div key={t.id} className="flex justify-between items-center text-sm">
                            <span className="font-medium" style={{ color: COLORS[i % COLORS.length] }}>
                              {t.nama_tanaman}
                            </span>
                            <span className="font-bold text-slate-700">
                              {latest != null ? `${parseFloat(latest).toFixed(1)} cm` : '—'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* KOLOM KANAN: Grafik */}
          <div className="lg:col-span-2 space-y-6">
            {chartData.length === 0 ? (
              <div className="bg-white rounded-2xl border border-blue-100 flex items-center justify-center h-48 text-slate-400 text-sm">
                Belum ada data pertumbuhan. Tambahkan lewat form di kiri.
              </div>
            ) : (
              <>
                {/* Grafik perbandingan */}
                <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden">
                  <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <TrendingUp size={18} className="text-purple-500" /> Perbandingan pertumbuhan
                    </h3>
                    <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-1 rounded font-bold uppercase">cm</span>
                  </div>
                  <div className="p-5 h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="tanggal" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} dy={8} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                        <Legend iconType="circle" />
                        {tanamanList.map((t, i) => (
                          <Line
                            key={t.id}
                            type="monotone"
                            dataKey={t.nama_tanaman}
                            stroke={COLORS[i % COLORS.length]}
                            strokeWidth={3}
                            dot={{ r: 4 }}
                            activeDot={{ r: 7 }}
                            connectNulls
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Grafik individu */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {tanamanList.map((t, i) => {
                    const color = COLORS[i % COLORS.length];
                    const gradientId = `gradient_${t.id}`;
                    const individualData = chartData
                      .filter(d => d[t.nama_tanaman] != null)
                      .map(d => ({ tanggal: d.tanggal, tinggi: d[t.nama_tanaman] }));

                    return (
                      <div key={t.id} className="bg-white rounded-2xl border border-blue-100 overflow-hidden">
                        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                          <h3 className="font-bold text-sm" style={{ color }}>{t.nama_tanaman}</h3>
                          <span className="text-xs text-slate-400">{individualData.length} data</span>
                        </div>
                        {individualData.length === 0 ? (
                          <div className="h-[200px] flex items-center justify-center text-slate-300 text-sm">
                            Belum ada data
                          </div>
                        ) : (
                          <div className="p-4 h-[220px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={individualData}>
                                <defs>
                                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%"  stopColor={color} stopOpacity={0.25} />
                                    <stop offset="95%" stopColor={color} stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="tanggal" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} dy={8} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} width={30} />
                                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                                <Area
                                  type="monotone"
                                  dataKey="tinggi"
                                  name={`${t.nama_tanaman} (cm)`}
                                  stroke={color}
                                  strokeWidth={3}
                                  fillOpacity={1}
                                  fill={`url(#${gradientId})`}
                                  connectNulls
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Tabel riwayat */}
                <div className="bg-white rounded-2xl border border-blue-100 overflow-hidden">
                  <div className="p-5 border-b border-slate-100">
                    <h3 className="font-bold text-slate-800">Riwayat pengukuran</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase">Tanggal</th>
                          <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase">Tanaman</th>
                          <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase">Tinggi</th>
                          <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase">Catatan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...growthRows]
                          .sort((a, b) => extractIsoDate(b.tanggal).localeCompare(extractIsoDate(a.tanggal)))
                          .slice(0, 20)
                          .map((row, idx) => {
                            const tIdx = tanamanList.findIndex(t => t.id === row.tanaman_id);
                            const color = COLORS[tIdx % COLORS.length] ?? '#64748b';
                            const iso = extractIsoDate(row.tanggal);
                            const tglDisplay = formatTanggalPanjang(iso);
                            return (
                              <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                                <td className="px-5 py-3 text-slate-600">{tglDisplay}</td>
                                <td className="px-5 py-3 font-medium" style={{ color }}>{row.nama_tanaman}</td>
                                <td className="px-5 py-3 font-bold text-slate-800">{parseFloat(row.tinggi_cm).toFixed(1)} cm</td>
                                <td className="px-5 py-3 text-slate-400 text-xs">{row.catatan ?? '—'}</td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                    {growthRows.length > 20 && (
                      <p className="text-xs text-slate-400 text-center py-3">
                        Menampilkan 20 data terbaru dari {growthRows.length} total.
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}