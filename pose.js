class PoseHandler {
    constructor() {
        this.videoElement = document.getElementById('input-video');
        this.canvasElement = document.getElementById('pose-debug-canvas');
        this.canvasCtx = this.canvasElement.getContext('2d');
        
        // Configuration
        this.activeArm = 'left'; // 'left' or 'right'
        
        // Thresholds (degrees)
        // Relaxed defaults: Down > 130, Up < 100
        // This makes it easier to trigger for different arm flexibilities
        this.downThreshold = 130; 
        this.upThreshold = 100;    
        
        // State Machine
        this.currentState = 'WAITING'; // WAITING, DOWN, UP
        this.currentAngle = 0;
        this.lastFlapTime = 0;
        this.flapCooldown = 250; // slightly faster flap response
        
        // Moving average for smoothing
        this.angleHistory = [];
        this.historySize = 3; // Less smoothing for snappier response

        // Callbacks
        this.onFlap = null; // Function to call when flap occurs
        this.onUpdate = null; // Function to call with debug info
        
        // MediaPipe Pose instance
        this.pose = null;
        this.cameraRunning = false;
    }

    async init() {
        console.log("Initializing MediaPipe Pose...");
        
        this.pose = new Pose({locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
        }});

        this.pose.setOptions({
            modelComplexity: 1,
            smoothLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        this.pose.onResults(this.onResults.bind(this));
        
        console.log("Pose initialized.");
    }

    async startCamera() {
        if (this.cameraRunning) return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: 320,
                    height: 240, // Low res is fine for this
                    facingMode: 'user'
                }
            });

            this.videoElement.srcObject = stream;
            
            await new Promise((resolve) => {
                this.videoElement.onloadedmetadata = () => {
                    resolve(this.videoElement.play());
                };
            });

            this.cameraRunning = true;
            this.processFrame();
            console.log("Camera started.");
        } catch (e) {
            console.error("Error starting camera:", e);
            alert("Could not start camera. Please ensure you gave permissions and are using HTTPS or localhost.");
        }
    }

    async processFrame() {
        if (!this.cameraRunning) return;

        // Send frame to MediaPipe
        await this.pose.send({image: this.videoElement});
        
        // Loop
        requestAnimationFrame(this.processFrame.bind(this));
    }

    onResults(results) {
        // Draw debug
        this.canvasElement.width = this.videoElement.videoWidth;
        this.canvasElement.height = this.videoElement.videoHeight;
        
        this.canvasCtx.save();
        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
        
        // Draw video frame (mirrored)
        // MediaPipe already flips landmarks, but we need to flip the image drawing
        // Actually, CSS handles visual mirroring. We draw normally here.
        this.canvasCtx.drawImage(results.image, 0, 0, this.canvasElement.width, this.canvasElement.height);

        if (results.poseLandmarks) {
            drawConnectors(this.canvasCtx, results.poseLandmarks, POSE_CONNECTIONS,
                           {color: '#00FF00', lineWidth: 2});
            drawLandmarks(this.canvasCtx, results.poseLandmarks,
                          {color: '#FF0000', lineWidth: 1});
            
            this.processLandmarks(results.poseLandmarks);
        }
        this.canvasCtx.restore();
    }

    processLandmarks(landmarks) {
        // Indices for MediaPipe Pose
        // Left: 11 (shoulder), 13 (elbow), 15 (wrist)
        // Right: 12 (shoulder), 14 (elbow), 16 (wrist)
        
        let shoulder, elbow, wrist;

        if (this.activeArm === 'left') {
            shoulder = landmarks[11];
            elbow = landmarks[13];
            wrist = landmarks[15];
        } else {
            shoulder = landmarks[12];
            elbow = landmarks[14];
            wrist = landmarks[16];
        }

        // Check visibility
        if (shoulder.visibility < 0.5 || elbow.visibility < 0.5 || wrist.visibility < 0.5) {
            // Low confidence, ignore
            return;
        }

        // Calculate Angle
        const angle = this.calculateAngle(shoulder, elbow, wrist);
        
        // Smooth Angle
        this.angleHistory.push(angle);
        if (this.angleHistory.length > this.historySize) {
            this.angleHistory.shift();
        }
        const smoothedAngle = this.angleHistory.reduce((a, b) => a + b) / this.angleHistory.length;
        this.currentAngle = Math.round(smoothedAngle);

        // State Machine
        this.updateState(this.currentAngle);

        // Notify UI
        if (this.onUpdate) {
            this.onUpdate({
                angle: this.currentAngle,
                state: this.currentState
            });
        }
    }

    calculateAngle(a, b, c) {
        const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
        let angle = Math.abs(radians * 180.0 / Math.PI);
        if (angle > 180.0) angle = 360 - angle;
        return angle;
    }

    updateState(angle) {
        const now = Date.now();
        
        // State transitions
        if (this.currentState === 'WAITING') {
            // Initial state, figure out where we are
            if (angle > this.downThreshold) this.currentState = 'DOWN';
            else if (angle < this.upThreshold) this.currentState = 'UP';
        } 
        else if (this.currentState === 'DOWN') {
            // We are extended. Look for Curl (UP)
            if (angle < this.upThreshold) {
                // Transition DOWN -> UP = FLAP
                if (now - this.lastFlapTime > this.flapCooldown) {
                    this.triggerFlap();
                    this.lastFlapTime = now;
                }
                this.currentState = 'UP';
            }
        }
        else if (this.currentState === 'UP') {
            // We are curled. Look for Extension (DOWN)
            if (angle > this.downThreshold) {
                this.currentState = 'DOWN';
            }
        }
    }

    triggerFlap() {
        // console.log("FLAP!");
        // Visual feedback on debug canvas or UI? Handled by main.js callbacks
        if (this.onFlap) this.onFlap();
    }

    setArm(side) {
        this.activeArm = side;
        this.angleHistory = []; // Reset smoothing
        console.log(`Switched to ${side} arm`);
    }

    setThresholds(up, down) {
        this.upThreshold = parseInt(up);
        this.downThreshold = parseInt(down);
        // console.log(`Thresholds: Up < ${this.upThreshold}, Down > ${this.downThreshold}`);
    }

    calibrate(type) {
        if (type === 'up') {
            this.upThreshold = this.currentAngle + 10; // Add safety margin
            return this.upThreshold;
        } else if (type === 'down') {
            this.downThreshold = this.currentAngle - 10; // Add safety margin
            return this.downThreshold;
        }
        return 0;
    }
}
