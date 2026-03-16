import React, { useRef, useEffect, useCallback } from 'react';
import { useGameStore } from '../store/useGameStore';
import { playHitSound, playMissSound, playDespawnSound } from '../lib/audioEngine';

interface Target {
    id: number;
    x: number;
    y: number;
    vx: number;     // Velocity X
    vy: number;     // Velocity Y
    radius: number;
    createdAt: number;
    lifespan: number; // Time before despawning
    color: string;
}

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    color: string;
    life: number;     // Current life
    maxLife: number;
}

export const AimTrainer: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const requestRef = useRef<number>(0);

    // High-frequency mutable containers (never trigger React renders)
    const targetsRef = useRef<Target[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const lastSpawnTimeRef = useRef<number>(0);
    const targetIdCounter = useRef<number>(0);

    // Subscribe to gameState so the cursor style updates
    const gameState = useGameStore((s) => s.gameState);

    // ------------------------------------------------------------------
    // Reset targets array every time a new round starts
    // ------------------------------------------------------------------
    useEffect(() => {
        if (gameState === 'PLAYING') {
            targetsRef.current = [];
            targetIdCounter.current = 0;
            lastSpawnTimeRef.current = 0; // reset so the first frame spawns immediately
        }
    }, [gameState]);

    // ------------------------------------------------------------------
    // Click handler – Euclidean distance collision check
    // ------------------------------------------------------------------
    const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        const store = useGameStore.getState();
        if (store.gameState !== 'PLAYING') return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const clickX = (e.clientX - rect.left) * scaleX;
        const clickY = (e.clientY - rect.top) * scaleY;

        let hit = false;
        let hitTargetId: number | null = null;

        // Top-most first (iterate backwards)
        for (let i = targetsRef.current.length - 1; i >= 0; i--) {
            const t = targetsRef.current[i];
            const dx = clickX - t.x;
            const dy = clickY - t.y;
            if (Math.sqrt(dx * dx + dy * dy) <= t.radius) {
                hit = true;
                hitTargetId = t.id;
                break;
            }
        }

        if (hit && hitTargetId !== null) {
            // Find target before removing it to get its color
            const targetDetails = targetsRef.current.find(t => t.id === hitTargetId);

            targetsRef.current = targetsRef.current.filter((t) => t.id !== hitTargetId);
            store.incrementScore(1);
            playHitSound();

            if (targetDetails) {
                // Spawn explosion particles
                for (let i = 0; i < 15; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = Math.random() * 4 + 2;
                    particlesRef.current.push({
                        x: targetDetails.x,
                        y: targetDetails.y,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: Math.random() * 4 + 2,
                        color: targetDetails.color,
                        life: 1.0,
                        maxLife: Math.random() * 0.3 + 0.2 // 200-500ms
                    });
                }
            }
        } else {
            playMissSound();
        }

        store.registerClick(hit);
    }, []);

    // ------------------------------------------------------------------
    // Spawn helper
    // ------------------------------------------------------------------
    const spawnTarget = useCallback((width: number, height: number, minR: number, maxR: number, level: number) => {
        const radius = Math.random() * (maxR - minR) + minR;
        const padding = radius + 10;
        const x = Math.random() * (width - padding * 2) + padding;
        const y = Math.random() * (height - padding * 2) + padding;

        const colors = ['#00d2ff', '#00e676', '#ff4b4b', '#e040fb', '#ffff00'];
        const color = colors[Math.floor(Math.random() * colors.length)];

        // Random velocity (scales slightly with level)
        const speedBase = 0.5 + (level * 0.15);
        const angle = Math.random() * Math.PI * 2;
        const vx = Math.cos(angle) * speedBase;
        const vy = Math.sin(angle) * speedBase;

        // Dynamic Lifespan: Stars at 4s, decreases by 250ms per level down to 1.5s
        const lifespan = Math.max(1500, 4000 - (level * 250));

        targetsRef.current.push({
            id: targetIdCounter.current++,
            x,
            y,
            vx,
            vy,
            radius,
            createdAt: performance.now(),
            lifespan,
            color,
        });
    }, []);

    // ------------------------------------------------------------------
    // Draw helpers
    // ------------------------------------------------------------------
    const drawGrid = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        const size = 40;
        for (let x = 0; x <= w; x += size) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y <= h; y += size) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }
        ctx.restore();
    }, []);

    const drawTarget = useCallback((ctx: CanvasRenderingContext2D, target: Target, now: number) => {
        const age = now - target.createdAt;
        const introMs = 250;

        // Scale calculation: Intro stretch + shrinking end of life
        let scale = 1;
        if (age < introMs) {
            scale = age / introMs; // Spawn pop-in
        } else if (age > target.lifespan - 500) {
            // Last 500ms it rapidly shrinks
            const remaining = target.lifespan - age;
            scale = Math.max(0, remaining / 500);
        }

        const breath = 1 + Math.sin(age / 200) * 0.04;
        const r = target.radius * scale * breath;

        if (r < 1) return; // nothing to draw yet

        ctx.save();

        // Outer neon glow (shadow)
        ctx.shadowColor = target.color;
        ctx.shadowBlur = 30;

        // Radial gradient: white-hot core → vivid colour → transparent edge
        const grad = ctx.createRadialGradient(
            target.x - r * 0.25, target.y - r * 0.25, r * 0.05,
            target.x, target.y, r
        );
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, target.color);
        grad.addColorStop(1, 'rgba(0,0,0,0.6)');

        ctx.beginPath();
        ctx.arc(target.x, target.y, r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Small bright inner ring for extra visibility
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(target.x, target.y, r * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fill();

        ctx.restore();
    }, []);

    // ------------------------------------------------------------------
    // Main animation loop (requestAnimationFrame)
    // ------------------------------------------------------------------
    const animate = useCallback((time: number) => {
        // ALWAYS request the next frame first so the loop never dies
        requestRef.current = requestAnimationFrame(animate);

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Sync canvas resolution with actual display size
        const parent = canvas.parentElement;
        if (parent) {
            const pw = parent.clientWidth;
            const ph = parent.clientHeight;
            if (canvas.width !== pw || canvas.height !== ph) {
                canvas.width = pw;
                canvas.height = ph;
            }
        }

        // Clear
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Grid background (always)
        drawGrid(ctx, canvas.width, canvas.height);

        // Read store outside React render cycle
        const store = useGameStore.getState();

        if (store.gameState === 'PLAYING') {
            // --- Difficulty algorithm ---
            // Every 10 hits → spawn interval ×0.9 (cumulative), radius −2px (min 10px)
            const level = Math.floor(store.hits / 10);

            let spawnRate = 1000;
            for (let i = 0; i < level; i++) spawnRate *= 0.9;

            let maxRadius = Math.max(10, 40 - level * 2);
            let minRadius = Math.max(10, maxRadius - 10);

            // --- Target Movement & Despawn ---
            const nowTime = performance.now();
            // Filter out targets that exceeded their lifespan
            targetsRef.current = targetsRef.current.filter(t => {
                const alive = (nowTime - t.createdAt) < t.lifespan;
                if (!alive) {
                    playDespawnSound();
                }
                return alive;
            });

            // Update positions for remaining targets with erratic JITTER
            for (const t of targetsRef.current) {
                // Add jitter (erratic movement change) every frame based on level
                const jitterMagnitude = 0.2 + (level * 0.05);
                t.vx += (Math.random() - 0.5) * jitterMagnitude;
                t.vy += (Math.random() - 0.5) * jitterMagnitude;

                // Max speed cap
                const speedLimit = 2 + (level * 0.5);
                t.vx = Math.max(-speedLimit, Math.min(speedLimit, t.vx));
                t.vy = Math.max(-speedLimit, Math.min(speedLimit, t.vy));

                t.x += t.vx;
                t.y += t.vy;

                // Bounce off edges smoothly
                const pad = t.radius + 10;
                if (t.x < pad) { t.x = pad; t.vx *= -1; }
                if (t.x > canvas.width - pad) { t.x = canvas.width - pad; t.vx *= -1; }
                if (t.y < pad) { t.y = pad; t.vy *= -1; }
                if (t.y > canvas.height - pad) { t.y = canvas.height - pad; t.vy *= -1; }
            }

            // --- Spawn ---
            if (lastSpawnTimeRef.current === 0) lastSpawnTimeRef.current = time;
            if (time - lastSpawnTimeRef.current > spawnRate) {
                spawnTarget(canvas.width, canvas.height, minRadius, maxRadius, level);
                lastSpawnTimeRef.current = time;
            }

            // --- Performance cap: max 15 on screen ---
            while (targetsRef.current.length > 15) {
                targetsRef.current.shift();
            }

            // --- Update & Draw Particles ---
            const dt = 16 / 1000; // rough delta time estimation
            particlesRef.current = particlesRef.current.filter(p => {
                p.life -= dt;

                if (p.life > 0) {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.radius *= 0.95; // Shrink

                    ctx.save();
                    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, Math.max(0.1, p.radius), 0, Math.PI * 2);
                    ctx.fillStyle = p.color;
                    ctx.fill();
                    ctx.restore();
                    return true;
                }
                return false;
            });

        }

        // Draw every active target (also visible briefly after game over for effect)
        const now = performance.now();
        for (const t of targetsRef.current) {
            drawTarget(ctx, t, now);
        }
    }, [drawGrid, drawTarget, spawnTarget]);

    // ------------------------------------------------------------------
    // Start / stop animation loop
    // ------------------------------------------------------------------
    useEffect(() => {
        requestRef.current = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(requestRef.current);
    }, [animate]);

    // ------------------------------------------------------------------
    // Render
    // ------------------------------------------------------------------
    return (
        <div style={{ width: '100%', height: '100%', position: 'relative' }}>
            <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                style={{
                    display: 'block',
                    width: '100%',
                    height: '100%',
                    cursor: gameState === 'PLAYING' ? 'crosshair' : 'default',
                }}
            />
        </div>
    );
};
