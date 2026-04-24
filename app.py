import os
import cv2
from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
from werkzeug.utils import secure_filename
from utils.detection import ObjectDetector
import numpy as np

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# Ensure upload directory exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Initialize Detector (Singleton)
print("--- DEBUG: Initializing ObjectDetector Singleton ---")
detector = ObjectDetector()

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def index():
    return render_template('image_detection.html', device=detector.device.upper())

@app.route('/image-detection')
def image_detection():
    return render_template('image_detection.html', device=detector.device.upper())

@app.route('/live-detection')
def live_detection():
    return render_template('live_detection.html', device=detector.device.upper())

@app.route('/detect-image', methods=['POST'])
def detect_image():
    """
    Handle static image upload detection.
    """
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Load image
        img = cv2.imread(filepath)
        if img is None:
            return jsonify({"error": "Failed to read image"}), 400
            
        # Get threshold from request
        threshold = float(request.form.get('threshold', 0.4))
        print(f"--- DEBUG: Multi-object image detection started (threshold={threshold}) ---")
            
        # Detect ALL objects
        processed_img, detections = detector.detect_and_draw(img, conf_threshold=threshold)
        print(f"--- DEBUG: Image detection complete. Total objects found: {len(detections)} ---")
        
        # Convert to base64 for immediate display
        result_base64 = detector.image_to_base64(processed_img)
        
        return jsonify({
            "success": True,
            "image": result_base64,
            "detections": detections,
            "count": len(detections)
        })
    
    return jsonify({"error": "File type not allowed"}), 400

@app.route('/detect-frame', methods=['POST'])
def detect_frame():
    """
    Handle real-time webcam frame detection (multipart/form-data).
    """
    try:
        if 'image' not in request.files:
            print("--- DEBUG: No image in request.files ---")
            return jsonify({"error": "No image data"}), 400
        
        file = request.files['image']
        npimg = np.frombuffer(file.read(), np.uint8)
        frame = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
        
        if frame is None:
            print("--- DEBUG: Failed to decode frame ---")
            return jsonify({"error": "Invalid image data"}), 400
            
        # Get threshold from form
        threshold = float(request.form.get('threshold', 0.4))
        
        # Resize for speed while maintaining aspect ratio
        h, w = frame.shape[:2]
        target_width = 640
        target_height = int(h * (target_width / w))
        frame = cv2.resize(frame, (target_width, target_height))
        
        # Perform multi-object detection
        processed_frame, detections = detector.detect_frame(frame, conf_threshold=threshold)
        
        print(f"--- DEBUG: Webcam multi-frame processed. Total objects: {len(detections)} (Threshold: {threshold}) ---")
        
        # Encode back to base64 for the frontend to render on canvas
        result_base64 = detector.image_to_base64(processed_frame)
        
        return jsonify({
            "success": True,
            "image": result_base64,
            "detections": detections,
            "count": len(detections)
        })
    except Exception as e:
        print(f"❌ Error in detect_frame: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    # Run server
    app.run(debug=True, host='0.0.0.0', port=5000)
