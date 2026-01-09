const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  customer_name: {
    type: String,
    required: true
  },
  restaurant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    required: true
  },
  sentiment: {
    type: String,
    enum: ['positive', 'neutral', 'negative'],
    required: true
  },
  keywords: [{
    type: String
  }],
  aspect_scores: {
    food_quality: { type: Number, min: 1, max: 5 },
    service: { type: Number, min: 1, max: 5 },
    cleanliness: { type: Number, min: 1, max: 5 },
    value: { type: Number, min: 1, max: 5 }
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  location: {
    type: String
  }
});

module.exports = mongoose.model('Review', ReviewSchema);