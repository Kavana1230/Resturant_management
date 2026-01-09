import sqlite3
import pandas as pd
from statsmodels.tsa.arima.model import ARIMA
import sys
import json

food_item = sys.argv[1] if len(sys.argv) > 1 else "Bucket Chicken"

conn = sqlite3.connect("sales.db")

# 🔴 CHANGE TABLE NAME HERE IF NEEDED
TABLE_NAME = "kfc_sales_demand"  # <-- update this

query = f"""
SELECT date, SUM(quantity_sold) AS quantity_sold
FROM {TABLE_NAME}
WHERE food_item = ?
GROUP BY date
ORDER BY date
"""

try:
    df = pd.read_sql(query, conn, params=(food_item,))
except Exception as e:
    print(json.dumps({
        "error": str(e),
        "hint": "Check table name and schema in SQLite"
    }))
    sys.exit(1)
finally:
    conn.close()

if df.empty or len(df) < 3:
    print(json.dumps({
        "forecast": [],
        "prep_recommendation": []
    }))
    sys.exit(0)

df["date"] = pd.to_datetime(df["date"])
df.set_index("date", inplace=True)

model = ARIMA(df["quantity_sold"], order=(1, 1, 1))
model_fit = model.fit()

forecast = model_fit.forecast(steps=7)
prep = [round(x * 1.1) for x in forecast]

print(json.dumps({
    "forecast": forecast.tolist(),
    "prep_recommendation": prep
}))
