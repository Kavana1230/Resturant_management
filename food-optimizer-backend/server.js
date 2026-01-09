import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { loadBERT } from './bertSentiment.js';
import { exec } from "child_process";
import path from "path";    
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = 5000;
const PYTHON_PATH =
  "C:\\Users\\LENOVO\\OneDrive\\Desktop\\final-project\\food-optimizer-backend\\venv\\Scripts\\python.exe";
const SCRIPT_PATH = path.join(__dirname, "project", "arima_model.py");

app.use(cors());
app.use(express.json());

// ==================== DATABASE ====================
const db = new sqlite3.Database('./dataset/food_reviews.db', err => {
  if (err) console.error(err.message);
  else console.log('✅ Connected to SQLite');
});

// ==================== UTIL ====================
function getDateCondition(period) {
  switch (period) {
    case 'week':
      return "date(review_date) >= date('now','-7 days')";
    case 'month':
      return "date(review_date) >= date('now','-30 days')";
    case 'year':
      return "date(review_date) >= date('now','-365 days')";
    default:
      return '1=1';
  }
}
//armina model//
app.get("/forecast/:food", (req, res) => {
  const foodItem = req.params.food;

  const command = `"${PYTHON_PATH}" "${SCRIPT_PATH}" "${foodItem}"`;

  exec(command, (error, stdout, stderr) => {
  console.log("---- PYTHON STDOUT ----");
  console.log(stdout);

  console.log("---- PYTHON STDERR ----");
  console.log(stderr);

  if (error) {
    console.error("❌ Python execution error:", error);
    return res.status(500).json({ error: "Forecast failed" });
  }

  try {
    res.json(JSON.parse(stdout));
  } catch {
    res.status(500).json({ error: "Invalid Python output" });
  }
});
});
// ==================== OUTLETS ====================
app.get('/api/restaurants', (req, res) => {
  db.all(`SELECT DISTINCT outlet_loc FROM reviews`, [], (err, rows) => {
    if (err) return res.status(500).json({ success: false });

    res.json({
      success: true,
      data: rows.map(r => ({
        id: r.outlet_loc,
        name: 'KFC',
        location: r.outlet_loc
      }))
    });
  });
});

// ==================== LINE CHART ====================
app.get('/api/charts/reviews-trend', (req, res) => {
  const { outlet, period } = req.query;

  const dateGroup =
    period === 'year'
      ? "strftime('%Y-%m', review_date)"
      : period === 'month'
      ? "strftime('%Y-%m-%d', review_date)"
      : "strftime('%Y-%W', review_date)";

  const outletFilter = outlet !== 'all' ? `AND outlet_loc = ?` : '';
  const params = outlet !== 'all' ? [outlet] : [];

  const query = `
    SELECT ${dateGroup} AS label, COUNT(*) AS count
    FROM reviews
    WHERE review_date IS NOT NULL
    ${outletFilter}
    GROUP BY label
    ORDER BY label
  `;

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json(err);
    res.json(rows);
  });
});

// ==================== BAR CHART ====================
app.get('/api/charts/ratings-by-outlet', (req, res) => {
  db.all(
    `SELECT outlet_loc AS outlet, ROUND(AVG(rating),2) AS avgRating
     FROM reviews
     GROUP BY outlet_loc`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json(err);
      res.json(rows);
    }
  );
});

// ==================== KEYWORDS ====================
app.get('/api/keywords', (req, res) => {
  const { outlet } = req.query;
  const filter = outlet !== 'all' ? `WHERE outlet_loc = ?` : '';
  const params = outlet !== 'all' ? [outlet] : [];

  db.all(`SELECT review_text FROM reviews ${filter}`, params, (err, rows) => {
    if (err) return res.status(500).json(err);

    const stopWords = ['the','is','and','was','to','for','of','very'];
    const freq = {};

    rows.forEach(r => {
      r.review_text?.toLowerCase().split(/\W+/).forEach(word => {
        if (word.length > 3 && !stopWords.includes(word)) {
          freq[word] = (freq[word] || 0) + 1;
        }
      });
    });

    const result = Object.entries(freq)
      .map(([word, count]) => ({ word, count }))
      .sort((a,b) => b.count - a.count)
      .slice(0, 30);

    res.json(result);
  });
});

// ==================== DASHBOARD DATA ====================
app.get('/api/dashboard-data', async (req, res) => {
  try {
    const { restaurant, period } = req.query;

    const dateCondition = getDateCondition(period);
    const outletFilter = restaurant !== 'all' ? `AND outlet_loc = ?` : '';
    const params = restaurant !== 'all' ? [restaurant] : [];

    const baseWhere = `WHERE ${dateCondition} ${outletFilter}`;

    // TOTAL + AVG + SENTIMENT
    const stats = await new Promise((resolve, reject) => {
      db.get(
        `
        SELECT
          COUNT(*) AS total,
          AVG(rating) AS avgRating,
          SUM(CASE WHEN rating >= 4 THEN 1 ELSE 0 END) AS positive,
          SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS neutral,
          SUM(CASE WHEN rating <= 2 THEN 1 ELSE 0 END) AS negative
        FROM reviews ${baseWhere}
        `,
        params,
        (err, row) => (err ? reject(err) : resolve(row))
      );
    });

    // RECENT REVIEWS
    const reviews = await new Promise((resolve, reject) => {
      db.all(
        `
        SELECT review_text, rating, outlet_loc
        FROM reviews ${baseWhere}
        ORDER BY date(review_date) DESC
        LIMIT 20
        `,
        params,
        (err, rows) => (err ? reject(err) : resolve(rows))
      );
    });

    // BERT SENTIMENT
   // BERT SENTIMENT
const model = await loadBERT();
const recentReviews = [];

for (const r of reviews) {
  try {
    const output = await model(r.review_text);

    recentReviews.push({
      comment: r.review_text,
      rating: r.rating,
      restaurant_name: r.outlet_loc,
      sentiment: output[0].label.toLowerCase(),
      confidence: output[0].score
    });
  } catch {
    recentReviews.push({
      comment: r.review_text,
      rating: r.rating,
      restaurant_name: r.outlet_loc,
      sentiment:
        r.rating >= 4 ? 'positive' :
        r.rating === 3 ? 'neutral' : 'negative',
      confidence: null
    });
  }
}

    // NPS
    const npsScore =
      stats.total === 0
        ? 0
        : Math.round(((stats.positive - stats.negative) / stats.total) * 100);

    // Waste Risk
    const wasteRisk = Math.round(
      stats.negative * 0.6 + stats.neutral * 0.3 + stats.positive * 0.1
    );

    res.json({
      success: true,
      data: {
        totalReviews: stats.total,
        avgRating: stats.avgRating || 0,
        sentimentCounts: {
          positive: stats.positive,
          neutral: stats.neutral,
          negative: stats.negative
        },
        npsData: {
          promoters: stats.positive,
          passives: stats.neutral,
          detractors: stats.negative,
          totalReviews: stats.total,
          score: npsScore
        },
        wasteRisk,
        recentReviews,
        locationName: restaurant === 'all' ? 'All Locations' : restaurant
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false });
  }
});

// ==================== SERVER ====================
app.listen(PORT, () => {
  console.log(`🚀 Backend running at http://localhost:${PORT}`);
});