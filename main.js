document.addEventListener('DOMContentLoaded', async () => {
    
    // 1. Initialize Modules
    const poseHandler = new PoseHandler();
    const game = new BicepBirdGame('gameCanvas');
    
    // 2. Initialize MediaPipe
    await poseHandler.init();

    // 3. UI Elements
    const els = {
        startBtn: document.getElementById('start-btn'),
        restartBtn: document.getElementById('restart-btn'),
        armState: document.getElementById('arm-state'),
        currentAngle: document.getElementById('current-angle'),
        angleBar: document.getElementById('angle-bar-fill'),
        sliderDown: document.getElementById('slider-down'),
        sliderUp: document.getElementById('slider-up'),
        valDown: document.getElementById('val-down'),
        valUp: document.getElementById('val-up'),
        btnCalDown: document.getElementById('cal-down-btn'),
        btnCalUp: document.getElementById('cal-up-btn'),
        armRadios: document.getElementsByName('arm-side')
    };

    // 4. Wire Pose -> Game
    poseHandler.onFlap = () => {
        game.flap();
        // Visual feedback
        els.angleBar.classList.add('active');
        setTimeout(() => els.angleBar.classList.remove('active'), 200);
    };

    poseHandler.onUpdate = (data) => {
        // UI Updates
        els.currentAngle.innerText = data.angle + '°';
        els.armState.innerText = data.state;
        
        // Update State Color
        els.armState.className = '';
        if (data.state === 'UP') els.armState.classList.add('state-up');
        else if (data.state === 'DOWN') els.armState.classList.add('state-down');
        else els.armState.classList.add('state-neutral');

        // Update Bar Width (Map 0-180 to 0-100%)
        const percentage = Math.max(0, Math.min(100, (data.angle / 180) * 100));
        els.angleBar.style.width = percentage + '%';
    };

    // 5. Wire UI -> Pose/Game
    
    // Start Button
    els.startBtn.addEventListener('click', async () => {
        els.startBtn.innerText = "Loading...";
        await poseHandler.startCamera();
        els.startBtn.style.display = 'none';
        game.start();
    });

    // Restart Button
    els.restartBtn.addEventListener('click', () => {
        els.restartBtn.style.display = 'none';
        game.start();
    });

    // Arm Selection
    els.armRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            poseHandler.setArm(e.target.value);
        });
    });

    // Sliders
    function updateThresholds() {
        const up = parseInt(els.sliderUp.value);
        const down = parseInt(els.sliderDown.value);
        
        poseHandler.setThresholds(up, down);
        els.valUp.innerText = up + '°';
        els.valDown.innerText = down + '°';
    }

    els.sliderUp.addEventListener('input', updateThresholds);
    els.sliderDown.addEventListener('input', updateThresholds);

    // Calibration
    els.btnCalDown.addEventListener('click', () => {
        const val = poseHandler.calibrate('down');
        // Update slider limit and value
        els.sliderDown.value = val;
        updateThresholds();
    });

    els.btnCalUp.addEventListener('click', () => {
        const val = poseHandler.calibrate('up');
        // Update slider limit and value
        els.sliderUp.value = val;
        updateThresholds();
    });

    // Initialize UI values
    els.sliderUp.value = 100;
    els.sliderDown.value = 130;
    updateThresholds();

    // Keyboard Debugging (Spacebar to Flap)
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            game.flap();
            // Visual feedback
            els.angleBar.classList.add('active');
            setTimeout(() => els.angleBar.classList.remove('active'), 200);
        }
    });
});
