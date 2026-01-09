import torch
import cv2
import numpy as np
from ultralytics import YOLO
from PIL import Image
import os
import json

class YOLOService:
    def __init__(self, model_path='models/yolov8_food.pt'):
        """Initialize YOLO model for food detection"""
        self.device = 'cuda' if torch.cuda.is_available() else 'cpu'
        print(f"🚀 Loading YOLO model on {self.device}...")
        
        # Try to load model, fallback to pretrained if custom not available
        try:
            if os.path.exists(model_path):
                self.model = YOLO(model_path)
                print(f"✅ Loaded custom YOLO model from {model_path}")
            else:
                # Fallback to pretrained YOLOv8 model
                self.model = YOLO('yolov8n.pt')
                print("⚠️ Custom model not found, using pretrained YOLOv8")
                print("📥 To use food detection, download custom YOLOv8 food model:")
                print("   wget https://github.com/ultralytics/assets/releases/download/v0.0.0/yolov8n.pt")
        except Exception as e:
            print(f"❌ Error loading model: {e}")
            self.model = None
        
        if self.model:
            self.model.to(self.device)
        
        # Food classes mapping
        self.food_classes = self.load_food_classes()
        
        print(f"✅ YOLO service initialized with {len(self.food_classes)} food classes")
    
    def load_food_classes(self):
        """Load food classes from config or use default"""
        # Default food classes (extend based on your dataset)
        food_classes = {
            0: 'chicken',
            1: 'burger',
            2: 'fries',
            3: 'rice',
            4: 'bread',
            5: 'salad',
            6: 'pizza',
            7: 'sandwich',
            8: 'soup',
            9: 'pasta',
            10: 'dessert',
            11: 'fruit',
            12: 'vegetable',
            13: 'fish',
            14: 'meat',
            15: 'egg',
            16: 'cheese',
            17: 'drink',
            18: 'icecream',
            19: 'cake'
        }
        
        # Try to load from config file
        config_path = 'config/food_classes.json'
        if os.path.exists(config_path):
            try:
                with open(config_path, 'r') as f:
                    custom_classes = json.load(f)
                    food_classes.update(custom_classes)
                    print(f"📁 Loaded {len(custom_classes)} custom food classes")
            except Exception as e:
                print(f"⚠️ Could not load food classes config: {e}")
        
        return food_classes
    
    def detect_food(self, image_path):
        """Detect food items in image using YOLO"""
        try:
            if not self.model:
                return self.get_dummy_detections()
            
            # Load image
            img = cv2.imread(image_path)
            if img is None:
                raise ValueError(f"Could not read image from {image_path}")
            
            print(f"📊 Image loaded: {img.shape}")
            
            # Run YOLO inference
            results = self.model(image_path, conf=0.25, iou=0.45, verbose=False)
            
            detections = []
            image_area = img.shape[0] * img.shape[1]
            
            for result in results:
                if result.boxes is not None:
                    for i, box in enumerate(result.boxes):
                        # Extract detection info
                        x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                        confidence = float(box.conf[0])
                        class_id = int(box.cls[0])
                        
                        # Get class name
                        class_name = self.food_classes.get(class_id, f'food_{class_id}')
                        
                        # Calculate bounding box area
                        bbox_area = (x2 - x1) * (y2 - y1)
                        area_percentage = (bbox_area / image_area) * 100
                        
                        # Estimate portion size
                        portion_size = self.estimate_portion_size(class_name, bbox_area)
                        
                        # Add detection
                        detection = {
                            'class': class_name,
                            'class_id': class_id,
                            'confidence': round(confidence, 3),
                            'bbox': [x1, y1, x2, y2],
                            'area': bbox_area,
                            'area_percentage': round(area_percentage, 2),
                            'portion_size_g': portion_size,
                            'color': self.get_class_color(class_id)
                        }
                        
                        detections.append(detection)
                        print(f"   🍽️ Detected: {class_name} ({confidence:.2f}) - {portion_size}g")
            
            # Sort by confidence
            detections.sort(key=lambda x: x['confidence'], reverse=True)
            
            # Get unique foods
            unique_foods = list(set([d['class'] for d in detections]))
            
            return {
                'detections': detections,
                'total_items': len(detections),
                'unique_foods': unique_foods,
                'image_dimensions': img.shape[:2],
                'model_confidence': 0.85 if detections else 0.5
            }
            
        except Exception as e:
            print(f"❌ Error in YOLO detection: {str(e)}")
            return self.get_dummy_detections()
    
    def estimate_portion_size(self, food_class, bbox_area):
        """Estimate portion size in grams based on food class and area"""
        # Base portion sizes (in grams) for different food types
        base_portions = {
            'chicken': 150, 'burger': 200, 'fries': 100, 'rice': 150,
            'bread': 50, 'salad': 75, 'pizza': 300, 'sandwich': 180,
            'soup': 250, 'pasta': 200, 'dessert': 80, 'fruit': 100,
            'vegetable': 70, 'fish': 120, 'meat': 150, 'egg': 50,
            'cheese': 30, 'drink': 250, 'icecream': 100, 'cake': 120
        }
        
        base_weight = base_portions.get(food_class, 100)
        
        # Adjust based on bounding box area (normalized)
        # Assuming 10000 pixels = standard portion
        area_factor = min(bbox_area / 10000, 2.5)  # Cap at 2.5x
        
        estimated_weight = base_weight * area_factor
        
        return int(estimated_weight)
    
    def get_class_color(self, class_id):
        """Get consistent color for each food class"""
        colors = [
            '#FF6B6B', '#4ECDC4', '#FFD166', '#06D6A0', '#118AB2',
            '#EF476F', '#073B4C', '#7209B7', '#3A86FF', '#FB5607',
            '#8338EC', '#FF006E', '#FFBE0B', '#3A86FF', '#FF006E',
            '#8338EC', '#3A86FF', '#FB5607', '#FF006E', '#FFBE0B'
        ]
        return colors[class_id % len(colors)]
    
    def get_dummy_detections(self):
        """Return dummy detections for testing"""
        print("⚠️ Using dummy detections (YOLO model not available)")
        
        detections = [
            {
                'class': 'chicken',
                'class_id': 0,
                'confidence': 0.85,
                'bbox': [100, 100, 300, 300],
                'area': 40000,
                'area_percentage': 25.0,
                'portion_size_g': 150,
                'color': '#FF6B6B'
            },
            {
                'class': 'fries',
                'class_id': 2,
                'confidence': 0.78,
                'bbox': [50, 350, 250, 450],
                'area': 20000,
                'area_percentage': 12.5,
                'portion_size_g': 80,
                'color': '#4ECDC4'
            },
            {
                'class': 'bread',
                'class_id': 4,
                'confidence': 0.65,
                'bbox': [300, 200, 400, 280],
                'area': 8000,
                'area_percentage': 5.0,
                'portion_size_g': 40,
                'color': '#FFD166'
            }
        ]
        
        return {
            'detections': detections,
            'total_items': 3,
            'unique_foods': ['chicken', 'fries', 'bread'],
            'image_dimensions': [640, 480],
            'model_confidence': 0.7
        }
    
    def is_ready(self):
        """Check if model is ready"""
        return self.model is not None