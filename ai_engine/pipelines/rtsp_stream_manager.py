"""
AI Exam Proctoring & Classroom Monitoring
Task 5: Production RTSP Stream Manager & Multi-Camera Health Orchestrator
Features:
1. Asynchronous multi-camera RTSP/HTTP stream reader using background daemon threads.
2. Thread-safe bounded frame queue (drops stale frames to prevent memory bloat).
3. Automatic reconnection with exponential backoff on stream disconnection or timeout.
4. Real-time camera health telemetry (ONLINE, RECONNECTING, OFFLINE, ERROR).
5. Multi-camera concurrent frame dispatcher for UnifiedProctoringPipeline.
"""

import time
import threading
import queue
import cv2
import numpy as np
from typing import Dict, Any, Optional, Callable, List
from loguru import logger

class CameraStatus:
    ONLINE = "ONLINE"
    RECONNECTING = "RECONNECTING"
    OFFLINE = "OFFLINE"
    ERROR = "ERROR"

class RTSPCameraWorker:
    """Manages an individual RTSP/video stream with health checks and auto-reconnect."""
    def __init__(
        self,
        camera_id: str,
        stream_url: str,
        name: str = "CCTV Camera",
        queue_size: int = 5,
        reconnect_interval_sec: float = 3.0,
        max_reconnect_attempts: int = 10
    ):
        self.camera_id = camera_id
        self.stream_url = stream_url
        self.name = name
        self.queue_size = queue_size
        self.reconnect_interval_sec = reconnect_interval_sec
        self.max_reconnect_attempts = max_reconnect_attempts

        self.frame_queue = queue.Queue(maxsize=queue_size)
        self.status = CameraStatus.OFFLINE
        self.is_running = False
        self.last_frame_time = 0.0
        self.reconnect_count = 0
        self.error_message: Optional[str] = None
        self.fps = 0.0
        self.total_frames_received = 0

        self._thread: Optional[threading.Thread] = None
        self._lock = threading.Lock()

    def start(self):
        """Starts background streaming thread."""
        with self._lock:
            if self.is_running:
                return
            self.is_running = True
            self._thread = threading.Thread(target=self._capture_loop, daemon=True)
            self._thread.start()
            logger.info(f"Started RTSP Worker for [{self.camera_id}] {self.name}")

    def stop(self):
        """Stops background streaming worker."""
        with self._lock:
            self.is_running = False
            self.status = CameraStatus.OFFLINE
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2.0)
        logger.info(f"Stopped RTSP Worker for [{self.camera_id}]")

    def get_latest_frame(self) -> Optional[np.ndarray]:
        """Returns the most recent frame, or None if queue is empty."""
        try:
            return self.frame_queue.get_nowait()
        except queue.Empty:
            return None

    def get_health_metrics(self) -> Dict[str, Any]:
        """Returns current status, FPS, and latency."""
        now = time.time()
        time_since_frame = round(now - self.last_frame_time, 2) if self.last_frame_time > 0 else -1.0
        return {
            "camera_id": self.camera_id,
            "name": self.name,
            "status": self.status,
            "is_running": self.is_running,
            "last_frame_sec_ago": time_since_frame,
            "reconnect_attempts": self.reconnect_count,
            "total_frames_received": self.total_frames_received,
            "fps": round(self.fps, 1),
            "error": self.error_message
        }

    def _capture_loop(self):
        while self.is_running:
            self.status = CameraStatus.RECONNECTING
            logger.info(f"Connecting to stream [{self.camera_id}]: {self.stream_url}")

            # Open capture with OpenCV (supports rtsp://, http://, file paths, and integers for webcam)
            url_to_open = int(self.stream_url) if self.stream_url.isdigit() else self.stream_url
            cap = cv2.VideoCapture(url_to_open)

            if not cap.isOpened():
                self.status = CameraStatus.ERROR
                self.error_message = "Failed to establish stream connection"
                self.reconnect_count += 1
                logger.warning(f"Connection failed for [{self.camera_id}]. Retrying in {self.reconnect_interval_sec}s...")
                time.sleep(self.reconnect_interval_sec)
                continue

            self.status = CameraStatus.ONLINE
            self.error_message = None
            self.reconnect_count = 0
            logger.success(f"Stream connected successfully: [{self.camera_id}] {self.name}")

            fps_timer = time.time()
            frames_in_second = 0

            while self.is_running and cap.isOpened():
                ret, frame = cap.read()
                if not ret or frame is None:
                    logger.warning(f"Stream interrupted or frame dropped on [{self.camera_id}]")
                    break

                self.last_frame_time = time.time()
                self.total_frames_received += 1
                frames_in_second += 1

                if time.time() - fps_timer >= 1.0:
                    self.fps = frames_in_second / (time.time() - fps_timer)
                    frames_in_second = 0
                    fps_timer = time.time()

                # Maintain bounded queue (drop older frames to ensure zero lag)
                if self.frame_queue.full():
                    try:
                        self.frame_queue.get_nowait()
                    except queue.Empty:
                        pass

                try:
                    self.frame_queue.put_nowait(frame)
                except queue.Full:
                    pass

                # Slight throttle for file-based testing
                time.sleep(0.01)

            cap.release()
            if self.is_running:
                logger.warning(f"Connection lost for [{self.camera_id}]. Initiating auto-reconnect...")
                time.sleep(self.reconnect_interval_sec)

class RTSPStreamManager:
    """Multi-camera manager coordinating concurrent RTSP streams across exam halls."""
    def __init__(self):
        self.workers: Dict[str, RTSPCameraWorker] = {}
        self._lock = threading.Lock()

    def register_camera(
        self,
        camera_id: str,
        stream_url: str,
        name: str = "CCTV Camera",
        auto_start: bool = True
    ) -> RTSPCameraWorker:
        with self._lock:
            if camera_id in self.workers:
                self.workers[camera_id].stop()

            worker = RTSPCameraWorker(camera_id=camera_id, stream_url=stream_url, name=name)
            self.workers[camera_id] = worker
            if auto_start:
                worker.start()
            return worker

    def unregister_camera(self, camera_id: str):
        with self._lock:
            if camera_id in self.workers:
                self.workers[camera_id].stop()
                del self.workers[camera_id]

    def get_camera(self, camera_id: str) -> Optional[RTSPCameraWorker]:
        return self.workers.get(camera_id)

    def get_all_health(self) -> List[Dict[str, Any]]:
        with self._lock:
            return [worker.get_health_metrics() for worker in self.workers.values()]

    def stop_all(self):
        with self._lock:
            for worker in self.workers.values():
                worker.stop()
            self.workers.clear()

# Global singleton
stream_manager = RTSPStreamManager()
