// Subway Runner - High Performance 3D Endless Runner
// Optimized for 60 FPS with authentic Subway Surfers mechanics

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game State
let gameState = 'start'; // start, playing, gameover
let score = 0;
let coins = 0;
let highScore = localStorage.getItem('subwayHighScore') || 0;
let gameSpeed = 8;
let distance = 0;

// Canvas Setup
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Lane System (3 lanes like Subway Surfers)
const LANES = [-1, 0, 1]; // Left, Center, Right
const LANE_WIDTH = 120;
// Dynamic ground Y - calculated per frame


// Get ground Y position based on canvas height
function getGroundY() {
    return canvas.height * 0.75;
}
// Player Character
const player = {
    lane: 1, // Start in center lane (index 1)
    x: 0,
    y: 0,
    width: 50,
    height: 80,
    velocityY: 0,
    isJumping: false,
    isRolling: false,
    rollTimer: 0,
    jumpForce: -18,
    gravity: 0.8,
    color: '#ff6b35',
    targetX: 0,
    
    reset() {
        this.lane = 1;
        this.y = getGroundY();
        this.velocityY = 0;
        this.isJumping = false;
        this.isRolling = false;
        this.rollTimer = 0;
        this.updateTargetX();
        this.x = this.targetX;
    },
    
    updateTargetX() {
        this.targetX = canvas.width / 2 + (this.lane - 1) * LANE_WIDTH;
    },
    
    moveLeft() {
        if (this.lane > 0) {
            this.lane--;
            this.updateTargetX();
        }
    },
    
    moveRight() {
        if (this.lane < 2) {
            this.lane++;
            this.updateTargetX();
        }
    },
    
    jump() {
        if (!this.isJumping && !this.isRolling) {
            this.velocityY = this.jumpForce;
            this.isJumping = true;
        }
    },
    
    roll() {
        if (!this.isRolling && !this.isJumping) {
            this.isRolling = true;
            this.rollTimer = 40;
            this.height = 40;
        } else if (this.isJumping) {
            // Fast fall
            this.velocityY = 15;
        }
    },
    
    update() {
        // Smooth lane transition
        this.x += (this.targetX - this.x) * 0.3;
        
        // Jump physics
        if (this.isJumping) {
            this.velocityY += this.gravity;
            this.y += this.velocityY;
            
            const GROUND_Y = getGroundY();
            if (this.y >= GROUND_Y) {
                this.y = getGroundY();
                this.isJumping = false;
                this.velocityY = 0;
            }
        }
        
        // Roll timer
        if (this.isRolling) {
            this.rollTimer--;
            if (this.rollTimer <= 0) {
                this.isRolling = false;
                this.height = 80;
            }
        }
    },
    
    draw() {
        ctx.save();
        
        // Character body (stylized runner)
        const drawY = this.y - this.height;
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(this.x, GROUND_Y + 5, 25, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Body
        ctx.fillStyle = this.color;
        if (this.isRolling) {
            // Rolling pose - compact
            ctx.beginPath();
            ctx.arc(this.x, drawY + 20, 25, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Running pose
            ctx.fillRect(this.x - 20, drawY, 40, this.height);
            
            // Head
            ctx.fillStyle = '#ffcc99';
            ctx.beginPath();
            ctx.arc(this.x, drawY - 10, 18, 0, Math.PI * 2);
            ctx.fill();
            
            // Cap
            ctx.fillStyle = '#e55a2b';
            ctx.beginPath();
            ctx.arc(this.x, drawY - 15, 19, Math.PI, Math.PI * 2);
            ctx.fill();
            
            // Arms (animated based on running)
            const armSwing = Math.sin(distance * 0.3) * 10;
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x - 25, drawY + 20 + armSwing, 10, 30);
            ctx.fillRect(this.x + 15, drawY + 20 - armSwing, 10, 30);
            
            // Legs (animated)
            const legSwing = Math.sin(distance * 0.3) * 15;
            ctx.fillStyle = '#333';
            ctx.fillRect(this.x - 15, drawY + this.height - 30, 12, 30 + legSwing);
            ctx.fillRect(this.x + 3, drawY + this.height - 30, 12, 30 - legSwing);
        }
        
        ctx.restore();
    }
};

// Obstacles
class Obstacle {
    constructor(type, lane, z) {
        this.type = type; // 'train', 'barrier', 'lowBarrier'
        this.lane = lane;
        this.x = canvas.width / 2 + (lane - 1) * LANE_WIDTH;
        this.z = z; // Depth position
        this.active = true;
        
        if (type === 'train') {
            this.width = 100;
            this.height = 120;
            this.y = getGroundY();
            this.color = '#c41e3a';
        } else if (type === 'barrier') {
            this.width = 100;
            this.height = 60;
            this.y = getGroundY();
            this.color = '#ff9500';
        } else if (type === 'lowBarrier') {
            this.width = 100;
            this.height = 40;
            this.y = getGroundY();
            this.color = '#ff6b35';
        }
    }
    
    update() {
        this.z -= gameSpeed;
        if (this.z < -200) {
            this.active = false;
        }
    }
    
    draw() {
        if (this.z < 10) return; // Don't draw if too close
        
        const scale = Math.min(1, this.z / 500);
        const drawWidth = this.width * scale;
        const drawHeight = this.height * scale;
        const drawX = this.x;
        const drawY = GROUND_Y - drawHeight + (1 - scale) * 100;
        
        ctx.save();
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(drawX, GROUND_Y + 5, drawWidth/2 * 0.8, 8 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        
        if (this.type === 'train') {
            // Train body
            ctx.fillStyle = this.color;
            ctx.fillRect(drawX - drawWidth/2, drawY, drawWidth, drawHeight);
            
            // Train windows
            ctx.fillStyle = '#87ceeb';
            const windowWidth = drawWidth * 0.25;
            const windowHeight = drawHeight * 0.3;
            ctx.fillRect(drawX - drawWidth/3, drawY + 10, windowWidth, windowHeight);
            ctx.fillRect(drawX + drawWidth/12, drawY + 10, windowWidth, windowHeight);
            
            // Train front details
            ctx.fillStyle = '#8b0000';
            ctx.fillRect(drawX - drawWidth/2, drawY + drawHeight - 20, drawWidth, 20);
            
            // Lights
            ctx.fillStyle = '#ffff00';
            ctx.beginPath();
            ctx.arc(drawX - drawWidth/3, drawY + drawHeight - 10, 5 * scale, 0, Math.PI * 2);
            ctx.arc(drawX + drawWidth/3, drawY + drawHeight - 10, 5 * scale, 0, Math.PI * 2);
            ctx.fill();
            
        } else if (this.type === 'barrier') {
            // Barrier
            ctx.fillStyle = this.color;
            ctx.fillRect(drawX - drawWidth/2, drawY, drawWidth, drawHeight);
            
            // Stripes
            ctx.fillStyle = '#fff';
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.moveTo(drawX - drawWidth/2 + i * drawWidth/3, drawY);
                ctx.lineTo(drawX - drawWidth/2 + i * drawWidth/3 + 15, drawY);
                ctx.lineTo(drawX - drawWidth/2 + i * drawWidth/3, drawY + drawHeight);
                ctx.lineTo(drawX - drawWidth/2 + i * drawWidth/3 - 15, drawY + drawHeight);
                ctx.closePath();
                ctx.fill();
            }
            
        } else if (this.type === 'lowBarrier') {
            // Low barrier (can jump over)
            ctx.fillStyle = this.color;
            ctx.fillRect(drawX - drawWidth/2, drawY, drawWidth, drawHeight);
            
            // Support legs
            ctx.fillStyle = '#8b4513';
            ctx.fillRect(drawX - drawWidth/2 + 10, drawY + drawHeight, 15 * scale, 20);
            ctx.fillRect(drawX + drawWidth/2 - 25, drawY + drawHeight, 15 * scale, 20);
        }
        
        ctx.restore();
    }
    
    checkCollision(player) {
        if (this.lane !== player.lane) return false;
        if (this.z > 100 || this.z < -50) return false;
        
        // Check if player is jumping over low barrier or rolling under high barrier
        if (this.type === 'lowBarrier') {
            if (player.isJumping && player.y < GROUND_Y - 50) return false;
        } else if (this.type === 'barrier') {
            if (player.isRolling) return false;
        }
        
        // Train collision
        if (this.type === 'train') {
            if (player.isJumping && player.y < GROUND_Y - 80) return false;
        }
        
        return true;
    }
}

// Coins
class Coin {
    constructor(lane, z) {
        this.lane = lane;
        this.x = canvas.width / 2 + (lane - 1) * LANE_WIDTH;
        this.z = z;
        this.active = true;
        this.radius = 15;
        this.rotation = 0;
    }
    
    update() {
        this.z -= gameSpeed;
        this.rotation += 0.1;
        if (this.z < -200) {
            this.active = false;
        }
    }
    
    draw() {
        if (this.z < 10) return;
        
        const scale = Math.min(1, this.z / 500);
        const drawRadius = this.radius * scale;
        const drawX = this.x;
        const drawY = GROUND_Y - 30;
        
        ctx.save();
        
        // Coin spin effect
        const widthScale = Math.abs(Math.cos(this.rotation));
        
        // Outer ring
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.ellipse(drawX, drawY, drawRadius * widthScale, drawRadius, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner detail
        ctx.fillStyle = '#ffec8b';
        ctx.beginPath();
        ctx.ellipse(drawX, drawY, drawRadius * widthScale * 0.7, drawRadius * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Shine
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(drawX - drawRadius * 0.3 * widthScale, drawY - drawRadius * 0.3, 
                   drawRadius * 0.2 * widthScale, drawRadius * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
    
    checkCollection(player) {
        if (this.lane !== player.lane) return false;
        if (this.z > 50 || this.z < -30) return false;
        
        // Check if player can collect (not rolling when coin is high)
        return true;
    }
}

// Game Objects Arrays
let obstacles = [];
let coinList = [];

// Spawn System
let spawnTimer = 0;
let spawnInterval = 60;

function spawnObstacle() {
    const types = ['train', 'barrier', 'lowBarrier'];
    const type = types[Math.floor(Math.random() * types.length)];
    const lane = Math.floor(Math.random() * 3);
    
    // Ensure no overlap
    let canSpawn = true;
    for (let obs of obstacles) {
        if (obs.lane === lane && obs.z < 400) {
            canSpawn = false;
            break;
        }
    }
    
    if (canSpawn) {
        obstacles.push(new Obstacle(type, lane, 800));
        
        // Spawn coins in other lanes
        for (let i = 0; i < 3; i++) {
            if (i !== lane && Math.random() > 0.3) {
                coinList.push(new Coin(i, 800 - i * 100));
            }
        }
    }
}

// Background Elements
class Building {
    constructor(x, height, color) {
        this.x = x;
        this.height = height;
        this.color = color;
        this.width = 80 + Math.random() * 60;
    }
    
    update() {
        this.x -= gameSpeed * 0.3;
        if (this.x + this.width < 0) {
            this.x = canvas.width + Math.random() * 200;
            this.height = 100 + Math.random() * 200;
        }
    }
    
    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, GROUND_Y - this.height, this.width, this.height);
        
        // Windows
        ctx.fillStyle = '#ffff99';
        for (let wy = GROUND_Y - this.height + 10; wy < GROUND_Y - 20; wy += 25) {
            for (let wx = this.x + 10; wx < this.x + this.width - 10; wx += 20) {
                if (Math.random() > 0.3) {
                    ctx.fillRect(wx, wy, 12, 18);
                }
            }
        }
    }
}

let buildings = [];

function initBuildings() {
    buildings = [];
    const colors = ['#2c3e50', '#34495e', '#1a252f', '#3d566e'];
    for (let i = 0; i < 8; i++) {
        buildings.push(new Building(
            i * 150,
            100 + Math.random() * 200,
            colors[i % colors.length]
        ));
    }
}

// Ground
function drawGround() {
    // Main ground
    const gradient = ctx.createLinearGradient(0, GROUND_Y, 0, canvas.height);
    gradient.addColorStop(0, '#4a4a4a');
    gradient.addColorStop(1, '#2a2a2a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
    
    // Lane markers
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.setLineDash([30, 30]);
    ctx.lineDashOffset = -distance;
    
    for (let i = 0; i < 2; i++) {
        const x = canvas.width / 2 + (i - 0.5) * LANE_WIDTH;
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    ctx.setLineDash([]);
}

// Sky
function drawSky() {
    const gradient = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    gradient.addColorStop(0, '#87ceeb');
    gradient.addColorStop(1, '#e0f4ff');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, GROUND_Y);
    
    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 5; i++) {
        const cloudX = ((i * 300 - distance * 0.5) % (canvas.width + 200)) - 100;
        const cloudY = 50 + i * 30;
        ctx.beginPath();
        ctx.arc(cloudX, cloudY, 30, 0, Math.PI * 2);
        ctx.arc(cloudX + 25, cloudY - 10, 35, 0, Math.PI * 2);
        ctx.arc(cloudX + 50, cloudY, 30, 0, Math.PI * 2);
        ctx.fill();
    }
}

// Input Handling
function handleInput(action) {
    if (gameState !== 'playing') return;
    
    switch(action) {
        case 'left':
            player.moveLeft();
            break;
        case 'right':
            player.moveRight();
            break;
        case 'up':
            player.jump();
            break;
        case 'down':
            player.roll();
            break;
    }
}

// Keyboard controls
document.addEventListener('keydown', (e) => {
    switch(e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
            handleInput('left');
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            handleInput('right');
            break;
        case 'ArrowUp':
        case 'w':
        case 'W':
        case ' ':
            handleInput('up');
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            handleInput('down');
            break;
    }
});

// Touch/Swipe controls
let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    
    const dx = touchEndX - touchStartX;
    const dy = touchEndY - touchStartY;
    
    if (Math.abs(dx) > Math.abs(dy)) {
        // Horizontal swipe
        if (dx > 30) handleInput('right');
        else if (dx < -30) handleInput('left');
    } else {
        // Vertical swipe
        if (dy < -30) handleInput('up');
        else if (dy > 30) handleInput('down');
    }
    
    e.preventDefault();
}, { passive: false });

// Game Loop
function update() {
    if (gameState !== 'playing') return;
    
    distance += gameSpeed;
    score = Math.floor(distance / 10);
    
    // Increase speed gradually
    gameSpeed = 8 + Math.floor(distance / 1000) * 0.5;
    if (gameSpeed > 20) gameSpeed = 20;
    
    // Spawn obstacles
    spawnTimer++;
    if (spawnTimer >= spawnInterval) {
        spawnObstacle();
        spawnTimer = 0;
        spawnInterval = Math.max(30, 60 - Math.floor(distance / 500));
    }
    
    // Update player
    player.update();
    
    // Update obstacles
    obstacles.forEach(obs => obs.update());
    obstacles = obstacles.filter(obs => obs.active);
    
    // Update coins
    coinList.forEach(coin => coin.update());
    coinList = coinList.filter(coin => coin.active);
    
    // Update buildings
    buildings.forEach(building => building.update());
    
    // Collision detection
    for (let obs of obstacles) {
        if (obs.checkCollision(player)) {
            gameOver();
            return;
        }
    }
    
    // Coin collection
    for (let coin of coinList) {
        if (coin.checkCollection(player)) {
            coin.active = false;
            coins++;
        }
    }
    
    // Update UI
    document.getElementById('scoreDisplay').textContent = `Score: ${score}`;
    document.getElementById('coinDisplay').textContent = `🪙 ${coins}`;
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw background
    drawSky();
    
    // Draw buildings
    buildings.forEach(building => building.draw());
    
    // Draw ground
    drawGround();
    
    // Sort objects by Z position for proper depth
    const renderList = [
        ...obstacles.map(o => ({ type: 'obstacle', obj: o, z: o.z })),
        ...coinList.map(c => ({ type: 'coin', obj: c, z: c.z })),
        { type: 'player', obj: player, z: 50 }
    ];
    
    renderList.sort((a, b) => b.z - a.z);
    
    // Draw objects
    renderList.forEach(item => {
        if (item.type === 'obstacle') item.obj.draw();
        else if (item.type === 'coin') item.obj.draw();
        else if (item.type === 'player') item.obj.draw();
    });
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Game State Management
function startGame() {
    gameState = 'playing';
    score = 0;
    coins = 0;
    distance = 0;
    gameSpeed = 8;
    spawnTimer = 0;
    obstacles = [];
    coinList = [];
    player.reset();
    initBuildings();
    
    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'none';
}

function gameOver() {
    gameState = 'gameover';
    
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('subwayHighScore', highScore);
    }
    
    document.getElementById('finalScore').textContent = `Score: ${score}`;
    document.getElementById('highScore').textContent = `Best: ${highScore}`;
    document.getElementById('gameOverScreen').style.display = 'flex';
}

// Button Events
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);

// Initialize
initBuildings();
player.reset();
gameLoop();
