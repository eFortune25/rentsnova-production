import { useState, useRef, useCallback, useEffect } from "react";
import { Video, Square, Upload, X, Camera, Mic, MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { INSPECTION_LIMITS } from "@/services/inspections.service";

interface VideoRecorderProps {
  onVideoRecorded: (file: File, durationSeconds: number) => void;
  onUpload: (file: File, durationSeconds: number) => void;
  disabled?: boolean;
  maxDurationSeconds?: number;
}

export function VideoRecorder({
  onVideoRecorded,
  onUpload,
  disabled = false,
  maxDurationSeconds = INSPECTION_LIMITS.MAX_VIDEO_DURATION_SECONDS,
}: VideoRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopStream();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });

      streamRef.current = stream;
      setHasPermission(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        await videoRef.current.play();
      }

      setIsPreviewing(true);
    } catch (err) {
      console.error("Camera access error:", err);
      setHasPermission(false);
      if (err instanceof Error) {
        if (err.name === "NotAllowedError") {
          setError("Camera permission denied. Please allow camera access.");
        } else if (err.name === "NotFoundError") {
          setError("No camera found on this device.");
        } else {
          setError(`Camera error: ${err.message}`);
        }
      }
    }
  };

  const startRecording = useCallback(() => {
    if (!streamRef.current) return;

    setError(null);
    chunksRef.current = [];

    try {
      const mediaRecorder = new MediaRecorder(streamRef.current, {
        mimeType: "video/webm;codecs=vp9,opus",
      });

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        setRecordedBlob(blob);

        // Show recorded video
        if (videoRef.current) {
          videoRef.current.srcObject = null;
          videoRef.current.src = URL.createObjectURL(blob);
          videoRef.current.muted = false;
          videoRef.current.controls = true;
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(1000); // Collect data every second
      setIsRecording(true);
      setRecordingTime(0);

      // Timer
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          const newTime = prev + 1;
          // Auto-stop at max duration
          if (newTime >= maxDurationSeconds) {
            stopRecording();
          }
          return newTime;
        });
      }, 1000);
    } catch (err) {
      console.error("Recording error:", err);
      setError("Failed to start recording");
    }
  }, [maxDurationSeconds]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      stopStream();
    }
  }, [isRecording, stopStream]);

  const discardRecording = useCallback(() => {
    setRecordedBlob(null);
    setRecordingTime(0);
    setIsPreviewing(false);
    if (videoRef.current) {
      videoRef.current.src = "";
      videoRef.current.controls = false;
    }
  }, []);

  const saveRecording = useCallback(() => {
    if (!recordedBlob) return;

    const file = new File([recordedBlob], `recording_${Date.now()}.webm`, {
      type: "video/webm",
    });

    onVideoRecorded(file, recordingTime);
    discardRecording();
  }, [recordedBlob, recordingTime, onVideoRecorded, discardRecording]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file type
    if (!file.type.startsWith("video/")) {
      setError("Please select a video file");
      return;
    }

    // Check file size
    if (file.size > INSPECTION_LIMITS.MAX_TOTAL_SIZE_BYTES) {
      setError("File is too large. Maximum size is 1GB.");
      return;
    }

    // Get video duration
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = Math.round(video.duration);
      if (duration > maxDurationSeconds) {
        setError(`Video is too long. Maximum duration is ${maxDurationSeconds / 60} minutes.`);
        return;
      }
      onUpload(file, duration);
    };
    video.src = URL.createObjectURL(file);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const progressPercent = (recordingTime / maxDurationSeconds) * 100;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 space-y-4">
        {/* Error */}
        {error && (
          <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            {error}
            <Button
              variant="ghost"
              size="sm"
              className="ml-2 h-auto p-0"
              onClick={() => setError(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Video Preview */}
        <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
          />

          {/* Overlay when not previewing */}
          {!isPreviewing && !recordedBlob && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
              <Camera className="h-16 w-16 mb-2 opacity-50" />
              <p>Camera preview</p>
            </div>
          )}

          {/* Recording indicator */}
          {isRecording && (
            <div className="absolute top-4 left-4 flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-red-500 animate-pulse" />
              <span className="text-white font-mono text-sm bg-black/50 px-2 py-1 rounded">
                {formatTime(recordingTime)} / {formatTime(maxDurationSeconds)}
              </span>
            </div>
          )}
        </div>

        {/* Recording Progress */}
        {isRecording && (
          <div className="space-y-1">
            <Progress value={progressPercent} className="h-2" />
            <p className="text-xs text-muted-foreground text-center">
              {formatTime(maxDurationSeconds - recordingTime)} remaining
            </p>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap gap-2">
          {!isPreviewing && !recordedBlob && (
            <>
              <Button
                onClick={startCamera}
                disabled={disabled}
                className="flex-1"
              >
                <Camera className="h-4 w-4 mr-2" />
                Start Camera
              </Button>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled}
                className="flex-1"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Video
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={handleFileUpload}
              />
            </>
          )}

          {isPreviewing && !isRecording && !recordedBlob && (
            <>
              <Button
                onClick={startRecording}
                disabled={disabled}
                className="flex-1 bg-red-500 hover:bg-red-600"
              >
                <Video className="h-4 w-4 mr-2" />
                Start Recording
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  stopStream();
                  setIsPreviewing(false);
                }}
              >
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </>
          )}

          {isRecording && (
            <Button
              onClick={stopRecording}
              className="flex-1 bg-red-500 hover:bg-red-600"
            >
              <Square className="h-4 w-4 mr-2" />
              Stop Recording ({formatTime(recordingTime)})
            </Button>
          )}

          {recordedBlob && (
            <>
              <Button onClick={saveRecording} className="flex-1">
                <Video className="h-4 w-4 mr-2" />
                Save Video
              </Button>
              <Button variant="outline" onClick={discardRecording}>
                <X className="h-4 w-4 mr-2" />
                Discard
              </Button>
            </>
          )}
        </div>

        {/* Help text */}
        <p className="text-xs text-muted-foreground text-center">
          Max {maxDurationSeconds / 60} minutes per video. Record or upload to document room condition.
        </p>
      </CardContent>
    </Card>
  );
}

export default VideoRecorder;
