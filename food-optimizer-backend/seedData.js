const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./kfc_analytics.db');

// Sample waste records
const sampleRecords = [
    ['burger', 15, 53.1, 'Too large portion'],
    ['fries', 25, 91.25, 'Often left uneaten'],
    ['soda', 8, 12, 'Customers not finishing drinks'],
    ['salad', 5, 7.5, 'Dressing not liked'],
    ['chicken', 18, 60.3, 'Bones leftover'],
    ['pizza', 12, 34.2, 'Crust not eaten'],
    ['burger', 10, 35.4, 'Regular portion waste'],
    ['fries', 30, 109.5, 'Large size waste']
];

// Create sample data
db.serialize(() => {
    // Clear existing data
    db.run('DELETE FROM food_waste_records');
    
    // Insert sample records with different dates
    const stmt = db.prepare(`
        INSERT INTO food_waste_records (food_name, waste_percentage, calories_wasted, notes, detected_at)
        VALUES (?, ?, ?, ?, datetime('now', ?))
    `);
    
    // Insert records for the last 7 days
    for (let i = 0; i < sampleRecords.length; i++) {
        const [food, waste, calories, note] = sampleRecords[i];
        const daysAgo = `-${i} days`;
        
        stmt.run(food, waste, calories, note, daysAgo);
    }
    
    stmt.finalize();
    
    // Insert insights
    db.run(`
        INSERT INTO insights (date, total_waste_calories, most_wasted_food, waste_trend)
        VALUES 
        (date('now'), 403.25, 'fries', 'increasing'),
        (date('now', '-1 day'), 298.75, 'burger', 'stable'),
        (date('now', '-2 days'), 356.80, 'fries', 'decreasing')
    `);
    
    console.log('✅ Sample data seeded successfully!');
    console.log(`📊 ${sampleRecords.length} waste records created`);
});

db.close();