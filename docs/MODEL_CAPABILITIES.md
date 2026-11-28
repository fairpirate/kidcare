# Model Capabilities & Limitations

## Local Computer Vision (`ObjectDetectionService` & `HazardDetectionService`)
- **Model**: MediaPipe Tasks Vision `ObjectDetector` using `efficientdet_lite0` (COCO-80 classes).
- **Supported Hazard Proxies**: `knife`, `scissors`, `fork`, `wine glass`, `bottle`, `cup`, `vase`, `oven`, `microwave`, `toaster`.
- **Experimental**: `laptop`, `tv`, `cell phone`, `remote`, `keyboard`, generic `bottle` (cannot read medication labels locally).
- **Unsupported (Explicitly Disclosed)**: Small choking hazards (coins, button batteries), electrical outlets/cables, open flames, broken glass, cleaning products, and plastic bags.
- **Proximity**: Estimated from 2D frame coordinates and parent-drawn polygon zones; does not measure physical 3D depth.

## Speech Input (`SpeechInputService` & `WisprFlowAdapter`)
- **Wispr Flow**: Supports official Wispr Flow API (when server token is configured) and external Wispr Flow dictation into editable text fields. Browser Web Speech API is never mislabeled as Wispr Flow.
