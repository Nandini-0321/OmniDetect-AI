/**
 * VisionAI - Premium Frontend Controller (Robust Unified Handler)
 */

class VisionAIApp {
    constructor() {
        this.themeToggle = document.getElementById('theme-toggle');
        this.toastContainer = document.getElementById('toast-container');
        this.initTheme();

        this.isImagePage = !!document.getElementById('image-container');
        this.isLivePage = !!document.getElementById('webcam-video');

        this.confidenceThreshold = 0.5;

        if (this.isImagePage) this.initImageDetection();
        if (this.isLivePage) this.initLiveDetection();

        this.themeToggle.addEventListener('click', () => this.toggleTheme());
    }

    initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcons(savedTheme);
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        this.updateThemeIcons(newTheme);
    }

    updateThemeIcons(theme) {
        const moon = this.themeToggle.querySelector('.dark-icon');
        const sun = this.themeToggle.querySelector('.light-icon');
        if (theme === 'dark') {
            moon.classList.add('hidden');
            sun.classList.remove('hidden');
        } else {
            moon.classList.remove('hidden');
            sun.classList.add('hidden');
        }
    }

    // --- Image Detection Logic (Robust Unified Handler) ---
    initImageDetection() {
        this.fileInput = document.getElementById('file-input');
        this.uploadArea = document.getElementById('upload-area');
        this.imageContainer = document.getElementById('image-container');
        this.activeImage = document.getElementById('active-image');
        this.imageLoader = document.getElementById('image-loader');
        this.fileNameDisplay = document.getElementById('file-name');
        this.downloadBtn = document.getElementById('download-btn');
        this.reuploadBtn = document.getElementById('reupload-btn');
        this.statusIndicator = document.getElementById('processing-status');

        this.reportTotalObjects = document.getElementById('report-total-objects');
        this.reportAvgConf = document.getElementById('report-avg-conf');
        this.reportProcessTime = document.getElementById('report-process-time');
        this.reportTopObject = document.getElementById('report-top-object');
        this.classBreakdown = document.getElementById('class-breakdown');

        // Unified Events
        this.uploadArea.addEventListener('click', () => this.fileInput.click());
        this.reuploadBtn.addEventListener('click', () => this.fileInput.click());
        
        this.fileInput.addEventListener('change', (e) => {
            if (e.target.files[0]) {
                this.handleImage(e.target.files[0]);
                this.fileInput.value = ""; // 🔥 CRITICAL: Allow re-uploading same file
            }
        });

        this.initDragAndDrop();
    }

    /**
     * STEP 1: Unified Handler
     * Resets everything and starts the detection flow
     */
    async handleImage(file) {
        if (!file || !file.type.startsWith('image/')) return;

        // Reset UI & State
        this.uploadArea.classList.add('hidden');
        this.imageContainer.classList.remove('hidden');
        this.imageLoader.classList.remove('hidden');
        this.statusIndicator.classList.remove('hidden');
        
        // Reset Report
        this.reportTotalObjects.textContent = '0';
        this.reportAvgConf.textContent = '0%';
        this.reportTopObject.textContent = '—';
        this.reportProcessTime.textContent = '0ms';
        this.classBreakdown.innerHTML = '<p class="text-center py-4 text-xs text-[var(--text-muted)] opacity-50">Analyzing image...</p>';

        this.fileNameDisplay.textContent = file.name;

        // Show Initial Preview
        const reader = new FileReader();
        reader.onload = (e) => {
            this.activeImage.src = e.target.result;
        };
        reader.readAsDataURL(file);

        // Run Detection
        this.runDetection(file);
    }

    /**
     * STEP 4: Detection Call
     */
    async runDetection(file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('threshold', this.confidenceThreshold);

        const startTime = performance.now();
        try {
            const res = await fetch('/detect-image', { method: 'POST', body: formData });
            const data = await res.json();

            if (data.success) {
                const endTime = performance.now();
                const processTime = Math.round(endTime - startTime);
                
                // Replace preview with detection result
                this.activeImage.src = data.image;
                
                // Update download link
                this.downloadBtn.onclick = () => {
                    const link = document.createElement('a');
                    link.href = data.image;
                    link.download = `detected-${file.name}`;
                    link.click();
                };

                // Update Report
                this.updateAnalysisReport(data, processTime);
                this.showToast(`Found ${data.count} objects.`, "success");
            } else {
                this.showToast(data.error || "Detection failed.", "error");
            }
        } catch (err) {
            this.showToast("Server communication error.", "error");
            console.error(err);
        } finally {
            this.imageLoader.classList.add('hidden');
            this.statusIndicator.classList.add('hidden');
        }
    }

    updateAnalysisReport(data, processTime) {
        this.reportTotalObjects.textContent = data.count;
        this.reportProcessTime.textContent = `${processTime}ms`;

        if (data.count > 0) {
            const avg = data.detections.reduce((acc, d) => acc + d.confidence, 0) / data.count;
            this.reportAvgConf.textContent = `${Math.round(avg * 100)}%`;

            const counts = {};
            data.detections.forEach(d => counts[d.class] = (counts[d.class] || 0) + 1);
            const top = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
            this.reportTopObject.textContent = top.charAt(0).toUpperCase() + top.slice(1);

            this.classBreakdown.innerHTML = '';
            Object.entries(counts).forEach(([cls, count]) => {
                const item = document.createElement('div');
                item.className = 'flex justify-between items-center text-xs p-2 bg-[var(--bg-main)] rounded-lg fade-in';
                item.innerHTML = `<span class="font-bold">${cls.charAt(0).toUpperCase() + cls.slice(1)}</span><span class="badge badge-cpu">${count}</span>`;
                this.classBreakdown.appendChild(item);
            });
        } else {
            this.reportAvgConf.textContent = '0%';
            this.reportTopObject.textContent = '—';
            this.classBreakdown.innerHTML = '<p class="text-center py-4 text-xs text-[var(--text-muted)] opacity-50">No objects detected</p>';
        }
    }

    initDragAndDrop() {
        const preventDefaults = (e) => { e.preventDefault(); e.stopPropagation(); };
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(event => {
            window.addEventListener(event, preventDefaults);
            this.uploadArea.addEventListener(event, preventDefaults);
            this.imageContainer.addEventListener(event, preventDefaults);
        });

        // Highlights
        this.uploadArea.addEventListener('dragover', () => this.uploadArea.classList.add('border-[var(--primary)]', 'bg-[var(--primary-light)]'));
        this.uploadArea.addEventListener('dragleave', () => this.uploadArea.classList.remove('border-[var(--primary)]', 'bg-[var(--primary-light)]'));
        
        // STEP 3: Unified Drop Handler
        const dropHandler = (e) => {
            this.uploadArea.classList.remove('border-[var(--primary)]', 'bg-[var(--primary-light)]');
            const file = e.dataTransfer.files[0];
            this.handleImage(file);
        };

        this.uploadArea.addEventListener('drop', dropHandler);
        this.imageContainer.addEventListener('drop', dropHandler);
    }

    // --- Live Detection Logic (Immutable) ---
    initLiveDetection() {
        this.video = document.getElementById('webcam-video');
        this.canvas = document.getElementById('output-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.startBtn = document.getElementById('start-webcam');
        this.stopBtn = document.getElementById('stop-webcam');
        this.statusBadge = document.getElementById('webcam-status-badge');
        this.videoOverlay = document.getElementById('video-overlay');
        this.fpsCounter = document.getElementById('fps-counter');
        this.currentCount = document.getElementById('current-count');
        this.confSlider = document.getElementById('conf-slider');
        this.confValue = document.getElementById('conf-value');
        this.statMaxCount = document.getElementById('stat-max-count');
        this.statConf = document.getElementById('stat-conf');
        this.statTop = document.getElementById('stat-top');

        this.streaming = false;
        this.isProcessing = false;
        this.detectionCount = 0; 
        this.lastTime = performance.now();
        this.maxObjectsFound = 0;
        this.sessionDetections = [];

        this.videoOffPlaceholder = document.getElementById('video-off-placeholder');

        this.startBtn.addEventListener('click', () => this.startWebcam());
        this.stopBtn.addEventListener('click', () => this.stopWebcam());
        this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
        
        this.confSlider.addEventListener('input', (e) => {
            const val = e.target.value;
            this.confValue.textContent = `${val}%`;
            this.confidenceThreshold = val / 100;
        });

        // Listen for fullscreen changes to update icon
        document.addEventListener('fullscreenchange', () => {
            const icon = this.fullscreenBtn.querySelector('i');
            if (document.fullscreenElement) {
                icon.classList.replace('fa-expand', 'fa-compress');
            } else {
                icon.classList.replace('fa-compress', 'fa-expand');
            }
        });
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            this.liveContainer.requestFullscreen().catch(err => {
                this.showToast("Could not enter fullscreen mode.", "error");
            });
        } else {
            document.exitFullscreen();
        }
    }

    async startWebcam() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
            this.video.srcObject = stream;
            await this.video.play();
            this.streaming = true;
            this.startBtn.classList.add('hidden');
            this.stopBtn.classList.remove('hidden');
            this.videoOverlay.classList.remove('hidden');
            
            // Toggle Canvas/Placeholder
            this.canvas.classList.remove('hidden');
            this.videoOffPlaceholder.classList.add('hidden');
            this.videoOffPlaceholder.classList.remove('flex');

            this.statusBadge.className = 'badge badge-online';
            this.statusBadge.innerHTML = '<div class="w-1.5 h-1.5 rounded-full bg-green-500"></div> Online';
            const render = async () => { if (this.streaming) { await this.processFrame(); this.updateFPS(); requestAnimationFrame(render); } };
            requestAnimationFrame(render);
        } catch (err) { this.showToast("Camera access error.", "error"); }
    }

    stopWebcam() {
        // --- STEP 1: Stop all tracks ---
        if (this.video.srcObject) {
            this.video.srcObject.getTracks().forEach(track => track.stop());
        }
        
        // --- STEP 2: Remove video source ---
        this.video.srcObject = null;
        this.streaming = false;

        this.startBtn.classList.remove('hidden');
        this.stopBtn.classList.add('hidden');
        this.videoOverlay.classList.add('hidden');
        
        // --- STEP 3: Reset Canvas ---
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // --- STEP 5: Toggle Visibility ---
        this.canvas.classList.add('hidden');
        this.videoOffPlaceholder.classList.remove('hidden');
        this.videoOffPlaceholder.classList.add('flex');

        this.statusBadge.className = 'badge badge-offline';
        this.statusBadge.innerHTML = '<div class="w-1.5 h-1.5 rounded-full bg-red-500"></div> Offline';
    }

    updateFPS() {
        const now = performance.now();
        if (now - this.lastTime >= 1000) {
            this.fpsCounter.textContent = `${this.detectionCount} FPS`;
            this.detectionCount = 0;
            this.lastTime = now;
        }
    }

    async processFrame() {
        if (!this.streaming || this.isProcessing) return;
        this.isProcessing = true;
        if (this.canvas.width !== this.video.videoWidth || this.canvas.height !== this.video.videoHeight) {
            this.canvas.width = this.video.videoWidth;
            this.canvas.height = this.video.videoHeight;
        }
        const offscreen = document.createElement('canvas');
        offscreen.width = this.video.videoWidth;
        offscreen.height = this.video.videoHeight;
        offscreen.getContext('2d').drawImage(this.video, 0, 0);
        try {
            const blob = await new Promise(r => offscreen.toBlob(r, 'image/jpeg', 0.5));
            const formData = new FormData();
            formData.append('image', blob);
            formData.append('threshold', this.confidenceThreshold);
            const res = await fetch('/detect-frame', { method: 'POST', body: formData });
            const data = await res.json();
            if (data.success) {
                const img = new Image();
                await new Promise(r => { img.onload = () => { this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height); r(); }; img.src = data.image; });
                this.updateLiveStats(data);
                this.detectionCount++;
            }
        } catch (e) {} finally { this.isProcessing = false; }
    }

    updateLiveStats(data) {
        this.currentCount.textContent = `${data.count} OBJECTS`;
        if (data.count > this.maxObjectsFound) { this.maxObjectsFound = data.count; this.statMaxCount.textContent = data.count; }
        if (data.count > 0) {
            this.sessionDetections.push(...data.detections);
            if (this.sessionDetections.length > 200) this.sessionDetections.splice(0, data.detections.length);
            const avg = this.sessionDetections.reduce((acc, d) => acc + d.confidence, 0) / this.sessionDetections.length;
            this.statConf.textContent = `${Math.round(avg * 100)}%`;
            const counts = {};
            this.sessionDetections.forEach(d => counts[d.class] = (counts[d.class] || 0) + 1);
            const top = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
            this.statTop.textContent = top.charAt(0).toUpperCase() + top.slice(1);
        }
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = 'toast';
        const icon = type === 'success' ? 'fa-check-circle text-green-500' : 'fa-info-circle text-blue-500';
        toast.innerHTML = `<i class="fas ${icon}"></i><span class="text-sm font-bold">${message}</span>`;
        this.toastContainer.appendChild(toast);
        setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => { window.app = new VisionAIApp(); });
