import { Routes, Route } from "react-router-dom";
import Dashboard from "../pages/Dashboard";
import Pertumbuhan from "../pages/Pertumbuhan";
import DataLog from "../pages/DataLog";
import Analisis from "../pages/Analisis";

export default function AppRoutes() {
    return (
        <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/pertumbuhan" element={<Pertumbuhan />} />
        <Route path="/datalog" element={<DataLog />} />
        <Route path="/analisis" element={<Analisis />} />
        </Routes>
    );
}