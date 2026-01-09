// controllers/uploadController.js
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Python ML server URL
const PYTHON_ML_URL = process.env.PYTHON_ML_URL || 'http://localhost:5001';

// Analyze food waste
exports.analyzeFoodWaste = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No image file uploaded'
            });
        }

        const { meal_type = 'lunch', restaurant_id = 'kfc_city_center' } = req.body;
        
        console.log(`📸 Analyzing image: ${req.file.filename}`);
        console.log(`🍽️ Meal type: ${meal_type}, Restaurant: ${restaurant_id}`);
        
        // Prepare form data for Python ML server
        const formData = new FormData();
        const imageStream = fs.createReadStream(req.file.path);
        
        // Convert to buffer
        const imageBuffer = fs.readFileSync(req.file.path);
        const blob = new Blob([imageBuffer], { type: req.file.mimetype });
        
        // Send to Python ML server
        const response = await axios.post(`${PYTHON_ML_URL}/api/yolo/analyze`, {
            image: {
                value: imageBuffer,
                options: {
                    filename: req.file.filename,
                    contentType: req.file.mimetype
                }
            },
            meal_type,
            restaurant_id
        }, {
            headers: {
                'Content-Type': 'multipart/form-data'
            }
        });
        
        // Clean up uploaded file
        fs.unlinkSync(req.file.path);
        
        return res.json(response.data);
        
    } catch (error) {
        console.error('❌ Error analyzing food waste:', error.message);
        
        // Clean up file if exists
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        return res.status(500).json({
            success: false,
            error: 'Failed to analyze image',
            message: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get all analyses
exports.getAllAnalyses = async (req, res) => {
    try {
        // Sample data
        const analyses = [
            {
                id: 1,
                image_url: '/uploads/food1.jpg',
                meal_type: 'lunch',
                waste_percentage: 25.5,
                total_items: 3,
                analyzed_at: new Date().toISOString(),
                restaurant_id: 'kfc_city_center'
            }
        ];
        
        res.json({
            success: true,
            data: analyses,
            count: analyses.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// Get waste statistics
exports.getWasteStats = async (req, res) => {
    try {
        const { period = 'week', restaurant_id } = req.query;
        
        // Generate sample statistics
        const stats = {
            total_analyses: 125,
            average_waste: 22.5,
            total_waste_g: 12500,
            waste_by_meal_type: {
                breakfast: 15.2,
                lunch: 25.8,
                dinner: 20.1,
                snack: 10.5
            },
            top_wasted_foods: [
                { food: 'French Fries', waste_percentage: 28.3, count: 45 },
                { food: 'Rice', waste_percentage: 22.1, count: 32 },
                { food: 'Salad', waste_percentage: 18.7, count: 28 }
            ],
            period: period,
            restaurant_id: restaurant_id || 'all'
        };
        
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};