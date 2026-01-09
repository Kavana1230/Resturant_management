import random
from datetime import datetime

class WasteCalculator:
    def __init__(self):
        """Initialize waste calculator with configuration"""
        # Waste factors based on meal type
        self.meal_waste_factors = {
            'breakfast': 0.15,  # 15% average waste
            'lunch': 0.25,      # 25% average waste
            'dinner': 0.20,     # 20% average waste
            'snack': 0.10       # 10% average waste
        }
        
        # Food type waste tendency
        self.food_waste_tendency = {
            'fries': 0.35,      # High waste
            'rice': 0.25,       # Medium waste
            'salad': 0.20,      # Medium waste
            'bread': 0.15,      # Low waste
            'chicken': 0.10,    # Low waste
            'burger': 0.12,     # Low waste
            'dessert': 0.08,    # Very low waste
            'default': 0.20     # Default waste factor
        }
    
    def calculate_waste(self, detection_results, meal_type='lunch'):
        """Calculate food waste based on YOLO detections"""
        try:
            detections = detection_results.get('detections', [])
            
            if not detections:
                return self.get_default_waste_analysis()
            
            # Base waste factor from meal type
            base_waste_factor = self.meal_waste_factors.get(meal_type, 0.20)
            
            # Calculate total detected weight
            total_weight = sum(d.get('portion_size_g', 0) for d in detections)
            
            if total_weight <= 0:
                return self.get_default_waste_analysis()
            
            # Adjust waste factor based on food types
            adjusted_waste_factor = self.adjust_waste_factor(detections, base_waste_factor)
            
            # Add some randomness (±5%)
            random_factor = random.uniform(-0.05, 0.05)
            final_waste_factor = max(0.05, min(0.5, adjusted_waste_factor + random_factor))
            
            # Calculate waste
            waste_weight = total_weight * final_waste_factor
            waste_percentage = final_waste_factor * 100
            
            # Determine waste level
            waste_level = self.determine_waste_level(waste_percentage)
            
            # Calculate confidence
            confidence = min(0.95, 0.7 + (len(detections) * 0.05))
            
            # Get waste by food type
            waste_by_food = self.calculate_waste_by_food(detections, final_waste_factor)
            
            return {
                'waste_percentage': round(waste_percentage, 1),
                'estimated_weight_g': round(total_weight, 1),
                'estimated_waste_g': round(waste_weight, 1),
                'waste_level': waste_level,
                'condition': self.get_waste_condition(waste_level),
                'confidence': round(confidence, 2),
                'total_items': len(detections),
                'waste_factor_used': round(final_waste_factor, 3),
                'waste_by_food': waste_by_food,
                'suggestions': self.get_waste_suggestions(waste_level, detections)
            }
            
        except Exception as e:
            print(f"❌ Error calculating waste: {str(e)}")
            return self.get_default_waste_analysis()
    
    def adjust_waste_factor(self, detections, base_factor):
        """Adjust waste factor based on detected food types"""
        if not detections:
            return base_factor
        
        adjustments = []
        
        for detection in detections:
            food_class = detection.get('class', '').lower()
            portion_size = detection.get('portion_size_g', 100)
            
            # Get waste tendency for this food
            food_factor = self.food_waste_tendency.get(food_class, self.food_waste_tendency['default'])
            
            # Weight adjustment based on portion size
            weight_factor = portion_size / 100  # Normalize to 100g base
            
            adjustments.append(food_factor * weight_factor)
        
        if adjustments:
            avg_adjustment = sum(adjustments) / len(adjustments)
            # Blend base factor with food-specific factors
            adjusted = (base_factor * 0.6) + (avg_adjustment * 0.4)
            return adjusted
        
        return base_factor
    
    def calculate_waste_by_food(self, detections, waste_factor):
        """Calculate waste amount for each food type"""
        waste_by_food = {}
        
        for detection in detections:
            food_class = detection.get('class', 'unknown')
            portion_size = detection.get('portion_size_g', 0)
            
            # Food-specific waste adjustment
            food_specific_factor = self.food_waste_tendency.get(
                food_class.lower(), 
                self.food_waste_tendency['default']
            )
            
            # Calculate waste for this food
            food_waste = portion_size * waste_factor * (food_specific_factor / 0.2)
            
            if food_class in waste_by_food:
                waste_by_food[food_class]['waste_g'] += food_waste
                waste_by_food[food_class]['portion_g'] += portion_size
            else:
                waste_by_food[food_class] = {
                    'waste_g': food_waste,
                    'portion_g': portion_size,
                    'waste_percentage': (food_waste / portion_size * 100) if portion_size > 0 else 0
                }
        
        # Format results
        formatted_results = []
        for food, data in waste_by_food.items():
            formatted_results.append({
                'food': food,
                'waste_g': round(data['waste_g'], 1),
                'portion_g': round(data['portion_g'], 1),
                'waste_percentage': round(data['waste_percentage'], 1)
            })
        
        return formatted_results
    
    def determine_waste_level(self, waste_percentage):
        """Determine waste level based on percentage"""
        if waste_percentage < 10:
            return 'very_low'
        elif waste_percentage < 20:
            return 'low'
        elif waste_percentage < 30:
            return 'moderate'
        elif waste_percentage < 40:
            return 'high'
        else:
            return 'very_high'
    
    def get_waste_condition(self, waste_level):
        """Get descriptive condition based on waste level"""
        conditions = {
            'very_low': 'Excellent - Minimal Waste',
            'low': 'Good - Acceptable Waste',
            'moderate': 'Average - Needs Attention',
            'high': 'Poor - High Waste',
            'very_high': 'Critical - Excessive Waste'
        }
        return conditions.get(waste_level, 'Unknown')
    
    def get_waste_suggestions(self, waste_level, detections):
        """Get suggestions to reduce waste"""
        suggestions = []
        
        if waste_level in ['high', 'very_high']:
            suggestions.append("Consider reducing portion sizes by 10-15%")
            suggestions.append("Monitor waste patterns for high-waste items")
            
            # Check for specific high-waste foods
            high_waste_foods = ['fries', 'rice', 'salad']
            detected_foods = [d['class'].lower() for d in detections]
            
            for food in high_waste_foods:
                if food in detected_foods:
                    suggestions.append(f"Review preparation methods for {food}")
        
        if waste_level == 'moderate':
            suggestions.append("Track waste daily to identify patterns")
            suggestions.append("Consider implementing waste tracking system")
        
        if waste_level in ['very_low', 'low']:
            suggestions.append("Excellent waste management! Maintain current practices")
            suggestions.append("Share best practices with other locations")
        
        # General suggestions
        suggestions.append("Train staff on proper portion control")
        suggestions.append("Regularly review and update portion sizes")
        
        return suggestions
    
    def get_default_waste_analysis(self):
        """Return default waste analysis when no detections"""
        return {
            'waste_percentage': 0.0,
            'estimated_weight_g': 0.0,
            'estimated_waste_g': 0.0,
            'waste_level': 'unknown',
            'condition': 'No food detected',
            'confidence': 0.0,
            'total_items': 0,
            'waste_factor_used': 0.0,
            'waste_by_food': [],
            'suggestions': ['Upload a clearer image with visible food']
        }