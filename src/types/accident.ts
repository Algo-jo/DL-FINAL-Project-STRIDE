export interface BoundingBox {
  id: string;
  trackId: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  confidence: number;
  classId: number;
  label: string;
  isAccidentInvolved: boolean;
  isDirectAccidentClass: boolean;
}

export type DetectionStatusLevel = 'Normal' | 'Accident';

export type SeverityClass = 'mild' | 'moderate' | 'severe';
export type VerifiedSeverity = SeverityClass | 'none';

export interface StrideVerificationJson {
  is_accident: boolean;
  verified_severity: VerifiedSeverity;
  confidence_note: string;
  involved_vehicles: string;
  false_positive_reason: string | null;
}

export interface NormalizedBox1000 {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface PhotoAnalysisResult {
  verification: StrideVerificationJson;
  visual_analysis: string;
  emergency_report: string;
  detected_bbox: NormalizedBox1000 | null;
  highlight_label: string;
  model: string;
  analyzed_at_iso: string;
}

export interface PhotoInputMetadata {
  fileName: string;
  photoTimestamp: string;
  detectedClass: SeverityClass;
  confidence: number; // 0..1
  bboxText: string; // e.g. "[120, 180, 480, 410]" or empty
  manualBox1000: NormalizedBox1000 | null;
}

export interface AccidentTrigger {
  className: string;
  confidence: number;
  reason: string;
  bboxXyxy: [number, number, number, number];
  collisionBox: { x1: number; y1: number; x2: number; y2: number };
  involvedLabels: string[];
}

export interface FrameInferenceResult {
  frameIndex: number;
  confirmedBoxes: BoundingBox[];
  status: DetectionStatusLevel;
  accidentDetected: boolean;
  accidentTrigger: AccidentTrigger | null;
  highestRawConfidence: number;
  isNight: boolean;
  meanLuma: number;
  rejectedStationaryCandidates: number;
  rejectedTurningOrCruiseCandidates: number;
  inferenceMs: number;
  timestampSec: number;
}

export interface IncidentLogEntry {
  id: string;
  incidentId: string;
  videoName: string;
  frameIndex: number;
  videoTimestampSec: number;
  videoTimestampFormatted: string;
  detectedAtIso: string;
  detectedAtFormatted: string;
  className: string;
  bboxXyxy: [number, number, number, number];
  location: string;
  confidence: number;
  snapshotDataUrl?: string;
  // Photo-mode STRIDE Gemini fields
  entryType?: 'photo' | 'video';
  photoTimestamp?: string;
  yoloClass?: SeverityClass;
  verification?: StrideVerificationJson;
  visualAnalysis?: string;
  emergencyReport?: string;
  highlightDataUrl?: string;
}

export interface DetectorConfig {
  enableNightClahe: boolean;
  nightLumaThreshold: number;
  claheClipLimit: number;
  claheGridSize: [number, number];
  confTriggerDay: number;
  confTriggerNight: number;
  confTrack: number;
  iouThreshold: number;
  consecutiveFramesRequired: number;
  persistenceIouMin: number;
  maxMissedFrames: number;
  postCrashHoldSeconds: number;
  postCrashReattachIou: number;
  bboxSmoothingAlpha: number;
  enableMotionGate: boolean;
  motionHistorySeconds: number;
  minNetDisplacementDiag: number;
  minPreImpactSpeedDiag: number;
  minRoiPixelMotion: number;
  enableCrashKinematicsGate: boolean;
  minImpactSpeedDropRatio: number;
  minSpinoutAngleDeg: number;
  minAspectRatioCollapse: number;
  minVehicleOverlapIou: number;
  cooldownSeconds: number;
  targetFps: number;
  cameraLocation: string;
}

export type ModelStatus =
  | { state: 'idle' }
  | { state: 'loading'; progressText: string; percent: number }
  | {
      state: 'ready';
      modelName: string;
      inputShape: string;
      outputShape: string;
      executionProvider: 'webgpu' | 'wasm';
      classesCount: number;
      hasDirectAccidentClass: boolean;
    }
  | { state: 'error'; message: string };
