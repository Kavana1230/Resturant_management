const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const Restaurant = require('../models/Restaurant');

// GET dashboard data with filters
router.get('/dashboard-data', async (req, res) => {
  try {
    const { restaurant, period, startDate, endDate } = req.query;
    
    // Build query filters
    let query = {};
    let restaurantFilter = {};
    
    // Filter by restaurant if not "all"
    if (restaurant && restaurant !== 'all') {
      const restaurantDoc = await Restaurant.findOne({ 
        name: { $regex: restaurant.replace('_', ' '), $options: 'i' } 
      });
      
      if (restaurantDoc) {
        query.restaurant_id = restaurantDoc._id;
        restaurantFilter = restaurantDoc;
      }
    }
    
    // Filter by time period
    if (period) {
      const now = new Date();
      let startDateFilter;
      
      switch (period) {
        case 'week':
          startDateFilter = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDateFilter = new Date(now.setMonth(now.getMonth() - 1));
          break;
        case 'quarter':
          startDateFilter = new Date(now.setMonth(now.getMonth() - 3));
          break;
        case 'year':
          startDateFilter = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
      }
      query.timestamp = { $gte: startDateFilter };
    }
    
    // Fetch reviews with filters
    const reviews = await Review.find(query)
      .populate('restaurant_id', 'name location')
      .sort({ timestamp: -1 })
      .limit(50);
    
    // Calculate analytics
    const totalReviews = reviews.length;
    const avgRating = totalReviews > 0 
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews 
      : 0;
    
    // Sentiment counts
    const sentimentCounts = {
      positive: reviews.filter(r => r.sentiment === 'positive').length,
      neutral: reviews.filter(r => r.sentiment === 'neutral').length,
      negative: reviews.filter(r => r.sentiment === 'negative').length
    };
    
    // Aspect scores
    const aspectScores = {
      food_quality: reviews.length > 0 
        ? reviews.reduce((sum, r) => sum + (r.aspect_scores?.food_quality || 0), 0) / reviews.length 
        : 0,
      service: reviews.length > 0 
        ? reviews.reduce((sum, r) => sum + (r.aspect_scores?.service || 0), 0) / reviews.length 
        : 0,
      cleanliness: reviews.length > 0 
        ? reviews.reduce((sum, r) => sum + (r.aspect_scores?.cleanliness || 0), 0) / reviews.length 
        : 0,
      value: reviews.length > 0 
        ? reviews.reduce((sum, r) => sum + (r.aspect_scores?.value || 0), 0) / reviews.length 
        : 0
    };
    
    // Popular keywords
    const keywordMap = {};
    reviews.forEach(review => {
      if (review.keywords) {
        review.keywords.forEach(keyword => {
          keywordMap[keyword] = (keywordMap[keyword] || 0) + 1;
        });
      }
    });
    
    const popularKeywords = Object.entries(keywordMap)
      .map(([keyword, count]) => ({ keyword, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    
    // NPS Calculation
    const npsData = {
      promoters: sentimentCounts.positive,
      passives: sentimentCounts.neutral,
      detractors: sentimentCounts.negative,
      totalReviews: totalReviews,
      score: totalReviews > 0 
        ? Math.round(((sentimentCounts.positive - sentimentCounts.negative) / totalReviews) * 100)
        : 0
    };
    
    // Get restaurant info
    let locationName = 'All Locations';
    if (restaurantFilter.name) {
      locationName = `${restaurantFilter.name} (${restaurantFilter.location})`;
    }
    
    res.json({
      success: true,
      data: {
        totalReviews,
        avgRating: parseFloat(avgRating.toFixed(2)),
        sentimentCounts,
        aspectScores: Object.fromEntries(
          Object.entries(aspectScores).map(([key, val]) => [key, parseFloat(val.toFixed(1))])
        ),
        popularKeywords,
        npsData,
        recentReviews: reviews.slice(0, 10),
        locationName
      }
    });
    
  } catch (error) {
    console.error('Dashboard data error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
});

// GET all restaurants for dropdown
router.get('/restaurants', async (req, res) => {
  try {
    const restaurants = await Restaurant.find({ city: 'Mangalore' });
    res.json({
      success: true,
      data: restaurants
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching restaurants'
    });
  }
});

module.exports = router;