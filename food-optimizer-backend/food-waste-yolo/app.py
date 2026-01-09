from flask import Flask, request, jsonify
from flask_cors import CORS
from ultralytics import YOLO
import cv2
import numpy as np
import os
import traceback

# -----------------------------
# App Initialization
# -----------------------------
app = Flask(__name__)
CORS(app)

# -----------------------------
# Load YOLOv8 Segmentation Model
# -----------------------------
# Make sure best.pt is in the SAME folder as app.py
# -----------------------------
# Load YOLOv8 Model
# -----------------------------
MODEL_PATH = "best.pt"   # just the filename

if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError("❌ best.pt not found. Place it next to app.py")

model = YOLO(MODEL_PATH)
print("✅ YOLO model loaded successfully")


# -----------------------------
# Upload Folder
# -----------------------------
UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# -----------------------------
# Class Definitions
# -----------------------------
NON_FOOD_CLASSES = [
    "plate", "fork", "knife", "spoon", "cup", "tray"
]

# -----------------------------
# API Route
# -----------------------------
@app.route("/analyze", methods=["POST"])
def analyze_image():
    try:
        print("🔥 ANALYZE ENDPOINT HIT")
        print("FILES:", request.files)

        # ---------- Validate Request ----------
        if "image" not in request.files:
            return jsonify({"error": "No image uploaded"}), 400

        file = request.files["image"]

        if file.filename == "":
            return jsonify({"error": "Empty filename"}), 400

        # ---------- Decode Image ----------
        img_bytes = np.frombuffer(file.read(), np.uint8)
        img = cv2.imdecode(img_bytes, cv2.IMREAD_COLOR)

        if img is None:
            return jsonify({"error": "Invalid image format"}), 400

        # ---------- Save Image ----------
        image_path = os.path.join(UPLOAD_FOLDER, file.filename)
        cv2.imwrite(image_path, img)

        # ---------- Run YOLO Prediction ----------
        results = model.predict(
            source=image_path,
            conf=0.25,
            verbose=False
        )

        plate_area = 0.0
        food_area = 0.0
        garbage_area = 0.0

        # ---------- Process Segmentation Masks ----------
        if results and results[0].masks is not None:
            masks = results[0].masks.data
            classes = results[0].boxes.cls

            for i, cls_id in enumerate(classes):
                cls_name = results[0].names[int(cls_id)].lower()
                mask = masks[i].cpu().numpy()
                area = float(np.sum(mask))

                if cls_name == "plate":
                    plate_area += area
                elif cls_name in NON_FOOD_CLASSES:
                    garbage_area += area
                else:
                    food_area += area

        usable_plate_area = plate_area - garbage_area

        waste_percentage = (
            round((food_area / usable_plate_area) * 100, 2)
            if usable_plate_area > 0 else 0.0
        )

        # ---------- Response ----------
        return jsonify({
            "plate_area": round(plate_area, 2),
            "food_area": round(food_area, 2),
            "garbage_area": round(garbage_area, 2),
            "usable_plate_area": round(usable_plate_area, 2),
            "waste_percentage": waste_percentage
        })

    except Exception as e:
        print("🔥 BACKEND ERROR")
        traceback.print_exc()
        return jsonify({
            "error": "Server error",
            "details": str(e)
        }), 500
        
    print("DETECTED CLASSES:", results[0].names)
    print("BOXES:", results[0].boxes)
    print("MASKS:", results[0].masks)

# -----------------------------
# Run Server
# -----------------------------
if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False
    )
