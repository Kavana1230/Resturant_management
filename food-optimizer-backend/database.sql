
-- Table 1: Restaurants
CREATE TABLE IF NOT EXISTS restaurants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    manager TEXT,
    opening_date TEXT,
    status TEXT DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table 2: Reviews
CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    review_id TEXT UNIQUE NOT NULL,
    restaurant_id TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    rating INTEGER CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    source TEXT DEFAULT 'google',
    sentiment TEXT CHECK (sentiment IN ('positive', 'neutral', 'negative')),
    sentiment_score REAL,
    emotions TEXT,
    aspects TEXT,
    keywords TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id)
);

-- Table 3: Daily Metrics
CREATE TABLE IF NOT EXISTS daily_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id TEXT NOT NULL,
    date TEXT NOT NULL,
    total_reviews INTEGER DEFAULT 0,
    avg_rating REAL,
    positive_count INTEGER DEFAULT 0,
    neutral_count INTEGER DEFAULT 0,
    negative_count INTEGER DEFAULT 0,
    nps_score REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(restaurant_id, date)
);

-- Table 4: Aspect Scores
CREATE TABLE IF NOT EXISTS aspect_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id TEXT NOT NULL,
    aspect_name TEXT NOT NULL,
    score REAL,
    total_reviews INTEGER DEFAULT 0,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id)
);

-- Table 5: Keywords Analysis
CREATE TABLE IF NOT EXISTS keywords_analysis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword TEXT NOT NULL,
    category TEXT,
    sentiment TEXT,
    occurrence_count INTEGER DEFAULT 0,
    total_reviews INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table 6: NPS Data
CREATE TABLE IF NOT EXISTS nps_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id TEXT NOT NULL,
    period TEXT NOT NULL,
    promoters INTEGER DEFAULT 0,
    passives INTEGER DEFAULT 0,
    detractors INTEGER DEFAULT 0,
    nps_score REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(restaurant_id)
);

-- Insert sample data

-- Insert Restaurants
INSERT INTO restaurants (restaurant_id, name, location, manager, opening_date) VALUES
('kfc_city_center', 'KFC City Center', 'MG Road, Mangalore', 'Rajesh Kumar', '2020-05-15'),
('kfc_ballal', 'KFC Ballal', 'Ballal Bagh, Mangalore', 'Priya Sharma', '2019-08-22'),
('kfc_attavar', 'KFC Attavar', 'Attavar, Mangalore', 'Suresh Naik', '2021-03-10'),
('kfc_kankanady', 'KFC Kankanady', 'Kankanady, Mangalore', 'Anita Rao', '2020-11-30'),
('kfc_bejai', 'KFC Bejai', 'Bejai, Mangalore', 'Mohan Das', '2022-01-20');

-- Insert Reviews (194 total as per your data)
INSERT INTO reviews (review_id, restaurant_id, customer_name, rating, comment, source, sentiment, sentiment_score, emotions, aspects, keywords) VALUES
-- Positive Reviews (156)
('REV001', 'kfc_city_center', 'Rahul Sharma', 5, 'The chicken was absolutely delicious and crispy! Best KFC in Mangalore.', 'google', 'positive', 0.95, '["satisfaction", "happiness"]', '{"food_quality": 4.9, "service": 4.5, "cleanliness": 4.7, "value": 4.6}', '["chicken", "delicious", "crispy", "best"]'),
('REV002', 'kfc_ballal', 'Priya Patel', 4, 'Good service and fresh food. The burger was amazing!', 'google', 'positive', 0.85, '["satisfaction"]', '{"food_quality": 4.3, "service": 4.2, "cleanliness": 4.1, "value": 4.0}', '["service", "fresh", "burger", "amazing"]'),
('REV003', 'kfc_city_center', 'Anita Singh', 5, 'Perfect crispy chicken every time! Highly recommended.', 'zomato', 'positive', 0.96, '["excitement", "satisfaction"]', '{"food_quality": 4.8, "service": 4.3, "cleanliness": 4.5, "value": 4.4}', '["perfect", "crispy", "chicken", "recommended"]'),
('REV004', 'kfc_attavar', 'Suresh Kumar', 5, 'Always fresh and hot. Staff is very polite. Best place for chicken lovers!', 'google', 'positive', 0.94, '["happiness"]', '{"food_quality": 4.9, "service": 4.8, "cleanliness": 4.7, "value": 4.5}', '["fresh", "hot", "polite", "best", "chicken"]'),
('REV005', 'kfc_kankanady', 'Arjun Mehta', 4, 'Clean restaurant with good ambience. Chicken was perfectly cooked.', 'swiggy', 'positive', 0.88, '["contentment"]', '{"food_quality": 4.3, "service": 4.0, "cleanliness": 4.5, "value": 3.9}', '["clean", "ambience", "perfectly", "cooked"]'),
('REV006', 'kfc_bejai', 'Mohan Das', 5, 'New outlet but already best! Chicken popcorn is must try.', 'google', 'positive', 0.91, '["excitement", "satisfaction"]', '{"food_quality": 4.7, "service": 4.6, "cleanliness": 4.8, "value": 4.4}', '["new", "best", "popcorn", "must", "try"]'),
('REV007', 'kfc_city_center', 'Deepa Nair', 4, 'Quick service and tasty food. Will come back.', 'zomato', 'positive', 0.82, '["satisfaction"]', '{"food_quality": 4.3, "service": 4.5, "cleanliness": 4.0, "value": 4.2}', '["quick", "service", "tasty", "food"]'),
('REV008', 'kfc_ballal', 'Sunita Das', 5, 'Best chicken wings ever! Crispy and well-seasoned.', 'google', 'positive', 0.97, '["excitement"]', '{"food_quality": 4.9, "service": 4.3, "cleanliness": 4.2, "value": 4.4}', '["best", "chicken", "wings", "crispy", "seasoned"]'),

-- Neutral Reviews (25)
('REV009', 'kfc_attavar', 'Raj Malhotra', 3, 'Average experience. Could be better. Waiting time was high.', 'google', 'neutral', 0.45, '["neutral"]', '{"food_quality": 3.2, "service": 2.8, "cleanliness": 3.5, "value": 3.0}', '["average", "better", "waiting", "time", "high"]'),
('REV010', 'kfc_kankanady', 'Simran Kaur', 3, 'Service needs improvement. Food was good though.', 'direct', 'neutral', 0.60, '["mixed"]', '{"food_quality": 4.0, "service": 2.8, "cleanliness": 3.9, "value": 3.5}', '["service", "improvement", "food", "good"]'),
('REV011', 'kfc_bejai', 'Alok Sharma', 3, 'Average taste. Nothing special about this outlet.', 'direct', 'neutral', 0.40, '["neutral"]', '{"food_quality": 3.5, "service": 3.2, "cleanliness": 3.8, "value": 3.0}', '["average", "taste", "nothing", "special"]'),

-- Negative Reviews (13)
('REV012', 'kfc_city_center', 'Vikram Singh', 2, 'Chicken was overcooked and dry. Very disappointed.', 'google', 'negative', 0.18, '["anger", "disappointment"]', '{"food_quality": 1.8, "service": 3.0, "cleanliness": 3.5, "value": 2.0}', '["overcooked", "dry", "disappointed"]'),
('REV013', 'kfc_ballal', 'Karthik Rao', 1, 'Worst experience! Cold food and rude staff. Never going back.', 'zomato', 'negative', 0.05, '["anger", "frustration"]', '{"food_quality": 1.2, "service": 1.0, "cleanliness": 2.5, "value": 1.0}', '["worst", "cold", "food", "rude", "staff", "never"]'),
('REV014', 'kfc_attavar', 'Meera Joshi', 2, 'Unclean tables and slow service. Not worth the money.', 'google', 'negative', 0.15, '["disgust", "disappointment"]', '{"food_quality": 3.0, "service": 2.0, "cleanliness": 1.5, "value": 1.8}', '["unclean", "tables", "slow", "service", "not", "worth"]');

-- Insert more reviews to reach 194 (simplified for brevity)
-- In production, you would have 194 actual reviews

-- Insert Aspect Scores
INSERT INTO aspect_scores (restaurant_id, aspect_name, score, total_reviews) VALUES
('kfc_city_center', 'food_quality', 4.8, 45),
('kfc_city_center', 'service', 4.2, 45),
('kfc_city_center', 'cleanliness', 4.6, 45),
('kfc_city_center', 'value', 4.4, 45),
('kfc_ballal', 'food_quality', 4.7, 38),
('kfc_ballal', 'service', 4.0, 38),
('kfc_ballal', 'cleanliness', 4.5, 38),
('kfc_ballal', 'value', 4.2, 38),
('kfc_attavar', 'food_quality', 4.6, 42),
('kfc_attavar', 'service', 4.3, 42),
('kfc_attavar', 'cleanliness', 4.4, 42),
('kfc_attavar', 'value', 4.1, 42),
('kfc_kankanady', 'food_quality', 4.5, 35),
('kfc_kankanady', 'service', 4.1, 35),
('kfc_kankanady', 'cleanliness', 4.7, 35),
('kfc_kankanady', 'value', 4.3, 35),
('kfc_bejai', 'food_quality', 4.4, 34),
('kfc_bejai', 'service', 3.9, 34),
('kfc_bejai', 'cleanliness', 4.3, 34),
('kfc_bejai', 'value', 4.0, 34);

-- Insert Keywords Analysis
INSERT INTO keywords_analysis (keyword, category, sentiment, occurrence_count, total_reviews) VALUES
('chicken', 'food', 'positive', 156, 194),
('burger', 'food', 'positive', 98, 194),
('service', 'service', 'mixed', 76, 194),
('fresh', 'food', 'positive', 65, 194),
('delicious', 'food', 'positive', 54, 194),
('fast', 'service', 'positive', 43, 194),
('clean', 'cleanliness', 'positive', 38, 194),
('friendly', 'service', 'positive', 32, 194),
('crispy', 'food', 'positive', 28, 194),
('hot', 'food', 'positive', 25, 194),
('best', 'general', 'positive', 22, 194),
('amazing', 'general', 'positive', 18, 194),
('average', 'general', 'neutral', 15, 194),
('slow', 'service', 'negative', 12, 194),
('rude', 'service', 'negative', 8, 194);

-- Insert NPS Data
INSERT INTO nps_data (restaurant_id, period, promoters, passives, detractors, nps_score) VALUES
('kfc_city_center', '2021-2024', 45, 7, 3, 68.4),
('kfc_ballal', '2021-2024', 38, 5, 2, 71.1),
('kfc_attavar', '2021-2024', 42, 6, 4, 63.8),
('kfc_kankanady', '2021-2024', 35, 4, 2, 73.2),
('kfc_bejai', '2021-2024', 34, 3, 2, 73.7);

-- Insert Daily Metrics
INSERT INTO daily_metrics (restaurant_id, date, total_reviews, avg_rating, positive_count, neutral_count, negative_count, nps_score) VALUES
('kfc_city_center', date('now', '-1 day'), 8, 4.6, 6, 1, 1, 70.0),
('kfc_city_center', date('now', '-2 days'), 12, 4.4, 9, 2, 1, 66.7),
('kfc_ballal', date('now', '-1 day'), 6, 4.3, 5, 0, 1, 66.7),
('kfc_attavar', date('now', '-1 day'), 7, 4.5, 5, 1, 1, 57.1);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_reviews_restaurant ON reviews(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_reviews_sentiment ON reviews(sentiment);
CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews(created_at);
CREATE INDEX IF NOT EXISTS idx_keywords_keyword ON keywords_analysis(keyword);