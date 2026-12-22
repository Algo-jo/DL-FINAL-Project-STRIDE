import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileImage,
  FileText,
  ImagePlus,
  Loader2,
  Pencil,
  Upload,
  X,
} from 'lucide-react';

interface DetectionItem {
  class: string;
  confidence: number;
  bbox: number[];
}

interface PredictionResponse {
  alert_triggered: boolean;
  detections: DetectionItem[];
  image_base64: string;
  cropped_image_base64?: string;
}

const NGROK_PREDICT_URL = 'https://upper-heading-snowy.ngrok-free.dev/predict';

export function PhotoDetectionStage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [customName, setCustomName] = useState<string>('');
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResponse & { cropped_image_base64: string } | null>(null);
  const [submissionTime, setSubmissionTime] = useState<string>('');

  const handleFileSelected = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
    setCustomName(file.name);
    setIsEditingName(false);
    setNotes('');

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setResult(null);

    const nowFormatted = new Date().toLocaleString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setSubmissionTime(nowFormatted);

    await runDetection(file, objectUrl);
  };

  const computeCroppedImageBase64 = (
    imgEl: HTMLImageElement,
    detections: DetectionItem[]
  ): Promise<string> => {
    return new Promise((resolve) => {
      if (!detections || detections.length === 0) {
        resolve('');
        return;
      }
      // Find top detection by confidence
      const top = detections.reduce((best, cur) =>
        cur.confidence > best.confidence ? cur : best
      );
      const [x1, y1, x2, y2] = top.bbox; // [xmin, ymin, xmax, ymax]
      const iw = imgEl.naturalWidth || imgEl.width;
      const ih = imgEl.naturalHeight || imgEl.height;

      const padX = Math.round((x2 - x1) * 0.15);
      const padY = Math.round((y2 - y1) * 0.15);
      const cx1 = Math.max(0, Math.floor(x1 - padX));
      const cy1 = Math.max(0, Math.floor(y1 - padY));
      const cx2 = Math.min(iw, Math.ceil(x2 + padX));
      const cy2 = Math.min(ih, Math.ceil(y2 + padY));
      const cw = Math.max(10, cx2 - cx1);
      const ch = Math.max(10, cy2 - cy1);

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }

      ctx.drawImage(imgEl, cx1, cy1, cw, ch, 0, 0, cw, ch);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    });
  };

  const runDetection = async (file: File, objectUrl: string) => {
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('conf', '0.75');

      const resp = await fetch(NGROK_PREDICT_URL, {
        method: 'POST',
        headers: {
          'ngrok-skip-browser-warning': 'true',
        },
        body: formData,
      });

      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(`Backend error (HTTP ${resp.status}): ${text || resp.statusText}`);
      }

      const data = (await resp.json()) as PredictionResponse;

      // Generate cropped image from bbox if backend didn't return cropped_image_base64
      let croppedBase64 = data.cropped_image_base64 || '';
      if (!croppedBase64 && data.detections && data.detections.length > 0) {
        const img = new Image();
        img.src = objectUrl;
        await new Promise((r) => {
          if (img.complete) r(null);
          else img.onload = () => r(null);
        });
        croppedBase64 = await computeCroppedImageBase64(img, data.detections);
      }

      setResult({
        ...data,
        cropped_image_base64: croppedBase64 || data.image_base64,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to connect to backend. Please ensure the ngrok server is active.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getImageSrc = (base64Str: string) => {
    if (!base64Str) return '';
    const clean = base64Str.trim();
    if (clean.startsWith('data:image/')) return clean;
    return `data:image/jpeg;base64,${clean}`;
  };

  const getTopClassification = () => {
    if (!result || !result.detections || result.detections.length === 0) {
      return 'Normal / No Detection';
    }
    const top = result.detections.reduce((best, cur) =>
      cur.confidence > best.confidence ? cur : best
    );
    return `${top.class.toUpperCase()} : ${(top.confidence * 100).toFixed(1)}%`;
  };

  const handleExportPdf = () => {
    const fileName = customName || selectedFile?.name || 'traffic_image.jpg';
    const classification = getTopClassification();
    const optionalNotes = notes.trim() ? notes.trim() : '-';

    const pdfHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>STRIDE Incident Report - ${fileName}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 30px; color: #111; line-height: 1.4; }
    .header { border-bottom: 3px solid #dc2626; padding-bottom: 10px; margin-bottom: 20px; }
    h1 { font-size: 20px; color: #dc2626; margin: 0 0 4px 0; text-transform: uppercase; }
    .subtitle { font-size: 12px; color: #555; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px; }
    .card h3 { font-size: 14px; margin-top: 0; color: #1e293b; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; }
    .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 13px; }
    .label { font-weight: bold; color: #475569; }
    .value { color: #0f172a; text-align: right; }
    .images-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 16px 0; }
    .image-box { text-align: center; background: #000; padding: 8px; border-radius: 6px; border: 1px solid #cbd5e1; }
    .image-box h4 { color: #fff; font-size: 12px; margin: 0 0 6px 0; }
    .image-box img { max-width: 100%; max-height: 240px; border-radius: 4px; object-fit: contain; }
    .notes-box { background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 12px; margin-top: 20px; font-size: 12px; }
    .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>STRIDE Incident Report</h1>
    <div class="subtitle">Smart Traffic Response &amp; Incident Detection Engine</div>
  </div>

  <div class="card">
    <h3>Incident Summary</h3>
    <div class="row"><span class="label">File Name:</span><span class="value">${fileName}</span></div>
    <div class="row"><span class="label">Timestamp:</span><span class="value">${submissionTime}</span></div>
    <div class="row"><span class="label">Classification:</span><span class="value" style="color: #dc2626; font-weight: bold;">${classification}</span></div>
  </div>

  <div class="images-grid">
    <div class="image-box">
      <h4>Original Image</h4>
      <img src="${previewUrl || ''}" alt="Original" />
    </div>
    <div class="image-box">
      <h4>Cropped Image (BBox)</h4>
      <img src="${getImageSrc(result?.cropped_image_base64 || result?.image_base64 || '')}" alt="Cropped" />
    </div>
  </div>

  <div class="notes-box">
    <strong>Additional Notes / Remarks:</strong><br/>
    ${optionalNotes}
  </div>

  <div class="footer">
    This document was automatically generated by the STRIDE system &bull; ${new Date().toLocaleString('en-US')}
  </div>

  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(pdfHtml);
      printWindow.document.close();
    }
  };

  return (
    <section id="photo-detector" className="space-y-6 pb-12">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/bmp,.jpg,.jpeg,.png,.webp,.bmp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileSelected(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      {!selectedFile ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFileSelected(file);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-28 sm:py-32 text-center transition-colors ${
            isDragging
              ? 'border-red-500 bg-red-500/5'
              : 'border-slate-700/80 bg-[#111827] hover:border-slate-600'
          }`}
        >
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-slate-700 bg-[#182235] text-slate-200">
            <Upload className="h-9 w-9" />
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 max-w-xl">
            Upload Image for Accident Detection
          </h2>

          {errorMsg && (
            <div className="mt-5 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="mt-8">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2.5 rounded-xl bg-red-600 px-7 py-3.5 text-base font-semibold text-white hover:bg-red-500 transition-colors cursor-pointer"
            >
              <ImagePlus className="h-5 w-5" />
              Select Image File
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="rounded p-1 text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Left: Original Image & Cropped Image Side-by-Side | Right: Static Report */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
            {/* Left: Original Image & Cropped Image Side-by-Side */}
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#111827] shadow-lg">
              <div className="border-b border-slate-800 bg-[#0E1420] px-4 py-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Detection Visualizations
                </h3>
                <span className="font-mono text-xs text-slate-400">
                  Classification: {getTopClassification()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-black p-4 min-h-[380px] items-center">
                {isLoading ? (
                  <div className="col-span-2 flex flex-col items-center justify-center py-24">
                    <Loader2 className="h-8 w-8 animate-spin text-red-500" />
                    <span className="mt-3 text-xs text-slate-300">
                      Processing detection &amp; cropping...
                    </span>
                  </div>
                ) : (
                  <>
                    {/* Original Image Card */}
                    <div className="flex flex-col items-center bg-[#0B0F17] rounded-lg p-2.5 border border-slate-800">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Original Image
                      </span>
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt="Original"
                          className="max-h-[320px] w-auto rounded object-contain"
                        />
                      ) : (
                        <div className="py-20 text-xs text-slate-500">No image</div>
                      )}
                    </div>

                    {/* Cropped Image Card */}
                    <div className="flex flex-col items-center bg-[#0B0F17] rounded-lg p-2.5 border border-slate-800">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400 mb-2">
                        Cropped Image (BBox)
                      </span>
                      {result?.cropped_image_base64 || result?.image_base64 ? (
                        <img
                          src={getImageSrc(result?.cropped_image_base64 || result?.image_base64 || '')}
                          alt="Cropped BBox"
                          className="max-h-[320px] w-auto rounded object-contain"
                        />
                      ) : (
                        <div className="py-20 text-xs text-slate-500">No crop available</div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
                <span className="truncate font-mono">{customName || selectedFile.name}</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 cursor-pointer font-medium"
                >
                  <FileImage className="h-3.5 w-3.5" />
                  Change Image
                </button>
              </div>
            </div>

            {/* Right: Static Report */}
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-5 shadow-lg">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <FileText className="h-4 w-4 text-red-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Incident Report
                </h3>
              </div>

              <div className="space-y-4 font-mono text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#0B0F17] p-4 space-y-3.5">
                  {/* Editable File Name with Pencil Icon */}
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                    <span className="text-slate-500 uppercase">File Name</span>
                    <div className="flex items-center gap-2 min-w-0">
                      {isEditingName ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                            className="rounded border border-slate-700 bg-[#111827] px-2 py-1 text-xs text-slate-100 font-mono focus:border-red-500 focus:outline-none w-44"
                          />
                          <button
                            type="button"
                            onClick={() => setIsEditingName(false)}
                            className="rounded bg-red-600 p-1 text-white hover:bg-red-500 cursor-pointer"
                            title="Save"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-slate-100 font-semibold truncate max-w-[190px]">
                            {customName}
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsEditingName(true)}
                            className="text-slate-400 hover:text-sky-400 cursor-pointer p-1"
                            title="Edit Name"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between border-b border-slate-800/80 pb-2.5">
                    <span className="text-slate-500 uppercase">Timestamp</span>
                    <span className="text-slate-200">{submissionTime}</span>
                  </div>

                  <div className="flex justify-between pb-1">
                    <span className="text-slate-500 uppercase">Classification</span>
                    <span className="text-red-400 font-bold">{getTopClassification()}</span>
                  </div>
                </div>

                {/* Optional Notes Section */}
                <div className="space-y-1.5 pt-1">
                  <label className="block text-[11px] uppercase tracking-wider text-slate-400 font-sans">
                    Additional Notes / Remarks (Optional):
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter any additional notes or remarks for this report..."
                    rows={3}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] p-3 text-xs font-sans text-slate-100 placeholder:text-slate-600 focus:border-red-500 focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={!result}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-lg"
                >
                  <Download className="h-4 w-4" />
                  Export Report (.pdf / Print)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
