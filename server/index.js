import express from "express";
import cors from "cors";
import db from "./db.js";

const app = express();

app.use(cors());
app.use(express.json());

/* ===============================
   ROOT
================================ */
app.get("/", (req, res) => {
  res.send("Backend JAGASU jalan 🔥");
});

/* ===============================
   TANAMAN
================================ */

app.get("/api/tanaman", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM tanaman ORDER BY created_at DESC");
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/tanaman", async (req, res) => {
  try {
    const { nama_tanaman, media_tanam, lokasi, tanggal_tanam } = req.body;

    if (!nama_tanaman || !media_tanam) {
      return res.status(400).json({ error: "nama_tanaman dan media_tanam wajib diisi" });
    }

    const [result] = await db.query(
      `INSERT INTO tanaman (nama_tanaman, media_tanam, lokasi, tanggal_tanam) VALUES (?, ?, ?, ?)`,
      [nama_tanaman, media_tanam, lokasi ?? null, tanggal_tanam ?? null]
    );

    res.json({ message: "Tanaman berhasil ditambah", id: result.insertId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/* ===============================
   SENSOR DATA
================================ */

app.get("/api/sensor", async (req, res) => {
  try {
    const { tanaman_id, limit = 100 } = req.query;

    let query = `
      SELECT sensor_data.*, tanaman.nama_tanaman
      FROM sensor_data
      JOIN tanaman ON sensor_data.tanaman_id = tanaman.id
    `;
    const params = [];

    if (tanaman_id) {
      query += ` WHERE sensor_data.tanaman_id = ?`;
      params.push(tanaman_id);
    }

    query += ` ORDER BY waktu DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/sensor/:tanaman_id", async (req, res) => {
  try {
    const { tanaman_id } = req.params;
    const { limit = 50 } = req.query;

    const [rows] = await db.query(
      `SELECT * FROM sensor_data WHERE tanaman_id = ? ORDER BY waktu DESC LIMIT ?`,
      [tanaman_id, parseInt(limit)]
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/sensor", async (req, res) => {
  try {
    const { tanaman_id, suhu, kelembaban } = req.body;

    if (!tanaman_id || suhu == null || kelembaban == null) {
      return res.status(400).json({ error: "tanaman_id, suhu, dan kelembaban wajib diisi" });
    }

    const [batas] = await db.query(
      "SELECT * FROM batas_kondisi WHERE tanaman_id = ?",
      [tanaman_id]
    );

    let status = "Normal";

    if (batas.length > 0) {
      const b = batas[0];
      if (suhu > b.suhu_max)               status = "Panas";
      else if (suhu < b.suhu_min)          status = "Dingin";
      else if (kelembaban > b.kelembaban_max) status = "Lembab";
      else if (kelembaban < b.kelembaban_min) status = "Butuh Air";
    }

    await db.query(
      `INSERT INTO sensor_data (tanaman_id, suhu, kelembaban, status_kondisi) VALUES (?, ?, ?, ?)`,
      [tanaman_id, suhu, kelembaban, status]
    );

    res.json({ message: "Data sensor masuk", status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/* ===============================
   BATAS KONDISI
================================ */

app.get("/api/batas/:tanaman_id", async (req, res) => {
  try {
    const { tanaman_id } = req.params;
    const [rows] = await db.query(
      "SELECT * FROM batas_kondisi WHERE tanaman_id = ?",
      [tanaman_id]
    );
    res.json(rows[0] ?? null);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/batas", async (req, res) => {
  try {
    const { tanaman_id, suhu_min, suhu_max, kelembaban_min, kelembaban_max } = req.body;

    if (!tanaman_id) {
      return res.status(400).json({ error: "tanaman_id wajib diisi" });
    }

    await db.query(
      `INSERT INTO batas_kondisi (tanaman_id, suhu_min, suhu_max, kelembaban_min, kelembaban_max)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         suhu_min = VALUES(suhu_min),
         suhu_max = VALUES(suhu_max),
         kelembaban_min = VALUES(kelembaban_min),
         kelembaban_max = VALUES(kelembaban_max)`,
      [tanaman_id, suhu_min ?? 18, suhu_max ?? 35, kelembaban_min ?? 40, kelembaban_max ?? 80]
    );

    res.json({ message: "Batas kondisi disimpan" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/* ===============================
   PERTUMBUHAN  ← BARU
================================ */

// GET semua data pertumbuhan, digabung per tanggal untuk semua tanaman
// Response: [{ tanggal, [nama_tanaman]: tinggi_cm, ... }, ...]
app.get("/api/pertumbuhan", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        p.tanggal,
        p.tinggi_cm,
        p.catatan,
        p.tanaman_id,
        t.nama_tanaman
      FROM pertumbuhan p
      JOIN tanaman t ON p.tanaman_id = t.id
      ORDER BY p.tanggal ASC
    `);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET pertumbuhan per tanaman
app.get("/api/pertumbuhan/:tanaman_id", async (req, res) => {
  try {
    const { tanaman_id } = req.params;
    const [rows] = await db.query(
      `SELECT * FROM pertumbuhan WHERE tanaman_id = ? ORDER BY tanggal ASC`,
      [tanaman_id]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST simpan/update data pertumbuhan (upsert per tanaman+tanggal)
app.post("/api/pertumbuhan", async (req, res) => {
  try {
    const { tanaman_id, tanggal, tinggi_cm, catatan } = req.body;

    if (!tanaman_id || !tanggal || tinggi_cm == null) {
      return res.status(400).json({ error: "tanaman_id, tanggal, dan tinggi_cm wajib diisi" });
    }

    if (tinggi_cm <= 0 || tinggi_cm > 9999) {
      return res.status(400).json({ error: "tinggi_cm harus antara 0–9999 cm" });
    }

    await db.query(
      `INSERT INTO pertumbuhan (tanaman_id, tanggal, tinggi_cm, catatan)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         tinggi_cm = VALUES(tinggi_cm),
         catatan   = VALUES(catatan)`,
      [tanaman_id, tanggal, tinggi_cm, catatan ?? null]
    );

    res.json({ message: "Data pertumbuhan disimpan" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE hapus satu record pertumbuhan
app.delete("/api/pertumbuhan/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await db.query("DELETE FROM pertumbuhan WHERE id = ?", [id]);
    res.json({ message: "Data pertumbuhan dihapus" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/* ===============================
   SERVER
================================ */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT} 🚀`);
});