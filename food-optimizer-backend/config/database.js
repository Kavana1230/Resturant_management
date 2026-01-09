const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const path = require('path');

// Database file path
const dbPath = path.join(__dirname, '..', 'database', 'food_optimizer.db');

// Create database directory if it doesn't exist
const fs = require('fs');
const dbDir = path.join(__dirname, '..', 'database');
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
    console.log(`📁 Created database directory: ${dbDir}`);
}

// Initialize database connection
async function connectDB() {
    try {
        const db = await open({
            filename: dbPath,
            driver: sqlite3.Database
        });
        
        console.log(`✅ SQLite connected: ${dbPath}`);
        return db;
    } catch (error) {
        console.error('❌ Database connection error:', error);
        throw error;
    }
}

// Initialize database with tables
async function initDB() {
    const db = await connectDB();
    
    try {
        // Create reviews table
        await db.exec(`
            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                review_text TEXT NOT NULL,
                language VARCHAR(10) DEFAULT 'en',
                rating INTEGER CHECK (rating >= 1 AND rating <= 5),
                sentiment VARCHAR(20),
                sentiment_score REAL,
                restaurant_id VARCHAR(50),
                restaurant_name VARCHAR(200),
                customer_name VARCHAR(100),
                food_items TEXT, -- JSON string of array
                helpful INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Create waste_analysis table
        await db.exec(`
            CREATE TABLE IF NOT EXISTS waste_analysis (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                image_path VARCHAR(500),
                image_url VARCHAR(500),
                meal_type VARCHAR(20),
                restaurant_id VARCHAR(50),
                analysis_id VARCHAR(100),
                food_detected TEXT, -- JSON string
                total_items INTEGER,
                unique_foods TEXT, -- JSON string array
                waste_percentage REAL,
                estimated_weight_g REAL,
                estimated_waste_g REAL,
                waste_level VARCHAR(50),
                condition VARCHAR(100),
                confidence REAL,
                model_used VARCHAR(100),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Create restaurants table
        await db.exec(`
            CREATE TABLE IF NOT EXISTS restaurants (
                id VARCHAR(50) PRIMARY KEY,
                name VARCHAR(200) NOT NULL,
                location VARCHAR(200),
                manager_name VARCHAR(100),
                contact_email VARCHAR(200),
                avg_rating REAL DEFAULT 0,
                total_reviews INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Create menu_items table
        await db.exec(`
            CREATE TABLE IF NOT EXISTS menu_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR(200) NOT NULL,
                category VARCHAR(100),
                description TEXT,
                price DECIMAL(10, 2),
                avg_rating REAL DEFAULT 0,
                total_reviews INTEGER DEFAULT 0,
                waste_percentage REAL DEFAULT 0,
                popularity_score INTEGER DEFAULT 0,
                sentiment VARCHAR(20),
                trend VARCHAR(20),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Create indexes for better performance
        await db.exec('CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON reviews(sentiment)');
        await db.exec('CREATE INDEX IF NOT EXISTS idx_reviews_restaurant ON reviews(restaurant_id)');
        await db.exec('CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews(created_at)');
        await db.exec('CREATE INDEX IF NOT EXISTS idx_waste_restaurant ON waste_analysis(restaurant_id)');
        await db.exec('CREATE INDEX IF NOT EXISTS idx_menu_category ON menu_items(category)');
        
        console.log('✅ Database tables created successfully');
        
        // Insert sample data if tables are empty
        await seedSampleData(db);
        
        return db;
    } catch (error) {
        console.error('❌ Database initialization error:', error);
        throw error;
    }
}

// Seed sample data
async function seedSampleData(db) {
    try {
        // Check if restaurants table is empty
        const restaurantCount = await db.get('SELECT COUNT(*) as count FROM restaurants');
        if (restaurantCount.count === 0) {
            console.log('📝 Seeding sample restaurants...');
            
            const restaurants = [
                ['kfc_city_center', 'KFC City Center', 'MG Road, Mangalore', 'Rajesh Kumar', 'citycenter@kfc.com'],
                ['kfc_ballal', 'KFC Ballal', 'Ballal Bagh, Mangalore', 'Priya Sharma', 'ballal@kfc.com'],
                ['kfc_attavar', 'KFC Attavar', 'Attavar, Mangalore', 'Vikram Singh', 'attavar@kfc.com'],
                ['kfc_kankanady', 'KFC Kankanady', 'Kankanady, Mangalore', 'Anjali Patel', 'kankanady@kfc.com'],
                ['kfc_bejai', 'KFC Bejai', 'Bejai, Mangalore', 'Suresh Reddy', 'bejai@kfc.com']
            ];
            
            for (const restaurant of restaurants) {
                await db.run(
                    'INSERT OR IGNORE INTO restaurants (id, name, location, manager_name, contact_email) VALUES (?, ?, ?, ?, ?)',
                    restaurant
                );
            }
        }
        
        // Check if menu_items table is empty
        const menuCount = await db.get('SELECT COUNT(*) as count FROM menu_items');
        if (menuCount.count === 0) {
            console.log('📝 Seeding sample menu items...');
            
            const menuItems = [
                ['Zinger Burger', 'Burgers', 'Crispy chicken fillet with spicy sauce', 199, 4.5, 1245, 12.5, 95, 'positive', 'up'],
                ['Hot & Crispy Chicken', 'Chicken', '6 pieces of signature crispy chicken', 459, 4.7, 987, 8.2, 92, 'positive', 'stable'],
                ['French Fries', 'Sides', 'Classic crispy French fries', 79, 3.5, 2345, 28.3, 85, 'negative', 'down'],
                ['Chocolate Brownie', 'Desserts', 'Warm chocolate brownie with fudge', 89, 4.9, 678, 5.1, 98, 'excellent', 'up'],
                ['Rice Bowl Zinger', 'Meals', 'Zinger chicken served with rice', 249, 3.8, 342, 22.1, 65, 'average', 'stable'],
                ['Chicken Strips', 'Snacks', 'Tender chicken strips with sauce', 169, 4.0, 523, 15.8, 78, 'good', 'stable'],
                ['Mashed Potato', 'Sides', 'Creamy mashed potatoes with gravy', 69, 4.3, 456, 10.2, 82, 'positive', 'up'],
                ['Popcorn Chicken', 'Snacks', 'Bite-sized crispy chicken pieces', 129, 4.2, 856, 18.5, 88, 'positive', 'up']
            ];
            
            for (const item of menuItems) {
                await db.run(
                    `INSERT OR IGNORE INTO menu_items 
                    (name, category, description, price, avg_rating, total_reviews, waste_percentage, popularity_score, sentiment, trend) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    item
                );
            }
        }
        
        // Check if reviews table is empty
        const reviewCount = await db.get('SELECT COUNT(*) as count FROM reviews');
        if (reviewCount.count === 0) {
            console.log('📝 Seeding sample reviews...');
            
            const reviews = [
                ['Amazing chicken! Best KFC in Mangalore.', 'en', 5, 'positive', 0.8, 'kfc_city_center', 'KFC City Center', 'Rahul S', '["Zinger Burger", "Fries", "Pepsi"]', 24],
                ['बहुत अच्छा चिकन! मैंगलोर का सबसे अच्छा KFC।', 'hi', 5, 'positive', 0.7, 'kfc_city_center', 'KFC City Center', 'राजेश कुमार', '["Zinger Burger"]', 18],
                ['Average experience. Chicken was a bit dry.', 'en', 3, 'neutral', 0.1, 'kfc_ballal', 'KFC Ballal', 'Priya M', '["Bucket Meal", "Coleslaw"]', 8],
                ['Very disappointed! Food arrived cold.', 'en', 1, 'negative', -0.8, 'kfc_attavar', 'KFC Attavar', 'Vikram R', '["Chicken Strips", "Mashed Potato"]', 15],
                ['ಚಿಕನ್ ತುಂಬಾ ಚೆನ್ನಾಗಿತ್ತು! ಬಹಳ ರುಚಿಕರ.', 'kn', 5, 'positive', 0.9, 'kfc_city_center', 'KFC City Center', 'ರಾಜೇಶ್', '["Chicken Wings"]', 12],
                ['Service was excellent but fries were soggy.', 'en', 4, 'positive', 0.5, 'kfc_bejai', 'KFC Bejai', 'Suresh P', '["French Fries", "Coke"]', 9],
                ['Good value for money. Student discount helped.', 'en', 4, 'positive', 0.6, 'kfc_kankanady', 'KFC Kankanady', 'Karthik J', '["Student Meal"]', 21],
                ['Long waiting time during dinner hours.', 'en', 2, 'negative', -0.4, 'kfc_city_center', 'KFC City Center', 'Meera N', '["Chicken Popcorn", "Soft Drink"]', 7]
            ];
            
            // Insert reviews with different dates
            for (let i = 0; i < reviews.length; i++) {
                const daysAgo = reviews.length - i - 1;
                const reviewDate = new Date();
                reviewDate.setDate(reviewDate.getDate() - daysAgo);
                
                await db.run(
                    `INSERT INTO reviews 
                    (review_text, language, rating, sentiment, sentiment_score, restaurant_id, restaurant_name, customer_name, food_items, helpful, created_at) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [...reviews[i], reviewDate.toISOString()]
                );
            }
        }
        
        console.log('✅ Sample data seeded successfully');
        
    } catch (error) {
        console.error('❌ Error seeding sample data:', error);
    }
}

// Export database functions
module.exports = {
    connectDB,
    initDB,
    dbPath
};