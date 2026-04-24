from ultralytics import YOLO
import os
import torch

def train_custom_model():
    """
    Script to train YOLOv8 on a custom dataset (e.g., Tiger, Lion).
    Ensure your dataset is in YOLO format with a data.yaml file.
    """
    # 1. Detect Device (Auto-fallback to CPU)
    device = 0 if torch.cuda.is_available() else 'cpu'
    print(f"🖥️ Using device: {'GPU (0)' if device == 0 else 'CPU'}")

    # 2. Load a base model
    model = YOLO('yolov8s.pt') 

    # 3. Define data.yaml path
    data_yaml = 'custom_data.yaml' 

    if not os.path.exists(data_yaml):
        print(f"❌ Error: {data_yaml} not found. Please create it first.")
        return

    # 4. Start Training
    print("🚀 Starting Custom Training...")
    results = model.train(
        data=data_yaml,
        epochs=50,
        imgsz=640,
        batch=16,
        optimizer='AdamW',
        device=device, # Auto-detected device
        project='models',
        name='custom_training',
        exist_ok=True,
        # Augmentations
        hsv_h=0.015,
        hsv_s=0.7,
        hsv_v=0.4,
        degrees=10.0,
        translate=0.1,
        scale=0.5,
        shear=0.0,
        flipud=0.0,
        fliplr=0.5,
        mosaic=1.0,
    )

    # 4. Save the best model
    best_model_path = os.path.join('models', 'custom_training', 'weights', 'best.pt')
    if os.path.exists(best_model_path):
        os.rename(best_model_path, os.path.join('models', 'custom_yolov8.pt'))
        print("✅ Custom model saved as models/custom_yolov8.pt")

if __name__ == "__main__":
    train_custom_model()
