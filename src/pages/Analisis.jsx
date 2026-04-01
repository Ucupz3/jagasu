import React from 'react';
import { 
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  BarChart, Bar, Legend
} from 'recharts';
import { BrainCircuit, Activity, Thermometer, Droplets, Lightbulb, TrendingUp } from 'lucide-react';

// Mock Data Hasil Olahan (Misal dari API Python/Flask)
const analisisData = {
  rataRata: {
    suhuA: 27.8,
    suhuB: 28.5,
    lembabA: 52,
    lembabB: 55
  },
  // Data untuk Korelasi: Suhu vs Pertumbuhan (Tinggi dalam cm)
  korelasi: [
    { suhu: 24, tinggi: 5, tipe: 'A' },
    { suhu: 26, tinggi: 8, tipe: 'A' },
    { suhu: 28, tinggi: 12, tipe: 'A' },
    { suhu: 30, tinggi: 15, tipe: 'A' },
    { suhu: 31, tinggi: 20, tipe: 'A' },
    { suhu: 25, tinggi: 6, tipe: 'B' },
    { suhu: 27, tinggi: 9, tipe: 'B' },
    { suhu: 29, tinggi: 11, tipe: 'B' },
    { suhu: 32, tinggi: 14, tipe: 'B' },
    { suhu: 28, tinggi: 18, tipe: 'B' },
  ]
};

export default function Analisis() {
  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold text-blue-900">
          JAGASU <span className="text-purple-600 text-lg font-medium ml-2">| AI Analysis & Insights</span>
        </h2>
        <p className="text-slate-500">Hasil pemrosesan data statistik dan korelasi pertumbuhan tanaman.</p>
      </div>

      {/* Baris Atas: Rata-rata (Metrics) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard title="Rata-rata Suhu A" value={`${analisisData.rataRata.suhuA}°C`} icon={<Thermometer className="text-blue-600" />} color="bg-blue-100" />
        <StatCard title="Rata-rata Suhu B" value={`${analisisData.rataRata.suhuB}°C`} icon={<Thermometer className="text-emerald-600" />} color="bg-emerald-100" />
        <StatCard title="Kelembaban A" value={`${analisisData.rataRata.lembabA}%`} icon={<Droplets className="text-blue-600" />} color="bg-blue-100" />
        <StatCard title="Kelembaban B" value={`${analisisData.rataRata.lembabB}%`} icon={<Droplets className="text-emerald-600" />} color="bg-emerald-100" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Grafik Korelasi (Scatter Chart) */}
{/* Grafik Korelasi (Scatter Chart) - Diperbarui */}
<div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-blue-100 overflow-hidden">
  <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
    <h3 className="font-bold text-slate-800 flex items-center gap-2">
      <Activity size={18} className="text-purple-500" /> 
      Analisis Korelasi Suhu vs Tinggi
    </h3>
    <div className="flex gap-4 text-[10px] font-bold uppercase tracking-wider">
      <span className="flex items-center gap-1 text-blue-600">
        <span className="w-2 h-2 bg-blue-600 rounded-full"></span> Tanaman A
      </span>
      <span className="flex items-center gap-1 text-emerald-600">
        <span className="w-2 h-2 bg-emerald-600 rounded-full"></span> Tanaman B
      </span>
    </div>
  </div>
  
  <div className="p-6 h-[380px]">
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        
        {/* XAxis disesuaikan agar tidak mulai dari 0 */}
        <XAxis 
          type="number" 
          dataKey="suhu" 
          name="Suhu" 
          unit="°C" 
          domain={['dataMin - 2', 'dataMax + 2']} 
          axisLine={false} 
          tickLine={false}
          tick={{fill: '#64748b', fontSize: 12}}
          label={{ value: 'Suhu Lingkungan (°C)', position: 'bottom', offset: 0, fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
        />
        
        <YAxis 
          type="number" 
          dataKey="tinggi" 
          name="Tinggi" 
          unit="cm" 
          axisLine={false} 
          tickLine={false}
          tick={{fill: '#64748b', fontSize: 12}}
          label={{ value: 'Tinggi Tanaman (cm)', angle: -90, position: 'insideLeft', fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
        />
        
        <Tooltip 
          cursor={{ strokeDasharray: '3 3', stroke: '#cbd5e1' }}
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              const data = payload[0].payload;
              return (
                <div className="bg-white p-3 shadow-xl rounded-lg border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 mb-1">DATA POINT</p>
                  <p className="text-sm font-bold text-slate-800">Tanaman {data.tipe}</p>
                  <div className="mt-1 text-xs text-slate-600">
                    <p>Suhu: <span className="font-bold text-blue-600">{data.suhu}°C</span></p>
                    <p>Tinggi: <span className="font-bold text-emerald-600">{data.tinggi} cm</span></p>
                  </div>
                </div>
              );
            }
            return null;
          }}
        />

        <Scatter 
          name="Tanaman A" 
          data={analisisData.korelasi.filter(d => d.tipe === 'A')} 
          fill="#3b82f6" 
          line={{ stroke: '#3b82f6', strokeWidth: 1, strokeDasharray: '5 5' }} // Garis tren tipis
        />
        <Scatter 
          name="Tanaman B" 
          data={analisisData.korelasi.filter(d => d.tipe === 'B')} 
          fill="#10b981" 
          line={{ stroke: '#10b981', strokeWidth: 1, strokeDasharray: '5 5' }} // Garis tren tipis
        />
      </ScatterChart>
    </ResponsiveContainer>
  </div>
</div>

        {/* Kesimpulan Otomatis (Insights) */}
        <div className="lg:col-span-1 space-y-6">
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
                <p className="text-md leading-relaxed">
                  "Tanaman B menunjukkan pertumbuhan <span className="font-bold text-emerald-300">12% lebih cepat</span> dibandingkan Tanaman A pada rentang suhu ideal <span className="font-bold">28–30°C</span>."
                </p>
              </div>
              <div className="bg-white/10 p-4 rounded-xl backdrop-blur-sm">
                <p className="text-sm font-medium opacity-80 mb-1 flex items-center gap-2">
                  <TrendingUp size={14} /> Rekomendasi:
                </p>
                <p className="text-sm">
                  Pertahankan kelembaban di atas 50% untuk menjaga laju fotosintesis tetap maksimal pada siang hari.
                </p>
              </div>
            </div>
          </div>

          {/* Perbandingan Sederhana (Mini Bar Chart) */}
          <div className="bg-white rounded-2xl shadow-sm border border-blue-100 p-6">
             <h4 className="text-sm font-bold text-slate-700 mb-4 uppercase tracking-wider">Efisiensi Pertumbuhan</h4>
             <div className="h-[150px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[
                    { name: 'A', val: analisisData.rataRata.suhuA },
                    { name: 'B', val: analisisData.rataRata.suhuB }
                  ]}>
                    <Bar dataKey="val" radius={[4, 4, 0, 0]}>
                      <Cell fill="#3b82f6" />
                      <Cell fill="#10b981" />
                    </Bar>
                    <XAxis dataKey="name" hide />
                  </BarChart>
                </ResponsiveContainer>
             </div>
             <p className="text-[11px] text-slate-400 mt-2 text-center italic">Grafik komparatif performa media tanam</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Sub-component untuk Card Statistik
function StatCard({ title, value, icon, color }) {
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-blue-100 flex items-center gap-4">
      <div className={`${color} p-3 rounded-xl`}>
        {icon}
      </div>
      <div>
        <p className="text-xs font-bold text-slate-400 uppercase">{title}</p>
        <p className="text-xl font-black text-slate-800">{value}</p>
      </div>
    </div>
  );
}