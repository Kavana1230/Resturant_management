from transformers import pipeline, AutoTokenizer, AutoModelForSequenceClassification
import torch
import numpy as np
import re
from typing import List, Dict

class BERTService:
    def __init__(self):
        """Initialize BERT models for sentiment analysis"""
        print("🤖 Loading BERT models...")
        
        try:
            # Multilingual sentiment analysis model
            self.sentiment_analyzer = pipeline(
                "sentiment-analysis",
                model="nlptown/bert-base-multilingual-uncased-sentiment",
                tokenizer="nlptown/bert-base-multilingual-uncased-sentiment",
                device=-1  # -1 for CPU, 0 for GPU
            )
            print("✅ Multilingual BERT model loaded")
            
        except Exception as e:
            print(f"⚠️ Could not load multilingual model: {e}")
            print("📥 To download model:")
            print("   from transformers import pipeline")
            print("   analyzer = pipeline('sentiment-analysis', model='nlptown/bert-base-multilingual-uncased-sentiment')")
            self.sentiment_analyzer = None
        
        # Aspect keywords for restaurant reviews
        self.aspect_keywords = {
            'food_quality': ['taste', 'flavor', 'delicious', 'spicy', 'fresh', 'quality', 
                           'cooked', 'raw', 'dry', 'juicy', 'crispy', 'soggy'],
            'service': ['service', 'staff', 'waiter', 'friendly', 'rude', 'helpful', 
                       'slow', 'fast', 'attentive', 'ignored', 'management'],
            'cleanliness': ['clean', 'dirty', 'hygiene', 'messy', 'tidy', 'maintenance'],
            'ambience': ['atmosphere', 'music', 'noisy', 'quiet', 'crowded', 'space',
                        'decor', 'lighting', 'comfortable'],
            'price': ['price', 'expensive', 'cheap', 'value', 'worth', 'cost',
                     'affordable', 'overpriced', 'budget'],
            'delivery': ['delivery', 'delivered', 'driver', 'packaging', 'late',
                        'early', 'on_time', 'temperature', 'missing']
        }
        
        # Common food keywords
        self.food_keywords = [
            'chicken', 'burger', 'fries', 'rice', 'pizza', 'sandwich',
            'salad', 'soup', 'pasta', 'dessert', 'drink', 'coffee',
            'tea', 'juice', 'beverage', 'meal', 'breakfast', 'lunch',
            'dinner', 'snack', 'appetizer', 'main course', 'side dish'
        ]
    
    def analyze_sentiment(self, text: str, language: str = 'en'):
        """Analyze sentiment of text using BERT"""
        try:
            if not text or len(text.strip()) < 3:
                return self.get_neutral_sentiment()
            
            # Clean text
            cleaned_text = self.clean_text(text)
            
            if not self.sentiment_analyzer:
                return self.fallback_sentiment_analysis(cleaned_text)
            
            # Run sentiment analysis (truncate to 512 tokens)
            result = self.sentiment_analyzer(cleaned_text[:512])[0]
            
            # Map to standardized format
            sentiment_label = result['label']
            confidence = result['score']
            
            # Convert star rating to sentiment
            sentiment_mapping = {
                '1 star': 'very_negative',
                '2 stars': 'negative',
                '3 stars': 'neutral',
                '4 stars': 'positive',
                '5 stars': 'very_positive'
            }
            
            sentiment = sentiment_mapping.get(sentiment_label, 'neutral')
            
            # Convert to numeric score (-1 to 1)
            score_mapping = {
                'very_negative': -0.8,
                'negative': -0.4,
                'neutral': 0.0,
                'positive': 0.4,
                'very_positive': 0.8
            }
            
            sentiment_score = score_mapping.get(sentiment, 0.0)
            
            # Adjust based on text content
            adjusted_score = self.adjust_sentiment_score(sentiment_score, cleaned_text)
            
            return {
                'sentiment': sentiment,
                'sentiment_score': round(adjusted_score, 3),
                'confidence': round(confidence, 3),
                'original_label': sentiment_label,
                'text_preview': cleaned_text[:100] + '...' if len(cleaned_text) > 100 else cleaned_text
            }
            
        except Exception as e:
            print(f"❌ Error in sentiment analysis: {str(e)}")
            return self.get_neutral_sentiment()
    
    def clean_text(self, text: str) -> str:
        """Clean and preprocess text"""
        # Remove extra whitespace
        text = re.sub(r'\s+', ' ', text).strip()
        
        # Remove special characters but keep basic punctuation
        text = re.sub(r'[^\w\s.,!?]', '', text)
        
        return text
    
    def adjust_sentiment_score(self, base_score: float, text: str) -> float:
        """Adjust sentiment score based on text content"""
        text_lower = text.lower()
        adjustments = 0
        
        # Check for intensifiers
        intensifiers = ['very', 'extremely', 'really', 'so', 'too', 'absolutely']
        for word in intensifiers:
            if word in text_lower:
                adjustments += 0.1 if base_score > 0 else -0.1
        
        # Check for negations
        negations = ['not', "n't", 'never', 'no', 'none']
        for word in negations:
            if word in text_lower:
                adjustments -= 0.15
        
        # Check for positive/negative words
        positive_words = ['love', 'excellent', 'amazing', 'great', 'perfect', 'best', 'awesome']
        negative_words = ['hate', 'terrible', 'awful', 'worst', 'bad', 'poor', 'disappointed']
        
        for word in positive_words:
            if word in text_lower:
                adjustments += 0.05
        
        for word in negative_words:
            if word in text_lower:
                adjustments -= 0.05
        
        # Apply adjustments with bounds
        adjusted_score = base_score + adjustments
        return max(-1.0, min(1.0, adjusted_score))
    
    def extract_keywords(self, text: str, top_k: int = 8) -> List[str]:
        """Extract keywords from text"""
        try:
            text_lower = text.lower()
            words = re.findall(r'\b[a-z]{3,}\b', text_lower)
            
            # Remove common stopwords
            stopwords = set([
                'the', 'and', 'but', 'for', 'with', 'was', 'were', 'have', 'has',
                'had', 'this', 'that', 'these', 'those', 'from', 'about', 'when',
                'where', 'which', 'would', 'could', 'should', 'they', 'their'
            ])
            
            filtered_words = [w for w in words if w not in stopwords]
            
            # Count frequencies
            word_counts = {}
            for word in filtered_words:
                if word in word_counts:
                    word_counts[word] += 1
                else:
                    word_counts[word] = 1
            
            # Sort by frequency
            sorted_words = sorted(word_counts.items(), key=lambda x: x[1], reverse=True)
            
            # Get top keywords
            keywords = [word for word, count in sorted_words[:top_k]]
            
            # Add food-related keywords if found
            food_found = [kw for kw in keywords if kw in self.food_keywords]
            if food_found:
                keywords = food_found + [kw for kw in keywords if kw not in food_found][:top_k-len(food_found)]
            
            return keywords[:top_k]
            
        except Exception as e:
            print(f"❌ Error extracting keywords: {str(e)}")
            return []
    
    def extract_aspects(self, text: str) -> Dict[str, List[Dict]]:
        """Extract aspects and their sentiments from text"""
        aspects_found = {}
        text_lower = text.lower()
        
        for aspect, keywords in self.aspect_keywords.items():
            matches = []
            for keyword in keywords:
                if keyword in text_lower:
                    # Find context around keyword
                    start = max(0, text_lower.find(keyword) - 30)
                    end = min(len(text), text_lower.find(keyword) + len(keyword) + 30)
                    context = text[start:end].strip()
                    
                    if context:
                        # Analyze sentiment of this aspect
                        aspect_sentiment = self.analyze_sentiment(context)
                        
                        matches.append({
                            'keyword': keyword,
                            'context': context,
                            'sentiment': aspect_sentiment['sentiment'],
                            'score': aspect_sentiment['sentiment_score']
                        })
            
            if matches:
                # Calculate average sentiment for this aspect
                avg_score = sum(m['score'] for m in matches) / len(matches)
                aspects_found[aspect] = {
                    'matches': matches,
                    'average_sentiment': self.score_to_sentiment(avg_score),
                    'average_score': round(avg_score, 3)
                }
        
        return aspects_found
    
    def score_to_sentiment(self, score: float) -> str:
        """Convert numeric score to sentiment label"""
        if score >= 0.3:
            return 'positive'
        elif score <= -0.3:
            return 'negative'
        else:
            return 'neutral'
    
    def fallback_sentiment_analysis(self, text: str):
        """Fallback sentiment analysis when BERT model is not available"""
        text_lower = text.lower()
        
        # Simple rule-based sentiment
        positive_words = ['good', 'great', 'excellent', 'amazing', 'love', 'best', 'perfect']
        negative_words = ['bad', 'poor', 'terrible', 'worst', 'hate', 'awful', 'disappointed']
        
        positive_count = sum(1 for word in positive_words if word in text_lower)
        negative_count = sum(1 for word in negative_words if word in text_lower)
        
        if positive_count > negative_count:
            sentiment = 'positive'
            score = 0.4
        elif negative_count > positive_count:
            sentiment = 'negative'
            score = -0.4
        else:
            sentiment = 'neutral'
            score = 0.0
        
        return {
            'sentiment': sentiment,
            'sentiment_score': score,
            'confidence': 0.7,
            'original_label': f'{sentiment} (rule-based)',
            'text_preview': text[:100]
        }
    
    def get_neutral_sentiment(self):
        """Return neutral sentiment for error cases"""
        return {
            'sentiment': 'neutral',
            'sentiment_score': 0.0,
            'confidence': 0.5,
            'original_label': 'neutral',
            'text_preview': ''
        }
    
    def is_ready(self):
        """Check if model is ready"""
        return self.sentiment_analyzer is not None