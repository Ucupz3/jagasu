import React from 'react';
import { NavLink } from "react-router-dom";
import { LayoutDashboard, Sprout, Table, BarChart3 } from "lucide-react";

export default function Sidebar() {
    // Helper function untuk styling class aktif dan hover
    const linkStyle = ({ isActive }) => 
        `flex items-center gap-3 p-3 rounded-xl transition-all duration-200 ${
            isActive 
            ? "bg-blue-900 text-white shadow-md shadow-blue-200" // Saat Aktif (Warna Dominan Biru)
            : "text-slate-600 hover:bg-blue-50 hover:text-blue-700" // Saat Tidak Aktif
        }`;

    return (
        <aside className="w-64 bg-white border-r fixed border-blue-100 min-h-screen p-6">
            <div className="flex flex-col items-center pb-10">
                <img src="/logos.png" alt="Logo" className="w-40 h-auto" />
                <div className="h-1 w-12 bg-emerald-500 rounded-full mt-2"></div>
            </div>

            <nav className="flex flex-col gap-2 font-medium">
                <NavLink to="/" className={linkStyle}>
                    <LayoutDashboard size={20} /> 
                    <span>Dashboard</span>
                </NavLink>

                <NavLink to="/pertumbuhan" className={linkStyle}>
                    <Sprout size={20} /> 
                    <span>Pertumbuhan</span>
                </NavLink>

                <NavLink to="/datalog" className={linkStyle}>
                    <Table size={20} /> 
                    <span>Data Log</span>
                </NavLink>

                <NavLink to="/analisis" className={linkStyle}>
                    <BarChart3 size={20} /> 
                    <span>Analisis</span>
                </NavLink>
            </nav>

            {/* Tambahan: Info Footer Sidebar (Opsional) */}
            <div className="mt-auto pt-10">
                <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                    <p className="text-[10px] uppercase font-bold text-emerald-700 mb-1">System Status</p>
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                        <span className="text-xs font-semibold text-emerald-900">All Systems Online</span>
                    </div>
                </div>
            </div>
        </aside>
    );
}