from flask import Flask, request, jsonify
from flask_cors import CORS
from roboflow import Roboflow
import os
import cv2

# ✅ Flask app MUST be defined first
app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# 🔑 Roboflow setup
rf = Roboflow(api_key="3q6kxLvIfXV5rrTsEfSg")
workspace = rf.workspace("kavana-upail")
project = workspace.project("a-popup-will-ask-for-label-name")
model = project.version(1).model


# 🎯 API: upload image → detect food → calculate waste
@app.route("/analyze-food", methods=["POST"])
def analyze_food():
    if "image" not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    image = request.files["image"]
    image_path = os.path.join(UPLOAD_FOLDER, image.filename)
    image.save(image_path)

    # Resize image for YOLO
    img = cv2.imread(image_path)
    if img is None:
        return jsonify({"error": "Invalid image"}), 400

    img = cv2.resize(img, (640, 640))
    cv2.imwrite(image_path, img)

    # 🔍 YOLO inference
    result = model.predict(
        image_path,
        confidence=5,
        overlap=30
    ).json()

    print("🔍 Roboflow predictions:", result)

    h, w, _ = img.shape
    image_area = h * w

    total_food_area = 0
    food_items = []

    # ✅ CASE 1: YOLO detects food
    if len(result.get("predictions", [])) > 0:
        for pred in result["predictions"]:
            box_area = pred["width"] * pred["height"]
            total_food_area += box_area

            food_items.append({
                "class": pred["class"],
                "confidence": round(pred["confidence"] * 100, 2),
                "area": round(box_area, 2)
            })


        waste_percentage = round((total_food_area / image_area) * 100, 2)

        return jsonify({
            "mode": "yolo-detection",
            "food_items": food_items,
            "food_waste_percentage": waste_percentage
        })

    # ⚠️ CASE 2: YOLO fails → FALLBACK ESTIMATION
    else:
        plate_area = image_area * 0.6
        food_area_estimated = plate_area * 0.4
        waste_percentage = round((food_area_estimated * 0.2 / image_area) * 100, 2)

        return jsonify({
            "mode": "estimated-fallback",
            "food_items": [],
            "food_waste_percentage": waste_percentage,
            "note": "YOLO confidence too low; fallback estimation applied"
        })


# ✅ This MUST be at the bottom
if __name__ == "__main__":
    app.run(debug=True)
