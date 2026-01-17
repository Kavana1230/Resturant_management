import express from "express";
import cors from "cors";
import sqlite3 from "sqlite3";
import { exec } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";

import { loadBERT } from "./bertSentiment.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// const multer = require('multer');
const dbPath = path.join(process.cwd(), "dataset", "food_optimizer.db");

const upload = multer({ storage: multer.memoryStorage() });
const app = express();
const PORT = 5000;
sqlite3.verbose();
/* ================= CONFIG ================= */
const PYTHON_PATH =
  "C:\\Users\\LENOVO\\OneDrive\\Desktop\\final-project\\food-optimizer-backend\\venv\\Scripts\\python.exe";
const SCRIPT_PATH = path.join(__dirname, "project", "arima_model.py");

app.use(cors());
app.use(express.json());

/* ================= SQLITE ================= */
// Reviews DB (sentiment, charts)
const db = new sqlite3.Database(
  "./dataset/food_reviews.db",
  err => {
    if (err) console.error(err.message);
    else console.log("✅ Connected to food_reviews.db");
  }
);

// Food Optimizer DB (restaurants, surplus_food, public impact)
const optimizerDB = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("❌ SQLite connection error:", err.message);
  } else {
    console.log("✅ Connected to food_optimizer.db");
  }
});
/* ================= HELPERS ================= */

// Normalize outlet names
function normalizeLocation(loc) {
  if (!loc) return null;
  if (loc.startsWith("Forum Mall")) return "Forum Mall (Mangalore)";
  return loc.trim();
}

// Date filter
function isWithinPeriod(dateStr, period) {
  if (!dateStr) return false;

  // IMPORTANT: year = show all historical data
  if (period === "year") return true;

  const [d, m, y] = dateStr.split("/").map(Number);
  const reviewDate = new Date(y, m - 1, d);
  const now = new Date();

  const diffDays = (now - reviewDate) / (1000 * 60 * 60 * 24);

  if (period === "week") return diffDays <= 7;
  if (period === "month") return diffDays <= 30;

  return true;
}

/* ================= FORECAST ================= */
app.get("/forecast/:food", (req, res) => {
  const command = `"${PYTHON_PATH}" "${SCRIPT_PATH}" "${req.params.food}"`;

  exec(command, (err, stdout) => {
    if (err) return res.status(500).json({ error: "Forecast failed" });
    try {
      res.json(JSON.parse(stdout));
    } catch {
      res.status(500).json({ error: "Invalid Python output" });
    }
  });
});

/* ================= RESTAURANTS ================= */
app.get("/api/restaurants", (req, res) => {
  db.all("SELECT DISTINCT outlet_location FROM reviews", [], (err, rows) => {
    if (err) return res.status(500).json({ success: false });

    const cleaned = new Set();

    rows.forEach(r => {
      let loc = r.outlet_location;

      if (!loc) return;

      //  remove header junk
      if (loc.toLowerCase().includes("outlet_location")) return;

      // normalize Forum Mall
      if (loc.startsWith("Forum Mall")) {
        cleaned.add("Forum Mall (Mangalore)");
        return;
      }

      // normalize City Centre
      if (loc.startsWith("City Centre")) {
        cleaned.add("City Centre (Mangalore)");
        return;
      }

      cleaned.add(loc.trim());
    });

    res.json({
      success: true,
      data: Array.from(cleaned).map(loc => ({
        id: loc,
        location: loc   // clean text only
      }))
    });
  });
});

/* ================= REVIEWS TREND ================= */
app.get("/api/charts/reviews-trend", (req, res) => {
  const { outlet, period } = req.query;

  db.all(
    "SELECT review_date, outlet_location FROM reviews",
    [],
    (err, rows) => {
      if (err) return res.status(500).json(err);

      const trend = {};

      rows.forEach(r => {
        const loc = normalizeLocation(r.outlet_location);
        if (!loc) return;

        if (
          outlet &&
          outlet !== "all" &&
          outlet !== "All Locations" &&
          loc !== outlet
        ) return;

        if (!isWithinPeriod(r.review_date, period)) return;

        const parts = r.review_date.split("/");

if (parts.length !== 3) return; // skip bad dates

const d = Number(parts[0]);
const m = Number(parts[1]);
const y = Number(parts[2]);

if (!y || isNaN(y)) return; // skip invalid year

let label;
if (period === "week") {
  label = r.review_date;          // daily
} else if (period === "month") {
  label = `${m}/${y}`;            // monthly
} else {
  label = String(y);              // yearly
}
                        // yearly

        trend[label] = (trend[label] || 0) + 1;
      });

      const result = Object.entries(trend).map(([label, count]) => ({
        label,
        count
      }));

      res.json(result);
    }
  );
});

/* ================= RATINGS BY OUTLET ================= */
app.get("/api/charts/ratings-by-outlet", (req, res) => {
  db.all(
    "SELECT outlet_location, rating FROM reviews",
    [],
    (err, rows) => {
      if (err) return res.status(500).json(err);

      const map = {};

      rows.forEach(r => {
        const loc = normalizeLocation(r.outlet_location);
        if (!loc) return;
        if (loc.toLowerCase() === "outlet_location") return;
        
        if (!loc) return;
        map[loc] ??= [];
        map[loc].push(r.rating);
      });

      res.json(
        Object.entries(map).map(([outlet, ratings]) => ({
          outlet,
          avgRating: Number(
            (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2)
          )
        }))
      );
    }
  );
});


app.get("/api/keywords", (req, res) => {
  let { outlet } = req.query;

  // 🧹 CLEAN UI VALUE (remove "- KFC" if present)
  if (outlet) {
    outlet = outlet.replace("- KFC", "").trim();
  }

  db.all(
    "SELECT review_text, outlet_location FROM reviews",
    [],
    (err, rows) => {
      if (err) return res.status(500).json(err);

      const stopWords = ["the","is","and","was","to","for","of","very"];
      const freq = {};

      rows.forEach(r => {
        const loc = normalizeLocation(r.outlet_location);
        if (!loc) return;

        // ✅ CORRECT FILTER
        if (
          outlet &&
          outlet !== "all" &&
          outlet !== "All Locations" &&
          loc !== outlet
        ) return;

        if (!r.review_text || r.review_text.length < 3) return;

        r.review_text
          .toLowerCase()
          .split(/\W+/)
          .forEach(word => {
            if (word.length > 3 && !stopWords.includes(word)) {
              freq[word] = (freq[word] || 0) + 1;
            }
          });
      });

      const result = Object.entries(freq)
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 30);

      res.json(result);
    }
  );
});

app.get("/api/dashboard-data", async (req, res) => {
  try {
    const { restaurant, period } = req.query;

    db.all(
      "SELECT review_text, rating, review_date, outlet_location FROM reviews",
      [],
      async (err, rows) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ success: false });
        }

        // 🔹 FILTER DATA
        const filtered = rows.filter(r => {
          const loc = normalizeLocation(r.outlet_location);
          if (!loc) return false;

          if (
            restaurant &&
            restaurant !== "all" &&
            restaurant !== "All Locations" &&
            loc !== restaurant
          ) return false;

          return isWithinPeriod(r.review_date, period);
        });

        // 🔹 BASIC STATS
        const total = filtered.length;

        const avgRating =
          total === 0
            ? 0
            : filtered.reduce((sum, r) => sum + r.rating, 0) / total;

        const positive = filtered.filter(r => r.rating >= 4).length;
        const neutral  = filtered.filter(r => r.rating === 3).length;
        const negative = filtered.filter(r => r.rating <= 2).length;

        // 🔹 RECENT REVIEWS (BERT)
        const model = await loadBERT();
        const recentReviews = [];

        for (const r of filtered.slice(0, 20)) {
          try {
            const out = await model(r.review_text);
            recentReviews.push({
              comment: r.review_text,
              rating: r.rating,
              restaurant_name: normalizeLocation(r.outlet_location),
              sentiment: out[0].label.toLowerCase(),
              confidence: out[0].score
            });
          } catch {
            recentReviews.push({
              comment: r.review_text,
              rating: r.rating,
              restaurant_name: normalizeLocation(r.outlet_location),
              sentiment:
                r.rating >= 4 ? "positive" :
                r.rating === 3 ? "neutral" : "negative",
              confidence: null
            });
          }
        }

        // 🔹 NPS SCORE
        const npsScore =
          total === 0
            ? 0
            : Math.round(((positive - negative) / total) * 100);

        // 🔹 WASTE RISK
        const wasteRisk = Math.round(
          negative * 0.6 + neutral * 0.3 + positive * 0.1
        );

        // 🔹 RESPONSE
        res.json({
          success: true,
          data: {
            totalReviews: total,
            avgRating: Number(avgRating.toFixed(2)),
            sentimentCounts: {
              positive,
              neutral,
              negative
            },
            npsData: {
              promoters: positive,
              passives: neutral,
              detractors: negative,
              totalReviews: total,
              score: npsScore
            },
            wasteRisk,
            recentReviews,
            locationName:
              restaurant && restaurant !== "all"
                ? restaurant
                : "All Locations"
          }
        });
      }
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false });
  }

});
//this is for new module 
// VIEW AVAILABLE SURPLUS FOOD
app.get("/api/surplus-food", (req, res) => {
  optimizerDB.all(
    "SELECT * FROM surplus_food WHERE status='available'",
    [],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res.json([]);
      }
      res.json(rows);
    }
  );
});

// ADD SURPLUS FOOD
app.post("/api/surplus-food", (req, res) => {
  const {
    restaurant_name,
    location,
    food_type,
    quantity,
    category,
    pickup_time
  } = req.body;

  optimizerDB.run(
    `
    INSERT INTO surplus_food
    (restaurant_name, location, food_type, quantity, category, pickup_time, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'Collected', DATE('now'))
    `,
    [restaurant_name, location, food_type, quantity, category, pickup_time],
    function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: "Insert failed" });
      }
      res.json({ success: true, id: this.lastID });
    }
  );
});

// ADD SURPLUS FOOD (Restaurant)
app.get("/api/surplus-food", (req, res) => {
  db.all(
    "SELECT * FROM surplus_food WHERE status='available'",
    [],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res.json([]);
      }
      res.json(rows || []);
    }
  );
});

app.post("/api/surplus-food", (req, res) => {
  const {
    restaurant_name,
    location,
    food_type,
    quantity,
    category,
    pickup_time
  } = req.body;

  db.run(
    `INSERT INTO surplus_food
     (restaurant_name, location, food_type, quantity, category, pickup_time, status)
     VALUES (?, ?, ?, ?, ?, ?, 'available')`,
    [restaurant_name, location, food_type, quantity, category, pickup_time],
    function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: "Insert failed" });
      }
      res.json({ success: true, id: this.lastID });
    }
  );
});
app.put("/api/surplus-food/:id", (req, res) => {
  db.run(
    "UPDATE surplus_food SET status='collected' WHERE id=?",
    [req.params.id],
    err => {
      if (err) return res.status(500).json({ error: "Update failed" });
      res.json({ success: true });
    }
  );
});
//app 
app.get("/api/public-impact", (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const startOfMonth = today.slice(0, 7) + "-01";

  optimizerDB.get(
    `SELECT COALESCE(SUM(quantity),0) AS total
     FROM surplus_food
     WHERE DATE(created_at)=? AND status='Collected'`,
    [today],
    (err, todayRow) => {

      optimizerDB.get(
        `SELECT COALESCE(SUM(quantity),0) AS total
         FROM surplus_food
         WHERE DATE(created_at)>=? AND status='Collected'`,
        [startOfMonth],
        (err, monthRow) => {

          optimizerDB.get(
            `SELECT COALESCE(SUM(quantity),0) AS total
             FROM surplus_food WHERE status='Collected'`,
            [],
            (err, totalRow) => {

              optimizerDB.get(
                `SELECT COUNT(DISTINCT restaurant_name) AS count
                 FROM surplus_food WHERE status='Collected'`,
                [],
                (err, restaurantRow) => {

                  optimizerDB.all(
                    `SELECT category, SUM(quantity) AS kg
                     FROM surplus_food
                     WHERE status='Collected'
                     GROUP BY category`,
                    [],
                    (err, categoryRows) => {

                      optimizerDB.all(
                        `SELECT DATE(created_at) AS date,
                                SUM(quantity) AS totalKg
                         FROM surplus_food
                         WHERE status='Collected'
                         AND DATE(created_at) >= DATE('now','-7 days')
                         GROUP BY DATE(created_at)
                         ORDER BY date DESC`,
                        [],
                        (err, dailyRows) => {

                          optimizerDB.all(
                            `SELECT restaurant_name,
                                    SUM(quantity) AS totalKg,
                                    COUNT(*) AS donations
                             FROM surplus_food
                             WHERE status='Collected'
                             GROUP BY restaurant_name
                             ORDER BY totalKg DESC
                             LIMIT 5`,
                            [],
                            (err, topRows) => {

                              const totalKg = totalRow?.total || 0;
                              const totalMeals = Math.round(totalKg * 8);

                              res.json({
                                todayFoodKg: todayRow?.total || 0,
                                monthlyFoodKg: monthRow?.total || 0,
                                totalFoodKg: totalKg,
                                totalMeals,
                                restaurants: restaurantRow?.count || 0,
                                co2Saved: Math.round(totalKg * 2.5),
                                wasteReductionPercent:
                                  totalKg > 0
                                    ? Math.round((totalKg / 1000) * 100)
                                    : 0,
                                categoryDistribution: categoryRows || [],
                                dailyReport: dailyRows || [],
                                topRestaurants: topRows || [],
                                peakDay: dailyRows?.[0] || null,
                                lastUpdated: new Date().toISOString(),
                                dataCoverage:
                                  dailyRows.length > 0
                                    ? `${dailyRows.length}/7 days`
                                    : "No data",
                                beneficiaries: [
                                  "Local Food Banks",
                                  "Shelters",
                                  "Community Kitchens",
                                  "Orphanages"
                                ],
                                mealsPerDay:
                                  totalMeals > 0
                                    ? Math.round(totalMeals / 30)
                                    : 0
                              });
                            }
                          );
                        }
                      );
                    }
                  );
                }
              );
            }
          );
        }
      );
    }
  );
});



//surplus analytics
// app.get("/api/surplus-analytics", (req, res) => {
//   db.all(
//     "SELECT quantity, category FROM surplus_food WHERE status='collected'",
//     [],
//     (err, rows) => {
//       if (err) {
//         console.error(err);
//         return res.json({
//           totalFoodSaved: 0,
//           mealsServed: 0,
//           peopleFed: 0,
//           co2Saved: 0,
//           weeklyData: [],
//           categoryBreakdown: []
//         });
//       }

//       const totalFoodSaved = rows.reduce((s, r) => s + (r.quantity || 0), 0);

//       res.json({
//         totalFoodSaved,
//         mealsServed: totalFoodSaved * 2,
//         peopleFed: Math.round((totalFoodSaved * 2) / 3),
//         co2Saved: Math.round(totalFoodSaved * 2.5),
//         weeklyData: [],
//         categoryBreakdown: []
//       });
//     }
//   );
// });





/* ================= SERVER ================= */
app.listen(PORT, () => {
  console.log(`🚀 Backend running at http://localhost:${PORT}`);
}); 
