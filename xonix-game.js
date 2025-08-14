class XonixGame {
    constructor(canvas, imageUrl) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.imageUrl = imageUrl;
        this.image = new Image();
        this.image.crossOrigin = "Anonymous";
        
        // Game state
        this.player = { x: 0, y: 0, size: 10 };
        this.trail = [];
        this.cutArea = [];
        this.gameArea = { width: 0, height: 0 };
        this.isMoving = false;
        this.direction = { x: 0, y: 0 };
        this.speed = 3;
        this.percentageCut = 0;
        this.gameOver = false;
        
        // Load the image
        this.image.onload = () => {
            this.initGame();
            this.draw();
        };
        this.image.src = imageUrl;
    }
    
    initGame() {
        // Set canvas size to match image
        this.canvas.width = this.image.width;
        this.canvas.height = this.image.height;
        this.gameArea.width = this.image.width;
        this.gameArea.height = this.image.height;
        
        // Start player in the middle of the bottom edge
        this.player.x = this.gameArea.width / 2;
        this.player.y = this.gameArea.height - this.player.size;
        
        // Initialize cut area (whole canvas is "uncut" at start)
        this.cutArea = Array(this.gameArea.width).fill().map(() => 
            Array(this.gameArea.height).fill(false)
        );
    }
    
    draw() {
        if (this.gameOver) return;
        
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw the original image (dimmed)
        this.ctx.globalAlpha = 0.3;
        this.ctx.drawImage(this.image, 0, 0);
        this.ctx.globalAlpha = 1.0;
        
        // Draw the cut area (show original image)
        this.drawCutArea();
        
        // Draw the trail
        this.drawTrail();
        
        // Draw the player
        this.ctx.fillStyle = 'red';
        this.ctx.fillRect(
            this.player.x - this.player.size/2, 
            this.player.y - this.player.size/2, 
            this.player.size, 
            this.player.size
        );
        
        // Draw percentage
        this.ctx.fillStyle = 'black';
        this.ctx.font = '20px Arial';
        this.ctx.fillText(`Cut: ${this.percentageCut.toFixed(1)}%`, 10, 30);
    }
    
    drawCutArea() {
        // Create a temporary canvas for the cut area
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = this.gameArea.width;
        tempCanvas.height = this.gameArea.height;
        const tempCtx = tempCanvas.getContext('2d');
        
        // Draw the original image on temp canvas
        tempCtx.drawImage(this.image, 0, 0);
        
        // Apply cut area mask
        const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        const data = imageData.data;
        
        for (let x = 0; x < this.gameArea.width; x++) {
            for (let y = 0; y < this.gameArea.height; y++) {
                if (!this.cutArea[x][y]) {
                    const idx = (y * tempCanvas.width + x) * 4;
                    // Make uncut areas semi-transparent
                    data[idx + 3] = 100; // Alpha channel
                }
            }
        }
        
        tempCtx.putImageData(imageData, 0, 0);
        this.ctx.drawImage(tempCanvas, 0, 0);
    }
    
    drawTrail() {
        if (this.trail.length < 2) return;
        
        this.ctx.strokeStyle = 'red';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(this.trail[0].x, this.trail[0].y);
        
        for (let i = 1; i < this.trail.length; i++) {
            this.ctx.lineTo(this.trail[i].x, this.trail[i].y);
        }
        
        this.ctx.stroke();
    }
    
    update() {
        if (this.gameOver || !this.isMoving) return;
        
        // Move player
        this.player.x += this.direction.x * this.speed;
        this.player.y += this.direction.y * this.speed;
        
        // Boundary check
        if (this.player.x < 0 || this.player.x > this.gameArea.width || 
            this.player.y < 0 || this.player.y > this.gameArea.height) {
            this.endGame(false);
            return;
        }
        
        // Add current position to trail
        this.trail.push({ x: this.player.x, y: this.player.y });
        
        // Check if trail intersects with itself or cut area
        if (this.checkCollision()) {
            this.endGame(false);
            return;
        }
        
        // Check if we've completed a loop
        if (this.trail.length > 10 && this.checkLoopCompletion()) {
            this.processCutArea();
            this.trail = [];
            this.updatePercentage();
        }
        
        this.draw();
    }
    
    checkCollision() {
        // Check if player hit the trail
        for (let i = 0; i < this.trail.length - 10; i++) {
            const point = this.trail[i];
            const dist = Math.sqrt(
                Math.pow(point.x - this.player.x, 2) + 
                Math.pow(point.y - this.player.y, 2)
            );
            if (dist < this.player.size) {
                return true;
            }
        }
        
        // Check if player hit uncut area
        const x = Math.floor(this.player.x);
        const y = Math.floor(this.player.y);
        if (x >= 0 && x < this.gameArea.width && y >= 0 && y < this.gameArea.height) {
            return this.cutArea[x][y];
        }
        
        return false;
    }
    
    checkLoopCompletion() {
        // Simple check - if player is close to the trail start
        if (this.trail.length < 20) return false;
        
        const firstPoint = this.trail[0];
        const dist = Math.sqrt(
            Math.pow(firstPoint.x - this.player.x, 2) + 
            Math.pow(firstPoint.y - this.player.y, 2)
        );
        
        return dist < this.player.size * 2;
    }
    
    processCutArea() {
        // Close the trail polygon
        const polygon = [...this.trail, this.trail[0]];
        
        // Mark all points inside the polygon as cut
        for (let x = 0; x < this.gameArea.width; x++) {
            for (let y = 0; y < this.gameArea.height; y++) {
                if (this.isPointInPolygon({ x, y }, polygon)) {
                    this.cutArea[x][y] = true;
                }
            }
        }
    }
    
    isPointInPolygon(point, polygon) {
        // Ray-casting algorithm
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i].x, yi = polygon[i].y;
            const xj = polygon[j].x, yj = polygon[j].y;
            
            const intersect = ((yi > point.y) !== (yj > point.y)) &&
                (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }
        
        return inside;
    }
    
    updatePercentage() {
        let cutCount = 0;
        let total = 0;
        
        for (let x = 0; x < this.gameArea.width; x++) {
            for (let y = 0; y < this.gameArea.height; y++) {
                if (this.cutArea[x][y]) cutCount++;
                total++;
            }
        }
        
        this.percentageCut = (cutCount / total) * 100;
        
        // Check win condition
        if (this.percentageCut >= 70) {
            this.endGame(true);
        }
    }
    
    endGame(success) {
        this.gameOver = true;
        this.isMoving = false;
        
        this.ctx.fillStyle = success ? 'green' : 'red';
        this.ctx.font = '40px Arial';
        this.ctx.fillText(
            success ? 'You Win!' : 'Game Over', 
            this.gameArea.width / 2 - 100, 
            this.gameArea.height / 2
        );
        
        // Send result to Telegram
        if (window.Telegram && window.Telegram.WebApp) {
            window.Telegram.WebApp.sendData(JSON.stringify({
                status: success ? 'win' : 'lose',
                percentage: this.percentageCut
            }));
        }
    }
    
    // Control methods
    startMoving(direction) {
        this.direction = direction;
        this.isMoving = true;
        
        // Start the trail at current position
        if (this.trail.length === 0) {
            this.trail.push({ x: this.player.x, y: this.player.y });
        }
    }
    
    stopMoving() {
        this.isMoving = false;
    }
}

// Initialize the game when Telegram WebApp is ready
function initTelegramXonix() {
    // Get canvas element
    const canvas = document.getElementById('gameCanvas');
    
    // Get image URL from Telegram WebApp init data
    const initData = window.Telegram?.WebApp?.initData || '';
    const params = new URLSearchParams(initData);
    const imageUrl = params.get('image_url') || 'https://example.com/default-image.jpg';
    
    // Create game instance
    const game = new XonixGame(canvas, imageUrl);
    
    // Handle Telegram events
    if (window.Telegram && window.Telegram.WebApp) {
        window.Telegram.WebApp.expand();
        window.Telegram.WebApp.enableClosingConfirmation();
        
        // Handle back button
        window.Telegram.WebApp.onEvent('backButtonClicked', () => {
            window.Telegram.WebApp.close();
        });
    }
    
    // Handle touch controls for mobile
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const touchX = e.touches[0].clientX - rect.left;
        const touchY = e.touches[0].clientY - rect.top;
        
        // Determine direction based on touch position relative to player
        const angle = Math.atan2(
            touchY - game.player.y, 
            touchX - game.player.x
        );
        
        game.startMoving({
            x: Math.cos(angle),
            y: Math.sin(angle)
        });
    });
    
    canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        game.stopMoving();
    });
    
    // Handle keyboard controls for desktop
    document.addEventListener('keydown', (e) => {
        switch(e.key) {
            case 'ArrowUp':
                game.startMoving({ x: 0, y: -1 });
                break;
            case 'ArrowDown':
                game.startMoving({ x: 0, y: 1 });
                break;
            case 'ArrowLeft':
                game.startMoving({ x: -1, y: 0 });
                break;
            case 'ArrowRight':
                game.startMoving({ x: 1, y: 0 });
                break;
        }
    });
    
    document.addEventListener('keyup', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
            game.stopMoving();
        }
    });
    
    // Game loop
    function gameLoop() {
        game.update();
        requestAnimationFrame(gameLoop);
    }
    
    gameLoop();
}

// Start the game when the page loads
window.addEventListener('DOMContentLoaded', initTelegramXonix);