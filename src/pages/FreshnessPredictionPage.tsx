import React, { useEffect, useRef, useState } from 'react';
import {
  Apple,
  Camera,
  Database,
  ImagePlus,
  Leaf,
  Loader2,
  Scale,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FIFO_WINDOW_SIZE } from '../constants/storageModes';
import { useSmartVeg } from '../context/SmartVegContext';

interface ImagePredictionResult {
  prediction: 'Fresh' | 'Not Fresh';
  confidence: number;
  probabilities?: Record<string, number>;
}

export const FreshnessPredictionPage: React.FC = () => {
  const { averages, assessment, datasetAdded, setActivePage } = useSmartVeg();

  const [produceType, setProduceType] = useState<'Fruits' | 'Vegetables'>('Vegetables');
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Direct camera capture state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [predictionResult, setPredictionResult] = useState<ImagePredictionResult | null>(null);
  const [predictionError, setPredictionError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (uploadedPreviewUrl) {
        URL.revokeObjectURL(uploadedPreviewUrl);
      }
    };
  }, [uploadedPreviewUrl]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      stopCameraStream();
    };
  }, []);

  const resizeImageForInference = (file: File, targetSize = 224): Promise<string> => {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Canvas context unavailable.'));
            return;
          }
          ctx.drawImage(img, 0, 0, targetSize, targetSize);
          URL.revokeObjectURL(objectUrl);
          resolve(canvas.toDataURL('image/jpeg', 0.92));
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Failed to decode selected image file.'));
      };
      img.src = objectUrl;
    });
  };

  const runImagePrediction = async (file: File) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setPredicting(true);
    setPredictionResult(null);
    setPredictionError(null);

    try {
      const dataUrl = await resizeImageForInference(file, 224);

      const response = await fetch('/api/image-freshness/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: dataUrl,
          filename: file.name,
          produceType,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        prediction?: 'Fresh' | 'Not Fresh';
        confidence?: number;
        probabilities?: Record<string, number>;
        error?: string;
      };

      if (!response.ok || !payload.ok || !payload.prediction) {
        setPredictionError(
          payload.error || 'Trained image freshness model is not available on the backend yet.'
        );
        return;
      }

      setPredictionResult({
        prediction: payload.prediction,
        confidence: typeof payload.confidence === 'number' ? payload.confidence : 0,
        probabilities: payload.probabilities,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setPredictionError(
        'Unable to reach backend image prediction service (/api/image-freshness/predict).'
      );
    } finally {
      if (abortControllerRef.current === controller) {
        setPredicting(false);
      }
    }
  };

  const handleSelectedFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (uploadedPreviewUrl) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setUploadedPreviewUrl(nextUrl);
    setUploadedFileName(file.name);
    void runImagePrediction(file);
  };

  const handleClearImage = () => {
    if (uploadedPreviewUrl) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
    setPredictionResult(null);
    setPredictionError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (mobileCameraInputRef.current) {
      mobileCameraInputRef.current.value = '';
    }
  };

  const handleOpenCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      mobileCameraInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError(
        'Camera permission was denied or no webcam was detected. Opening device camera input instead.'
      );
      mobileCameraInputRef.current?.click();
    }
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    setCameraOpen(false);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], `camera-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        handleCloseCamera();
        handleSelectedFile(capturedFile);
      },
      'image/jpeg',
      0.92
    );
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-white">Freshness Prediction</h1>
        <p className="mt-1 text-[14px] text-[#8EA295]">
          Image-based produce freshness assessment workspace and separate sensor rule-based
          evaluation.
        </p>
      </div>

      {/* Two-Column Image-Based Freshness Scan & Result Workspace */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Left: New Image Scan */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6">
          <div>
            <div className="flex items-center gap-2.5">
              <ScanLine className="h-5 w-5 text-[#D4F366]" />
              <h2 className="text-[18px] font-bold text-white">Image freshness scan</h2>
            </div>
            <p className="mt-1 text-[13px] text-[#8EA295]">
              Choose a produce type, then upload a photo or take a direct camera photo for
              image-based freshness evaluation.
            </p>

            {/* Fruits / Vegetables Toggle */}
            <div className="mt-5 grid grid-cols-2 rounded-xl border border-[#253C2E] bg-[#0D1912] p-1">
              <button
                type="button"
                onClick={() => setProduceType('Fruits')}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold transition-all ${
                  produceType === 'Fruits'
                    ? 'border border-[#5A3932] bg-[#362420] text-[#F1B6A0]'
                    : 'text-[#8EA295] hover:text-white'
                }`}
              >
                <Apple className="h-4 w-4" />
                <span>Fruits</span>
              </button>
              <button
                type="button"
                onClick={() => setProduceType('Vegetables')}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold transition-all ${
                  produceType === 'Vegetables'
                    ? 'border border-[#3E5C43] bg-[#1F3424] text-[#D4F366]'
                    : 'text-[#8EA295] hover:text-white'
                }`}
              >
                <Leaf className="h-4 w-4" />
                <span>Vegetables</span>
              </button>
            </div>

            {/* Live Camera Viewfinder OR Drag & Drop Upload Zone */}
            {cameraOpen ? (
              <div className="mt-5 overflow-hidden rounded-2xl border border-[#3E5C43] bg-[#0B150F]">
                <div className="relative aspect-[16/10] w-full bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-[#23382A] p-3">
                  <button
                    type="button"
                    onClick={handleCloseCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D4435] bg-[#14231A] px-3.5 py-2 text-[12.5px] font-medium text-[#C8D4CC] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#D4F366] px-4 py-2 text-[13px] font-semibold text-[#0B150F] hover:bg-[#c8eb52]"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture Photo</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleSelectedFile(e.dataTransfer.files[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`mt-5 flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-7 text-center transition-all ${
                    isDragging
                      ? 'border-[#D4F366] bg-[#1B3123]'
                      : 'border-[#2D4736] bg-[#0E1A13]/85 hover:border-[#4B6E54] hover:bg-[#122218]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSelectedFile(e.target.files?.[0])}
                  />
                  <input
                    ref={mobileCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleSelectedFile(e.target.files?.[0])}
                  />
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#35503E] bg-[#182B1F] text-[#D4F366]">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div className="text-[14px] font-semibold text-white">
                    Drag and drop your image here
                  </div>
                  <p className="mt-1 text-[12.5px] text-[#839A8B]">
                    or click to browse a JPG, PNG, or WebP produce photo
                  </p>
                </div>

                {/* Direct Camera Capture Action Button */}
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#3E5C43] bg-[#1D3123] px-4 py-2.5 text-[13px] font-semibold text-[#D4F366] transition-colors hover:bg-[#26402D]"
                >
                  <Camera className="h-4 w-4" />
                  <span>Take Direct Photo</span>
                </button>
              </>
            )}

            {cameraError && (
              <p className="mt-2.5 text-[12px] text-amber-300">{cameraError}</p>
            )}
          </div>

          {/* Dataset / Model Status Notice */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#22372A] bg-[#0E1A13] px-4 py-3">
            <div className="flex items-center gap-2.5 text-[12.5px]">
              <Database className="h-4 w-4 text-[#8EA295]" />
              <span className="font-medium text-[#DCE6DF]">
                {predictionResult
                  ? 'MobileNetV2 Image Model Active'
                  : datasetAdded
                  ? 'Labelled image dataset loaded'
                  : 'Image Model Endpoint: /api/image-freshness/predict'}
              </span>
            </div>
            {uploadedPreviewUrl && (
              <button
                type="button"
                onClick={handleClearImage}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-rose-300 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove photo</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Freshness Result Scanner Frame */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#23382A] bg-[#14231A]/95 p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#D4F366]" />
                <h2 className="text-[18px] font-bold text-white">Freshness result</h2>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                  predictionResult
                    ? predictionResult.prediction === 'Fresh'
                      ? 'border-[#3E5C43] bg-[#1D3123] text-[#D4F366]'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    : 'border-[#2D4435] bg-[#0E1A13] text-[#9BB0A2]'
                }`}
              >
                {predicting
                  ? 'Analyzing...'
                  : predictionResult
                  ? predictionResult.prediction
                  : 'Model Pending'}
              </span>
            </div>

            {/* Scanner Preview Box with Lime Corner Brackets */}
            <div className="relative mt-5 flex h-[285px] items-center justify-center overflow-hidden rounded-2xl border border-[#253C2E] bg-[#0D1912]">
              <span className="pointer-events-none absolute left-4 top-4 z-10 h-6 w-6 rounded-tl-md border-l-2 border-t-2 border-[#D4F366]/80" />
              <span className="pointer-events-none absolute right-4 top-4 z-10 h-6 w-6 rounded-tr-md border-r-2 border-t-2 border-[#D4F366]/80" />
              <span className="pointer-events-none absolute bottom-4 left-4 z-10 h-6 w-6 rounded-bl-md border-b-2 border-l-2 border-[#D4F366]/80" />
              <span className="pointer-events-none absolute bottom-4 right-4 z-10 h-6 w-6 rounded-br-md border-b-2 border-r-2 border-[#D4F366]/80" />

              {uploadedPreviewUrl ? (
                <img
                  src={uploadedPreviewUrl}
                  alt={uploadedFileName ?? 'Uploaded produce preview'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="px-6 text-center">
                  <ImagePlus className="mx-auto mb-2.5 h-8 w-8 text-[#5F7668]" />
                  <div className="text-[13.5px] font-medium text-[#C8D4CC]">
                    No produce photo uploaded
                  </div>
                  <p className="mt-1 text-[12px] text-[#789080]">
                    Upload an image or take a direct photo on the left.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Real ML Result OR Honest Pending/Error Status */}
          <div className="mt-5 rounded-xl border border-[#22372A] bg-[#0E1A13] p-4">
            {predicting ? (
              <div className="flex items-center gap-2.5 text-[13px] text-[#D4F366]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Running MobileNetV2 image freshness inference...</span>
              </div>
            ) : predictionResult ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span className="font-semibold text-white">
                  Prediction:{' '}
                  <span
                    className={
                      predictionResult.prediction === 'Fresh'
                        ? 'text-[#D4F366]'
                        : 'text-rose-300'
                    }
                  >
                    {predictionResult.prediction}
                  </span>
                </span>
                <span className="font-semibold text-[#D4F366]">
                  Confidence: {(predictionResult.confidence * 100).toFixed(1)}%
                </span>
              </div>
            ) : predictionError ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-white">
                    {uploadedFileName ? `Selected Image: ${uploadedFileName}` : 'ML Assessment Status'}
                  </span>
                  <span className="font-medium text-amber-300">Unavailable</span>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8EA295]">
                  {predictionError}
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-white">
                    {uploadedFileName ? `Selected Image: ${uploadedFileName}` : 'ML Assessment Status'}
                  </span>
                  <span className="font-medium text-[#D4F366]">Awaiting Image</span>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8EA295]">
                  Upload or capture a fruit or vegetable photo to run Fresh / Not Fresh
                  classification once the MobileNetV2 model is active.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Separate Sensor Rule-Based Assessment Band */}
      <section className="rounded-2xl border border-[#23382A] bg-[#112017] p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#203427] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#334E3A] bg-[#1D3123] text-[#D4F366]">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-white">
                Sensor Rule-Based Assessment (Separate from Image ML)
              </h2>
              <p className="text-[12.5px] text-[#8EA295]">
                Deterministic condition evaluation using 5-sample ESP32 averages and{' '}
                {assessment.storageMode.shortName} thresholds.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('storage-mode')}
            className="self-start rounded-xl border border-[#2B4333] bg-[#0D1912] px-3.5 py-1.5 text-[12px] font-medium text-[#D4F366] hover:border-[#3E5C43]"
          >
            {assessment.storageMode.shortName}
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-[#22372A] bg-[#0D1912] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#789080]">Condition</div>
            <div className="mt-1 text-[18px] font-bold text-white">
              {assessment.ready && assessment.condition
                ? `${assessment.condition} (${assessment.freshnessPercentage}%)`
                : `Pending (${averages.sampleCount}/${FIFO_WINDOW_SIZE})`}
            </div>
          </div>
          <div className="rounded-xl border border-[#22372A] bg-[#0D1912] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#789080]">5-Sample Gas Avg</div>
            <div className="mt-1 text-[18px] font-bold text-[#D4F366]">
              {averages.ready && averages.gas !== null ? `${averages.gas} ADC` : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-[#22372A] bg-[#0D1912] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#789080]">5-Sample Temp Avg</div>
            <div className="mt-1 text-[18px] font-bold text-white">
              {averages.ready && averages.temperature !== null ? `${averages.temperature} °C` : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-[#22372A] bg-[#0D1912] p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#789080]">5-Sample RH Avg</div>
            <div className="mt-1 text-[18px] font-bold text-white">
              {averages.ready && averages.humidity !== null ? `${averages.humidity} %` : '—'}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
