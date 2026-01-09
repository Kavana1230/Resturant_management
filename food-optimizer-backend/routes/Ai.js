const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const axios = require('axios');

// Sentiment Analysis endpoint
router.post('/analyze-sentiment', async (req, res) => {
  try {
    const { text } = req.body;
    
    // Call Python ML service or use NLP library
    const sentiment = await analyzeSentimentLocally(text);
    
    res.json({
      success: true,
      sentiment: sentiment.result,
      confidence: sentiment.confidence,
      keywords: sentiment.keywords
    });
  } catch (error) {
    console.error('Sentiment analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Error analyzing sentiment'
    });
  }
});

// Predictive Analytics for Food Waste
router.get('/predict-waste/:restaurantId', async (req, res) => {
  try {
    const { restaurantId } = req.params;
    
    // Fetch historical data
    const reviews = await Review.find({ restaurant_id: restaurantId });
    
    // Calculate waste prediction based on sentiment and ratings
    const negativeReviews = reviews.filter(r => r.sentiment === 'negative').length;
    const totalReviews = reviews.length;
    const negativePercentage = totalReviews > 0 ? (negativeReviews / totalReviews) * 100 : 0;
    
    // Simple predictive model (replace with actual ML model)
    const wastePrediction = {
      predicted_waste_kg: Math.round(negativePercentage * 2.5), // Example formula
      confidence: 85,
      factors: [
        { name: 'Negative Reviews', impact: negativePercentage },
        { name: 'Avg Rating', impact: reviews.length > 0 ? 
          (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 20 : 0 }
      ],
      recommendations: negativePercentage > 20 ? 
        ["Improve food quality", "Train staff on service", "Monitor peak hours"] :
        ["Maintain current standards", "Continue quality checks"]
    };
    
    res.json({
      success: true,
      data: wastePrediction
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error predicting waste'
    });
  }
});

// Local sentiment analysis (can be replaced with actual ML model)
async function analyzeSentimentLocally(text) {
  const positiveWords = ['good', 'great', 'excellent', 'amazing', 'best', 'love', 'perfect', 'fresh', 'tasty', 'crispy'];
  const negativeWords = ['bad', 'poor', 'terrible', 'worst', 'slow', 'cold', 'expensive', 'crowded'];
  
  const words = text.toLowerCase().split(/\W+/);
  let positiveCount = 0;
  let negativeCount = 0;
  
  words.forEach(word => {
    if (positiveWords.includes(word)) positiveCount++;
    if (negativeWords.includes(word)) negativeCount++;
  });
  
  let result = 'neutral';
  if (positiveCount > negativeCount) result = 'positive';
  if (negativeCount > positiveCount) result = 'negative';
  
  const confidence = Math.min(0.95, Math.max(0.6, 
    Math.abs(positiveCount - negativeCount) / (positiveCount + negativeCount + 1)));
  
  // Extract keywords
  const keywords = words.filter(word => 
    positiveWords.includes(word) || negativeWords.includes(word) || 
    ['chicken', 'burger', 'service', 'staff', 'clean', 'price'].includes(word)
  ).slice(0, 5);
  
  return {
    result,
    confidence: parseFloat(confidence.toFixed(2)),
    keywords: [...new Set(keywords)] // Remove duplicates
  };
}

module.exports = router;