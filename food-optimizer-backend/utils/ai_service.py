# ai_service.py – CLIP Food & Ingredient Waste Analyzer (STABLE)

import os
import tempfile
from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import torch
import clip

app = Flask(__name__)
CORS(app)

# ======================
# LOAD MODEL
# ======================
device = "cuda" if torch.cuda.is_available() else "cpu"
model, preprocess = clip.load("ViT-B/32", device=device)

print(f"✅ CLIP model loaded on {device}")

# ======================
# CATEGORIES
# ======================
FOOD_CATEGORIES = [
    "salad",
    "rice",
    "vegetables",
    "bread",
    "chicken",
    "fruit",
    "pasta",
    "curry",
    "dessert"
]

INGREDIENTS = {
    "salad": ["carrot", "beans", "cabbage", "lettuce", "corn", "tomato"],
    "rice": ["rice grains"],
    "curry": ["gravy", "vegetables"],
    "fruit": ["apple", "banana", "orange"]
}

# ======================
# CATEGORY DETECTION
# ======================
def detect_category(image_path):
    image = preprocess(Image.open(image_path).convert("RGB")).unsqueeze(0).to(device)

    text_inputs = torch.cat([
        clip.tokenize(f"a photo of {food}") for food in FOOD_CATEGORIES
    ]).to(device)

    with torch.no_grad():
        image_features = model.encode_image(image)
        text_features = model.encode_text(text_inputs)
        similarity = (image_features @ text_features.T).squeeze(0)

    probs = similarity.softmax(dim=0).cpu().numpy()
    scores = dict(zip(FOOD_CATEGORIES, probs))

    raw = max(scores, key=scores.get)
    category = "salad" if raw in ["vegetables", "salad"] else raw
    confidence = float(round(scores[raw] * 100, 1))

    return category, confidence

# ======================
# INGREDIENT DETECTION
# ======================
def detect_ingredients(image_path, category, total_weight):
    if category not in INGREDIENTS:
        return {}

    image = preprocess(Image.open(image_path).convert("RGB")).unsqueeze(0).to(device)

    items = INGREDIENTS[category]
    text_inputs = torch.cat([
        clip.tokenize(f"a photo of {item} in a {category}") for item in items
    ]).to(device)

    with torch.no_grad():
        image_features = model.encode_image(image)
        text_features = model.encode_text(text_inputs)
        similarity = (image_features @ text_features.T).squeeze(0)

    probs = similarity.softmax(dim=0).cpu().numpy()
    total = float(sum(probs))

    return {
        item: round((float(p) / total) * total_weight, 1)
        for item, p in zip(items, probs)
    }

# ======================
# HEALTH
# ======================
@app.route("/health")
def health():
    return jsonify({"status": "ok", "model": "CLIP ViT-B/32", "device": device})

# ======================
# DETECT API
# ======================
@app.route("/detect", methods=["POST"])
def detect():
    tmp_path = None

    try:
        if "image" not in request.files:
            return jsonify({"success": False, "message": "No image"}), 400

        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            tmp_path = tmp.name
            request.files["image"].save(tmp_path)

        category, confidence = detect_category(tmp_path)
        weight = 150
        ingredients = detect_ingredients(tmp_path, category, weight)

        waste_pct = round(max(100 - confidence, 10), 1)

        return jsonify({
            "success": True,
            "analysis": {
                "model_used": "CLIP ViT-B/32",
                "category": category,
                "confidence": confidence,
                "estimated_weight_g": weight,
                "waste_percentage": waste_pct,
                "condition": "high_waste" if waste_pct > 40 else "average",
                "ingredients": ingredients
            }
        })

    except Exception as e:
        print("❌ AI Error:", e)
        return jsonify({"success": False, "message": "Detection failed"}), 500

    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)

# ======================
# RUN
# ======================
if __name__ == "__main__":
    print("🚀 AI Service running on http://localhost:5001")
    app.run(host="0.0.0.0", port=5001, debug=False)
