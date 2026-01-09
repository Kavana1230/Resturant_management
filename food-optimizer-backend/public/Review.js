import React, { useState, useEffect } from 'react';
import './Review.css';

const Review = () => {
  const [feedbackData, setFeedbackData] = useState([]);
  const [menuItems, setMenuItems] = useState([]); // NEW: Store menu items
  const [loading, setLoading] = useState(true);
  const [loadingMenuItems, setLoadingMenuItems] = useState(true); // NEW: Loading state for menu
  const [newFeedback, setNewFeedback] = useState({
    foodItemId: '',
    rating: 5,
    comment: '',
    customerName: '',
    wouldReorder: true
  });

  useEffect(() => {
    fetchMenuItems(); // NEW: Fetch menu items first
    fetchFeedbackData();
  }, []);

  // NEW: Function to fetch menu items from backend
  const fetchMenuItems = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/food-items');
      const data = await response.json();
      if (data.success) {
        setMenuItems(data.data);
      }
    } catch (error) {
      console.error('Error fetching menu items:', error);
      // Mock menu items
      setMenuItems([
        { id: 1, name: 'Basmati Rice', category: 'Grains' },
        { id: 2, name: 'Jeera Rice', category: 'Grains' },
        { id: 3, name: 'Chicken Biryani', category: 'Main Course' },
        { id: 4, name: 'Veg Biryani', category: 'Main Course' },
        { id: 5, name: 'Paneer Butter Masala', category: 'Main Course' },
        { id: 6, name: 'Garlic Naan', category: 'Bread' },
        { id: 7, name: 'Butter Naan', category: 'Bread' },
        { id: 8, name: 'Tandoori Roti', category: 'Bread' },
        { id: 9, name: 'Dal Tadka', category: 'Curry' },
        { id: 10, name: 'Palak Paneer', category: 'Curry' },
        { id: 11, name: 'French Fries', category: 'Starters' },
        { id: 12, name: 'Chicken Wings', category: 'Starters' },
        { id: 13, name: 'Gobi Manchurian', category: 'Starters' },
        { id: 14, name: 'Gulab Jamun', category: 'Dessert' },
        { id: 15, name: 'Ice Cream', category: 'Dessert' }
      ]);
    } finally {
      setLoadingMenuItems(false);
    }
  };

  const fetchFeedbackData = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/customer-feedback');
      const data = await response.json();
      if (data.success) {
        // Enrich feedback data with food names from menu items
        const enrichedData = await enrichFeedbackData(data.data);
        setFeedbackData(enrichedData);
      }
    } catch (error) {
      console.error('Error fetching feedback:', error);
      // Mock data with food names
      setFeedbackData([
        {
          id: 1,
          food_item_id: 1,
          food_name: 'Basmati Rice',
          rating: 4,
          comment: 'Good quality rice, well cooked',
          customer_name: 'John Smith',
          sentiment: 'positive',
          would_reorder: 1,
          created_at: '2025-12-24T09:12:20.000Z'
        },
        {
          id: 2,
          food_item_id: 3,
          food_name: 'Chicken Biryani',
          rating: 5,
          comment: 'Best biryani in town!',
          customer_name: 'Emma Davis',
          sentiment: 'positive',
          would_reorder: 1,
          created_at: '2025-12-24T09:12:20.000Z'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // NEW: Enrich feedback data with food item details
  const enrichFeedbackData = async (feedbackArray) => {
    // If we already have menu items, use them to get food names
    if (menuItems.length > 0) {
      return feedbackArray.map(feedback => {
        const menuItem = menuItems.find(item => item.id === feedback.food_item_id);
        return {
          ...feedback,
          food_name: menuItem ? menuItem.name : 'Unknown Item',
          food_category: menuItem ? menuItem.category : 'Unknown'
        };
      });
    }
    return feedbackArray;
  };

  // NEW: Function to submit feedback to backend
  const submitFeedbackToBackend = async (feedback) => {
    try {
      // First, analyze sentiment using your backend
      const sentimentResponse = await fetch('http://localhost:5000/api/analyze-sentiment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: feedback.comment,
          language: 'en'
        })
      });

      const sentimentData = await sentimentResponse.json();
      
      // Submit to backend
      const response = await fetch('http://localhost:5000/api/customer-feedback/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          food_item_id: parseInt(feedback.foodItemId),
          rating: feedback.rating,
          comment: feedback.comment,
          customer_name: feedback.customerName || 'Anonymous',
          sentiment: sentimentData.analysis.sentiment,
          would_reorder: feedback.wouldReorder
        })
      });

      return await response.json();
    } catch (error) {
      console.error('Error submitting to backend:', error);
      return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate food item selection
    if (!newFeedback.foodItemId) {
      alert('Please select a food item');
      return;
    }

    // Get selected food item name
    const selectedItem = menuItems.find(item => item.id.toString() === newFeedback.foodItemId);
    const foodName = selectedItem ? selectedItem.name : 'Unknown Item';
    
    try {
      // Try to submit to backend first
      const backendResponse = await submitFeedbackToBackend(newFeedback);
      
      if (backendResponse && backendResponse.success) {
        // Successfully submitted to backend
        const newEntry = {
          id: backendResponse.data?.id || feedbackData.length + 1,
          food_item_id: parseInt(newFeedback.foodItemId),
          food_name: foodName,
          rating: newFeedback.rating,
          comment: newFeedback.comment,
          customer_name: newFeedback.customerName || 'Anonymous',
          sentiment: newFeedback.rating >= 4 ? 'positive' : newFeedback.rating >= 3 ? 'neutral' : 'negative',
          would_reorder: newFeedback.wouldReorder,
          created_at: new Date().toISOString()
        };
        
        setFeedbackData([newEntry, ...feedbackData]);
        alert('Thank you for your feedback! Your review has been saved.');
      } else {
        // Fallback to local state if backend fails
        const newEntry = {
          id: feedbackData.length + 1,
          food_item_id: parseInt(newFeedback.foodItemId),
          food_name: foodName,
          rating: newFeedback.rating,
          comment: newFeedback.comment,
          customer_name: newFeedback.customerName || 'Anonymous',
          sentiment: newFeedback.rating >= 4 ? 'positive' : newFeedback.rating >= 3 ? 'neutral' : 'negative',
          would_reorder: newFeedback.wouldReorder,
          created_at: new Date().toISOString()
        };
        
        setFeedbackData([newEntry, ...feedbackData]);
        alert('Thank you for your feedback! (Saved locally)');
      }
    } catch (error) {
      console.error('Error in feedback submission:', error);
      
      // Fallback to local state
      const newEntry = {
        id: feedbackData.length + 1,
        food_item_id: parseInt(newFeedback.foodItemId),
        food_name: foodName,
        rating: newFeedback.rating,
        comment: newFeedback.comment,
        customer_name: newFeedback.customerName || 'Anonymous',
        sentiment: newFeedback.rating >= 4 ? 'positive' : newFeedback.rating >= 3 ? 'neutral' : 'negative',
        would_reorder: newFeedback.wouldReorder,
        created_at: new Date().toISOString()
      };
      
      setFeedbackData([newEntry, ...feedbackData]);
      alert('Thank you for your feedback!');
    }
    
    // Reset form
    setNewFeedback({
      foodItemId: '',
      rating: 5,
      comment: '',
      customerName: '',
      wouldReorder: true
    });
  };

  // NEW: Group menu items by category for better dropdown organization
  const menuItemsByCategory = menuItems.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category].push(item);
    return acc;
  }, {});

  const calculateStats = () => {
    if (feedbackData.length === 0) {
      return { avgRating: 0, totalReviews: 0, positiveCount: 0, neutralCount: 0, negativeCount: 0 };
    }
    
    const totalRating = feedbackData.reduce((sum, item) => sum + item.rating, 0);
    const avgRating = totalRating / feedbackData.length;
    
    const positiveCount = feedbackData.filter(item => item.sentiment === 'positive').length;
    const neutralCount = feedbackData.filter(item => item.sentiment === 'neutral').length;
    const negativeCount = feedbackData.filter(item => item.sentiment === 'negative').length;
    
    // NEW: Calculate top rated items
    const itemRatings = feedbackData.reduce((acc, item) => {
      if (!acc[item.food_item_id]) {
        acc[item.food_item_id] = {
          name: item.food_name,
          totalRating: 0,
          count: 0,
          reviews: []
        };
      }
      acc[item.food_item_id].totalRating += item.rating;
      acc[item.food_item_id].count++;
      acc[item.food_item_id].reviews.push(item);
      return acc;
    }, {});

    const topRatedItems = Object.values(itemRatings)
      .filter(item => item.count >= 2) // Only include items with at least 2 reviews
      .map(item => ({
        ...item,
        averageRating: item.totalRating / item.count
      }))
      .sort((a, b) => b.averageRating - a.averageRating)
      .slice(0, 5);
    
    return {
      avgRating: avgRating.toFixed(1),
      totalReviews: feedbackData.length,
      positiveCount,
      neutralCount,
      negativeCount,
      positivePercentage: ((positiveCount / feedbackData.length) * 100).toFixed(0),
      topRatedItems // NEW: Include top rated items
    };
  };

  const stats = calculateStats();

  if (loading || loadingMenuItems) {
    return (
      <div className="feedback-loading">
        <div className="spinner"></div>
        <p>Loading customer feedback and menu items...</p>
      </div>
    );
  }

  return (
    <div className="feedback">
      <div className="feedback-header">
        <h2>Customer Feedback</h2>
        <p>See what customers are saying about our food items</p>
      </div>

      {/* Overall Rating Section */}
      <div className="overall-rating-section">
        <div className="rating-card">
          <div className="rating-icon">⭐</div>
          <div className="rating-content">
            <div className="rating-score">{stats.avgRating}</div>
            <div className="rating-stars">
              {'★'.repeat(Math.floor(stats.avgRating))}
              {'☆'.repeat(5 - Math.floor(stats.avgRating))}
            </div>
            <div className="rating-label">out of 5</div>
            <div className="rating-subtext">Based on {stats.totalReviews} customer reviews</div>
          </div>
        </div>

        <div className="sentiment-distribution">
          <h3>Sentiment Distribution</h3>
          <div className="sentiment-bars">
            <div className="sentiment-bar positive">
              <div className="bar-label">
                <span>Positive</span>
                <span>{stats.positiveCount}</span>
              </div>
              <div className="bar-container">
                <div 
                  className="bar-fill" 
                  style={{ width: `${stats.positivePercentage}%` }}
                ></div>
              </div>
              <div className="bar-percentage">{stats.positivePercentage}%</div>
            </div>
            
            <div className="sentiment-bar neutral">
              <div className="bar-label">
                <span>Neutral</span>
                <span>{stats.neutralCount}</span>
              </div>
              <div className="bar-container">
                <div 
                  className="bar-fill" 
                  style={{ width: `${(stats.neutralCount / stats.totalReviews) * 100}%` }}
                ></div>
              </div>
              <div className="bar-percentage">
                {((stats.neutralCount / stats.totalReviews) * 100).toFixed(0)}%
              </div>
            </div>
            
            <div className="sentiment-bar negative">
              <div className="bar-label">
                <span>Negative</span>
                <span>{stats.negativeCount}</span>
              </div>
              <div className="bar-container">
                <div 
                  className="bar-fill" 
                  style={{ width: `${(stats.negativeCount / stats.totalReviews) * 100}%` }}
                ></div>
              </div>
              <div className="bar-percentage">
                {((stats.negativeCount / stats.totalReviews) * 100).toFixed(0)}%
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="feedback-content">
        {/* Left: Submit Feedback Form */}
        <div className="submit-feedback">
          <div className="form-card">
            <h3>Share Your Feedback</h3>
            <p className="form-subtitle">Help us improve by rating our food items</p>
            
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Select Food Item *</label>
                <select 
                  value={newFeedback.foodItemId}
                  onChange={(e) => setNewFeedback({...newFeedback, foodItemId: e.target.value})}
                  required
                >
                  <option value="">-- Choose a food item --</option>
                  {/* Group menu items by category */}
                  {Object.entries(menuItemsByCategory).map(([category, items]) => (
                    <optgroup key={category} label={category}>
                      {items.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <div className="form-hint">
                  Select the specific food item you're reviewing
                </div>
              </div>
              
              <div className="form-group">
                <label>Your Rating *</label>
                <div className="rating-selector">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${newFeedback.rating >= star ? 'active' : ''}`}
                      onClick={() => setNewFeedback({...newFeedback, rating: star})}
                    >
                      {star <= newFeedback.rating ? '★' : '☆'}
                    </button>
                  ))}
                  <span className="rating-text">
                    {newFeedback.rating} out of 5 
                    {newFeedback.rating === 5 ? ' (Excellent)' : 
                     newFeedback.rating === 4 ? ' (Good)' : 
                     newFeedback.rating === 3 ? ' (Average)' : 
                     newFeedback.rating === 2 ? ' (Poor)' : ' (Bad)'}
                  </span>
                </div>
              </div>
              
              <div className="form-group">
                <label>Your Name (Optional)</label>
                <input 
                  type="text" 
                  placeholder="Enter your name"
                  value={newFeedback.customerName}
                  onChange={(e) => setNewFeedback({...newFeedback, customerName: e.target.value})}
                />
              </div>
              
              <div className="form-group">
                <label>Your Comments *</label>
                <textarea 
                  placeholder={`Share your experience with ${menuItems.find(item => item.id.toString() === newFeedback.foodItemId)?.name || 'this food item'}...`}
                  rows="4"
                  value={newFeedback.comment}
                  onChange={(e) => setNewFeedback({...newFeedback, comment: e.target.value})}
                  required
                ></textarea>
                <div className="form-hint">
                  Be specific about what you liked or didn't like
                </div>
              </div>
              
              <div className="form-group checkbox-group">
                <label className="checkbox-label">
                  <input 
                    type="checkbox" 
                    checked={newFeedback.wouldReorder}
                    onChange={(e) => setNewFeedback({...newFeedback, wouldReorder: e.target.checked})}
                  />
                  <span>I would reorder this item</span>
                </label>
              </div>
              
              <div className="form-actions">
                <button type="submit" className="submit-btn">
                  Submit Feedback
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Recent Feedback */}
        <div className="recent-feedback">
          <div className="recent-header">
            <h3>Recent Feedback</h3>
            <span className="total-count">{feedbackData.length} reviews</span>
          </div>
          
          {feedbackData.length > 0 ? (
            <div className="feedback-list">
              {feedbackData.map((item) => (
                <div key={item.id} className="feedback-item">
                  <div className="feedback-header">
                    <div className="food-info">
                      <div className="food-name">{item.food_name}</div>
                      <div className="feedback-date">
                        {new Date(item.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </div>
                    </div>
                    <div className={`rating-badge ${item.sentiment}`}>
                      <span className="rating-stars-small">
                        {'★'.repeat(item.rating)}
                        {'☆'.repeat(5 - item.rating)}
                      </span>
                      <span className="rating-value">{item.rating}.0</span>
                    </div>
                  </div>
                  
                  <div className="customer-info">
                    <span className="customer-name">{item.customer_name}</span>
                    <span className={`sentiment-tag ${item.sentiment}`}>
                      {item.sentiment}
                    </span>
                  </div>
                  
                  <p className="feedback-comment">{item.comment}</p>
                  
                  <div className="feedback-footer">
                    <div className="reorder-status">
                      {item.would_reorder ? (
                        <span className="reorder-yes">✓ Would reorder</span>
                      ) : (
                        <span className="reorder-no">✗ Would not reorder</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-feedback">
              <div className="no-data-icon">💬</div>
              <h4>No feedback yet</h4>
              <p>Be the first to share your experience!</p>
            </div>
          )}
        </div>
      </div>

      {/* Top Rated Items */}
      <div className="top-rated-section">
        <h3>Top Rated Items</h3>
        {stats.topRatedItems && stats.topRatedItems.length > 0 ? (
          <div className="top-rated-grid">
            {stats.topRatedItems.map((item, index) => (
              <div key={index} className="top-rated-item">
                <div className="item-rank">{index + 1}</div>
                <div className="item-content">
                  <h4>{item.name}</h4>
                  <div className="item-rating">
                    <span className="stars">
                      {'★'.repeat(Math.round(item.averageRating))}
                      {'☆'.repeat(5 - Math.round(item.averageRating))}
                    </span>
                    <span className="rating-value">{item.averageRating.toFixed(1)}</span>
                    <span className="review-count">({item.count} reviews)</span>
                  </div>
                  <p className="item-comment">
                    "{item.reviews[0]?.comment?.substring(0, 100)}..."
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="no-ratings">
            <div className="no-data-icon">⭐</div>
            <p>Not enough ratings to determine top items</p>
          </div>
        )}
      </div>

      {/* NEW: Food Item Performance Section */}
      <div className="food-performance-section">
        <h3>Food Item Performance</h3>
        <div className="performance-grid">
          {menuItems.slice(0, 6).map(item => {
            const itemFeedback = feedbackData.filter(fb => fb.food_item_id === item.id);
            const avgRating = itemFeedback.length > 0 
              ? (itemFeedback.reduce((sum, fb) => sum + fb.rating, 0) / itemFeedback.length).toFixed(1)
              : 'No ratings';
            
            return (
              <div key={item.id} className="performance-item">
                <div className="performance-header">
                  <h4>{item.name}</h4>
                  <span className="food-category">{item.category}</span>
                </div>
                <div className="performance-stats">
                  <div className="stat">
                    <span className="stat-label">Rating</span>
                    <span className="stat-value rating-stat">
                      {avgRating === 'No ratings' ? avgRating : (
                        <>
                          {avgRating}
                          <span className="stat-stars">
                            {'★'.repeat(Math.floor(avgRating))}
                            {'☆'.repeat(5 - Math.floor(avgRating))}
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Reviews</span>
                    <span className="stat-value">{itemFeedback.length}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Sentiment</span>
                    <span className="stat-value">
                      {itemFeedback.length > 0 ? (
                        itemFeedback.filter(fb => fb.sentiment === 'positive').length >= 
                        itemFeedback.filter(fb => fb.sentiment === 'negative').length 
                          ? '👍 Mostly Positive' 
                          : '👎 Needs Attention'
                      ) : '--'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Review;