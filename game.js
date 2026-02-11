class BicepBirdGame {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        
        this.resize();
        window.addEventListener('resize', () => this.resize());

        // Game Constants
        this.gravity = 0.25;
        this.lift = -6;
        this.pipeSpeed = 3;
        this.pipeSpawnRate = 120; // frames
        this.pipeGap = 170; // Slightly larger
        
        // Game State
        this.bird = { y: 0, velocity: 0, radius: 20, width: 40, height: 30 };
        this.pipes = [];
        this.score = 0;
        this.frameCount = 0;
        this.bgOffset = 0; // For scrolling background
        this.isRunning = false; 
        this.hasStarted = false; 
        this.isGameOver = false;

        this.animationFrameId = null;
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    start() {
        if (this.isRunning) return;
        
        this.reset();
        this.isRunning = true;
        this.isGameOver = false;
        this.hasStarted = false; 
        this.lastTime = performance.now();
        this.loop();
    }

    reset() {
        this.bird = { 
            y: this.canvas.height / 2, 
            velocity: 0, 
            radius: 20, 
            width: 44,  
            height: 32, 
            x: 80
        };
        this.pipes = [];
        this.score = 0;
        this.frameCount = 0;
        this.bgOffset = 0;
        this.updateScoreDisplay();
    }

    flap() {
        if (!this.isRunning && !this.isGameOver) {
            this.start();
            return;
        }
        if (this.isGameOver) {
            this.start(); 
            return;
        }
        
        if (!this.hasStarted) {
            this.hasStarted = true;
        }
        
        this.bird.velocity = this.lift;
    }

    loop() {
        if (!this.isRunning) return;

        this.update();
        this.draw();

        this.animationFrameId = requestAnimationFrame(() => this.loop());
    }

    update() {
        // Scroll Background
        this.bgOffset -= 1;
        if (this.bgOffset <= -this.canvas.width) {
            this.bgOffset = 0;
        }

        // "Get Ready" Hover Mode
        if (!this.hasStarted) {
            this.frameCount++;
            this.bird.y += Math.sin(this.frameCount * 0.1) * 0.5;
            return; 
        }

        // Bird Physics
        this.bird.velocity += this.gravity;
        this.bird.y += this.bird.velocity;

        // Ground/Ceiling Collision
        if (this.bird.y + this.bird.height/2 > this.canvas.height) {
            this.endGame();
        }
        if (this.bird.y - this.bird.height/2 < 0) {
            this.bird.y = this.bird.height/2;
            this.bird.velocity = 0;
        }

        // Pipe Management
        if (this.frameCount % this.pipeSpawnRate === 0) {
            this.spawnPipe();
        }

        for (let i = this.pipes.length - 1; i >= 0; i--) {
            let p = this.pipes[i];
            p.x -= this.pipeSpeed;

            // Collision check
            if (this.checkCollision(p)) {
                this.endGame();
            }

            // Score check
            if (!p.passed && p.x + p.width < this.bird.x) {
                this.score++;
                p.passed = true;
                this.updateScoreDisplay();
            }

            // Remove off-screen pipes
            if (p.x + p.width < 0) {
                this.pipes.splice(i, 1);
            }
        }

        this.frameCount++;
    }

    spawnPipe() {
        const minHeight = 50;
        const maxTop = this.canvas.height - this.pipeGap - minHeight;
        const topHeight = Math.floor(Math.random() * (maxTop - minHeight + 1)) + minHeight;

        this.pipes.push({
            x: this.canvas.width,
            width: 70, 
            top: topHeight,
            bottom: this.canvas.height - (topHeight + this.pipeGap),
            passed: false
        });
    }

    checkCollision(pipe) {
        // Simple AABB Collision
        const bLeft = this.bird.x - this.bird.width/2 + 5; 
        const bRight = this.bird.x + this.bird.width/2 - 5;
        const bTop = this.bird.y - this.bird.height/2 + 5;
        const bBottom = this.bird.y + this.bird.height/2 - 5;

        const pLeft = pipe.x;
        const pRight = pipe.x + pipe.width;

        if (bRight > pLeft && bLeft < pRight) {
            if (bTop < pipe.top || bBottom > (this.canvas.height - pipe.bottom)) {
                return true;
            }
        }
        return false;
    }

    draw() {
        // Background
        this.ctx.fillStyle = '#70c5ce';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw Clouds (parallax/scrolling)
        this.ctx.save();
        this.ctx.translate(this.bgOffset * 0.5, 0); // Parallax clouds
        this.drawClouds();
        // Draw second set for looping
        this.ctx.translate(this.canvas.width, 0);
        this.drawClouds();
        this.ctx.restore();

        // Draw Cityscape (scrolling)
        this.ctx.save();
        this.ctx.translate(this.bgOffset, 0);
        this.drawCity();
        this.ctx.translate(this.canvas.width, 0);
        this.drawCity();
        this.ctx.restore();

        // Pipes
        for (let p of this.pipes) {
            // Pipe color
            this.ctx.fillStyle = '#73BF2E';
            this.ctx.strokeStyle = '#553000'; 
            this.ctx.lineWidth = 2;

            // Top Pipe
            this.ctx.fillRect(p.x, 0, p.width, p.top);
            this.ctx.strokeRect(p.x, 0, p.width, p.top);
            // Cap
            this.ctx.fillRect(p.x - 4, p.top - 24, p.width + 8, 24);
            this.ctx.strokeRect(p.x - 4, p.top - 24, p.width + 8, 24);

            // Bottom Pipe
            this.ctx.fillRect(p.x, this.canvas.height - p.bottom, p.width, p.bottom);
            this.ctx.strokeRect(p.x, this.canvas.height - p.bottom, p.width, p.bottom);
            // Cap
            this.ctx.fillRect(p.x - 4, this.canvas.height - p.bottom, p.width + 8, 24);
            this.ctx.strokeRect(p.x - 4, this.canvas.height - p.bottom, p.width + 8, 24);
        }

        // Draw Ground Line
        this.ctx.fillStyle = '#DEDEDE';
        this.ctx.fillRect(0, this.canvas.height - 10, this.canvas.width, 10);
        this.ctx.fillStyle = '#553000';
        for(let i=0; i<this.canvas.width; i+=20) {
            this.ctx.fillRect((i + this.bgOffset*3)%this.canvas.width, this.canvas.height - 10, 10, 10);
        }

        // Bird
        this.ctx.save();
        this.ctx.translate(this.bird.x, this.bird.y);
        const rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (this.bird.velocity * 0.1)));
        this.ctx.rotate(rotation);
        this.drawBird();
        this.ctx.restore();

        // Get Ready Message
        if (this.isRunning && !this.hasStarted) {
            this.ctx.fillStyle = 'rgba(0,0,0,0.5)';
            this.ctx.roundRect(this.canvas.width/2 - 150, this.canvas.height/2 - 100, 300, 100, 10);
            this.ctx.fill();

            this.ctx.fillStyle = '#fff';
            this.ctx.font = 'bold 30px sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('GET READY', this.canvas.width/2, this.canvas.height/2 - 55);
            this.ctx.font = '20px sans-serif';
            this.ctx.fillText('Curl Arm to Start', this.canvas.width/2, this.canvas.height/2 - 25);
        }
    }

    drawClouds() {
        this.ctx.fillStyle = '#ffffff';
        this.ctx.globalAlpha = 0.8;
        // Cloud 1
        this.ctx.beginPath();
        this.ctx.arc(100, 100, 30, 0, Math.PI * 2);
        this.ctx.arc(140, 100, 40, 0, Math.PI * 2);
        this.ctx.arc(180, 100, 30, 0, Math.PI * 2);
        this.ctx.fill();
        // Cloud 2
        this.ctx.beginPath();
        this.ctx.arc(400, 150, 40, 0, Math.PI * 2);
        this.ctx.arc(450, 160, 50, 0, Math.PI * 2);
        this.ctx.arc(500, 150, 40, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.globalAlpha = 1.0;
    }

    drawCity() {
        this.ctx.fillStyle = '#81D3A5'; // Light green distant buildings
        this.ctx.fillRect(50, this.canvas.height - 150, 60, 150);
        this.ctx.fillRect(150, this.canvas.height - 100, 40, 100);
        this.ctx.fillRect(300, this.canvas.height - 200, 80, 200);
        this.ctx.fillRect(500, this.canvas.height - 120, 50, 120);
        
        // Windows
        this.ctx.fillStyle = 'rgba(255,255,255,0.3)';
        for(let x=60; x<100; x+=15) {
            for(let y=this.canvas.height-140; y<this.canvas.height; y+=20) {
                this.ctx.fillRect(x, y, 8, 12);
            }
        }
    }

    drawBird() {
        // Body
        this.ctx.fillStyle = '#FFD700';
        this.ctx.beginPath();
        this.ctx.ellipse(0, 0, 22, 16, 0, 0, Math.PI*2);
        this.ctx.fill();
        this.ctx.lineWidth = 2;
        this.ctx.strokeStyle = '#000';
        this.ctx.stroke();

        // Eye
        this.ctx.fillStyle = '#fff';
        this.ctx.beginPath();
        this.ctx.arc(10, -6, 9, 0, Math.PI*2);
        this.ctx.fill();
        this.ctx.stroke();
        
        this.ctx.fillStyle = '#000'; 
        this.ctx.beginPath();
        this.ctx.arc(12, -6, 3, 0, Math.PI*2);
        this.ctx.fill();

        // Beak
        this.ctx.fillStyle = '#FF4500'; 
        this.ctx.beginPath();
        this.ctx.moveTo(12, 4);
        this.ctx.lineTo(28, 8);
        this.ctx.lineTo(12, 12);
        this.ctx.fill();
        this.ctx.stroke();
        
        // Wing
        this.ctx.fillStyle = '#fff';
        this.ctx.beginPath();
        this.ctx.ellipse(-8, 4, 12, 8, -0.2, 0, Math.PI*2);
        this.ctx.fill();
        this.ctx.stroke();
    }

    updateScoreDisplay() {
        const el = document.getElementById('score-display');
        if (el) el.innerText = this.score;
    }

    endGame() {
        this.isRunning = false;
        this.isGameOver = true;
        cancelAnimationFrame(this.animationFrameId);
        
        // Draw Game Over overlay
        this.ctx.fillStyle = 'rgba(0,0,0,0.5)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '40px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('GAME OVER', this.canvas.width/2, this.canvas.height/2);
        this.ctx.font = '20px Arial';
        this.ctx.fillText('Curl to Restart', this.canvas.width/2, this.canvas.height/2 + 40);

        // Show restart button
        document.getElementById('restart-btn').style.display = 'inline-block';
    }
}
