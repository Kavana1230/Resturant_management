const mongoose = require('mongoose');

const RestaurantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  location: {
    type: String,
    required: true
  },
  city: {
    type: String,
    default: 'Mangalore'
  },
  total_reviews: {
    type: Number,
    default: 0
  },
  avg_rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  sentiment_counts: {
    positive: { type: Number, default: 0 },
    neutral: { type: Number, default: 0 },
    negative: { type: Number, default: 0 }
  },
  nps_score: {
    type: Number,
    default: 0
  }
});

module.exports = mongoose.model('Restaurant', RestaurantSchema);