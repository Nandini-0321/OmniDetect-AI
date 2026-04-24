import cv2
import torch
from ultralytics import YOLO
import os
import numpy as np
import base64
import threading

# Global model instance for efficiency
print("--- DEBUG: Loading YOLO model globally for multi-object detection ---")
try:
    # Use yolov8n.pt for speed
    model_path = os.path.join('models', 'yolov8n.pt')
    if not os.path.exists(model_path):
        model_path = "yolov8n.pt" # Fallback to auto-download
    
    global_model = YOLO(model_path)
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    global_model.to(device)
    if device == 'cuda':
        global_model.model.half() # FP16 optimization
    print(f"✅ Multi-object YOLO model loaded successfully on {device.upper()}")
except Exception as e:
    print(f"❌ Global Model Loading Error: {e}")
    global_model = None

class ObjectDetector:
    def __init__(self):
        self.model = global_model
        self.device = 'cuda' if torch.cuda.is_available() else 'cpu'

    def detect_frame(self, frame, conf_threshold=0.4):
        """
        Premium detection visualization: Clean, professional, and readable.
        """
        if self.model is None:
            return frame, []

        results = self.model(
            frame, 
            conf=conf_threshold, 
            imgsz=640, 
            verbose=False,
            device=self.device,
            max_det=50
        )
        
        all_detections = []
        for r in results:
            for box in r.boxes:
                x1, y1, x2, y2 = map(int, box.xyxy[0])
                conf = float(box.conf[0])
                cls = int(box.cls[0])
                label = self.model.names[cls]
                all_detections.append({
                    "class": label,
                    "confidence": conf,
                    "bbox": [x1, y1, x2, y2],
                    "cls": cls
                })

        # --- STEP 5: Sort by confidence ---
        all_detections = sorted(all_detections, key=lambda x: x['confidence'], reverse=True)
        
        # --- STEP 6: Limit max detections ---
        all_detections = all_detections[:15]

        # --- STEP 8: Color Coding ---
        def get_color(name):
            name = name.lower()
            # BGR Format
            if name == 'person': return (255, 120, 0)       # Blue
            if name in ['car', 'bus', 'truck', 'motorcycle', 'bicycle']: 
                return (80, 175, 76)    # Green
            if name in ['dog', 'cat', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe']: 
                return (0, 140, 255)    # Orange
            return (255, 200, 0)        # Soft Cyan

        # Keep track of label positions to prevent overlap
        label_stack = {} # key: x_bucket, value: list of y_ranges

        for det in all_detections:
            x1, y1, x2, y2 = det['bbox']
            label = det['class']
            conf = det['confidence']
            color = get_color(label)
            
            # --- STEP 1: Thin smooth boxes ---
            cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
            
            # --- STEP 7: Format text ---
            label_text = f"{label.capitalize()} {int(conf*100)}%"
            font_scale = 0.5
            thickness = 1
            (lw, lh), baseline = cv2.getTextSize(label_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, thickness)
            
            # --- STEP 2: Position logic ---
            # Try above, if too high, try below
            padding = 6
            text_x = x1
            text_y = y1 - 10 if y1 > 30 else y1 + lh + 15
            
            # --- STEP 4: Prevent overlap (basic vertical stacking) ---
            bucket = x1 // 50 # Group nearby labels
            if bucket not in label_stack: label_stack[bucket] = []
            
            # Shift if overlapping
            attempts = 0
            while any(abs(text_y - existing_y) < (lh + 10) for existing_y in label_stack[bucket]) and attempts < 5:
                text_y += (lh + 15)
                attempts += 1
            
            label_stack[bucket].append(text_y)

            # --- STEP 3: Label background with padding ---
            # Background rectangle
            bg_y1 = text_y - lh - padding
            bg_y2 = text_y + padding // 2
            cv2.rectangle(frame, (text_x, bg_y1), (text_x + lw + padding, bg_y2), color, -1)
            
            # White text
            cv2.putText(frame, label_text, (text_x + padding // 2, text_y - padding // 2), 
                        cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), thickness, cv2.LINE_AA)
                
        return frame, all_detections

    def detect_and_draw(self, image, conf_threshold=0.4):
        """
        Wrapper to maintain compatibility with image detection routes.
        Ensures all objects are detected and drawn.
        """
        return self.detect_frame(image, conf_threshold)

    def base64_to_image(self, base64_string):
        try:
            if "," in base64_string:
                base64_string = base64_string.split(",")[1]
            img_data = base64.b64decode(base64_string)
            nparr = np.frombuffer(img_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            return img
        except Exception as e:
            return None

    def image_to_base64(self, image):
        try:
            _, buffer = cv2.imencode('.jpg', image, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
            base64_string = base64.b64encode(buffer).decode('utf-8')
            return f"data:image/jpeg;base64,{base64_string}"
        except Exception as e:
            return None
