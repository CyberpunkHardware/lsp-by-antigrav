/* ===================================================================
   CYBER LSP — Network Visualization & Data
   Canvas-based node graph, Fire Star topology, matrix rain
   =================================================================== */

const CyberNetwork = (() => {

    // ── Matrix Rain ──

    function initMatrixRain() {
        const canvas = document.getElementById('matrix-bg');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        function resize() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);

        const chars = '⚡💀01アイウエオカキクケコサシスセソタチツテトナニヌネノ';
        const fontSize = 14;
        const columns = Math.floor(canvas.width / fontSize);
        const drops = Array(columns).fill(1);

        function draw() {
            ctx.fillStyle = 'rgba(5, 5, 8, 0.06)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#00f0ff';
            ctx.font = `${fontSize}px 'JetBrains Mono', monospace`;

            for (let i = 0; i < drops.length; i++) {
                const char = chars[Math.floor(Math.random() * chars.length)];
                const x = i * fontSize;
                const y = drops[i] * fontSize;

                // Vary color randomly
                const r = Math.random();
                if (r < 0.05) ctx.fillStyle = '#ff00a0';
                else if (r < 0.1) ctx.fillStyle = '#39ff14';
                else ctx.fillStyle = `rgba(0, 240, 255, ${0.3 + Math.random() * 0.5})`;

                ctx.fillText(char, x, y);

                if (y > canvas.height && Math.random() > 0.975) {
                    drops[i] = 0;
                }
                drops[i]++;
            }
            requestAnimationFrame(draw);
        }
        draw();
    }

    // ── Network Graph Visualization ──

    const networkNodes = [];
    const networkEdges = [];
    let networkCanvas, networkCtx;
    let animFrame;

    function initNetworkGraph() {
        networkCanvas = document.getElementById('network-canvas');
        if (!networkCanvas) return;
        networkCtx = networkCanvas.getContext('2d');

        function resize() {
            const rect = networkCanvas.parentElement.getBoundingClientRect();
            networkCanvas.width = rect.width;
            networkCanvas.height = rect.height;
        }
        resize();
        window.addEventListener('resize', resize);

        // Generate demo nodes
        generateDemoNetwork();
        animateNetwork();
    }

    function generateDemoNetwork() {
        networkNodes.length = 0;
        networkEdges.length = 0;

        const names = [
            '💀ZIPPO', '💀NEON', '💀GHOST', '💀AXIOM', '💀ROGUE',
            '💀CIPHER', '💀VECTOR', '💀PRISM', '💀HAVOC', '💀WRAITH',
            '💀FLUX', '💀VENOM', '💀SPARK', '💀BLAZE', '💀STORM',
            '💀NEXUS', '💀PULSE', '💀ORBIT', '💀SHADE', '💀RAZOR',
        ];

        const w = networkCanvas.width;
        const h = networkCanvas.height;
        const centerX = w / 2;
        const centerY = h / 2;

        names.forEach((name, i) => {
            const angle = (i / names.length) * Math.PI * 2 + Math.random() * 0.5;
            const radius = 100 + Math.random() * Math.min(w, h) * 0.3;
            networkNodes.push({
                id: i,
                name: name,
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius,
                vx: (Math.random() - 0.5) * 0.3,
                vy: (Math.random() - 0.5) * 0.3,
                size: 3 + Math.random() * 5,
                color: i === 0 ? '#ff00a0' : `hsl(${180 + Math.random() * 40}, 100%, ${50 + Math.random() * 20}%)`,
                capacity: Math.floor(Math.random() * 50_000_000) + 1_000_000,
                pulsePhase: Math.random() * Math.PI * 2,
            });
        });

        // Create edges (channels) — Fire Star pattern + random connections
        // Fire Stars (groups of 5, fully connected)
        for (let star = 0; star < 4; star++) {
            const base = star * 5;
            for (let i = 0; i < 5; i++) {
                for (let j = i + 1; j < 5; j++) {
                    if (base + i < networkNodes.length && base + j < networkNodes.length) {
                        networkEdges.push({
                            from: base + i,
                            to: base + j,
                            strength: 0.5 + Math.random() * 0.5,
                            type: 'firestar',
                        });
                    }
                }
            }
        }

        // Random cross-connections
        for (let i = 0; i < 15; i++) {
            const a = Math.floor(Math.random() * networkNodes.length);
            let b = Math.floor(Math.random() * networkNodes.length);
            while (b === a) b = Math.floor(Math.random() * networkNodes.length);
            networkEdges.push({ from: a, to: b, strength: 0.2 + Math.random() * 0.3, type: 'channel' });
        }
    }

    function animateNetwork() {
        if (!networkCanvas || !networkCtx) return;
        const ctx = networkCtx;
        const w = networkCanvas.width;
        const h = networkCanvas.height;
        const time = Date.now() * 0.001;

        ctx.clearRect(0, 0, w, h);

        // Draw grid lines (subtle)
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.03)';
        ctx.lineWidth = 0.5;
        const gridSize = 40;
        for (let x = 0; x < w; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y < h; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Update positions (gentle drift)
        networkNodes.forEach(node => {
            node.x += node.vx;
            node.y += node.vy;

            // Bounce off edges
            const margin = 30;
            if (node.x < margin || node.x > w - margin) node.vx *= -1;
            if (node.y < margin || node.y > h - margin) node.vy *= -1;

            // Keep in bounds
            node.x = Math.max(margin, Math.min(w - margin, node.x));
            node.y = Math.max(margin, Math.min(h - margin, node.y));
        });

        // Draw edges
        networkEdges.forEach(edge => {
            const from = networkNodes[edge.from];
            const to = networkNodes[edge.to];
            if (!from || !to) return;

            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);

            const alpha = edge.strength * (0.15 + 0.1 * Math.sin(time * 2 + edge.from));
            if (edge.type === 'firestar') {
                ctx.strokeStyle = `rgba(255, 0, 160, ${alpha})`;
                ctx.lineWidth = 1.5;
            } else {
                ctx.strokeStyle = `rgba(0, 240, 255, ${alpha})`;
                ctx.lineWidth = 1;
            }
            ctx.stroke();

            // Animated dot along the edge (data flow)
            const t = (time * 0.5 + edge.from * 0.3) % 1;
            const dotX = from.x + (to.x - from.x) * t;
            const dotY = from.y + (to.y - from.y) * t;
            ctx.beginPath();
            ctx.arc(dotX, dotY, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = edge.type === 'firestar' ? 'rgba(255, 0, 160, 0.6)' : 'rgba(0, 240, 255, 0.6)';
            ctx.fill();
        });

        // Draw nodes
        networkNodes.forEach(node => {
            const pulse = 1 + 0.15 * Math.sin(time * 3 + node.pulsePhase);
            const r = node.size * pulse;

            // Glow
            const gradient = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, r * 4);
            gradient.addColorStop(0, node.color.replace(')', ', 0.25)').replace('hsl', 'hsla').replace('rgb', 'rgba'));
            gradient.addColorStop(1, 'transparent');
            ctx.beginPath();
            ctx.arc(node.x, node.y, r * 4, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();

            // Node dot
            ctx.beginPath();
            ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
            ctx.fillStyle = node.color;
            ctx.fill();

            // Border
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = 0.5;
            ctx.stroke();
        });

        animFrame = requestAnimationFrame(animateNetwork);
    }

    // ── Fire Star Visualization ──

    function drawFireStar(canvasId, nodes) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const radius = Math.min(w, h) * 0.35;

        // Default 5 nodes for a Fire Star
        const starNodes = nodes || [
            { name: 'YOU', color: '#39ff14' },
            { name: '💀NODE-B', color: '#00f0ff' },
            { name: '💀NODE-C', color: '#00f0ff' },
            { name: '💀NODE-D', color: '#00f0ff' },
            { name: '💀NODE-E', color: '#00f0ff' },
        ];

        let time = 0;

        function animate() {
            time += 0.02;
            ctx.clearRect(0, 0, w, h);

            // Calculate node positions
            const positions = starNodes.map((_, i) => {
                const angle = (i / starNodes.length) * Math.PI * 2 - Math.PI / 2;
                return {
                    x: cx + Math.cos(angle) * radius,
                    y: cy + Math.sin(angle) * radius,
                };
            });

            // Draw edges (fully connected = complete graph)
            for (let i = 0; i < positions.length; i++) {
                for (let j = i + 1; j < positions.length; j++) {
                    const alpha = 0.2 + 0.15 * Math.sin(time * 2 + i + j);
                    ctx.beginPath();
                    ctx.moveTo(positions[i].x, positions[i].y);
                    ctx.lineTo(positions[j].x, positions[j].y);
                    ctx.strokeStyle = `rgba(255, 0, 160, ${alpha})`;
                    ctx.lineWidth = 1.5;
                    ctx.stroke();

                    // Flow particle
                    const t = (time * 0.3 + i * 0.2 + j * 0.1) % 1;
                    const px = positions[i].x + (positions[j].x - positions[i].x) * t;
                    const py = positions[i].y + (positions[j].y - positions[i].y) * t;
                    ctx.beginPath();
                    ctx.arc(px, py, 2, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 0, 160, 0.7)';
                    ctx.fill();
                }
            }

            // Draw nodes
            positions.forEach((pos, i) => {
                const pulse = 6 + 2 * Math.sin(time * 3 + i);
                const node = starNodes[i];

                // Glow
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, pulse * 2.5, 0, Math.PI * 2);
                ctx.fillStyle = node.color.replace(')', ', 0.1)').replace('#', 'rgba(');
                // Fallback for hex colors
                if (node.color.startsWith('#')) {
                    const r = parseInt(node.color.slice(1, 3), 16);
                    const g = parseInt(node.color.slice(3, 5), 16);
                    const b = parseInt(node.color.slice(5, 7), 16);
                    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.1)`;
                }
                ctx.fill();

                // Node circle
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, pulse, 0, Math.PI * 2);
                ctx.fillStyle = node.color;
                ctx.fill();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.lineWidth = 1;
                ctx.stroke();

                // Label
                ctx.fillStyle = '#e0e6f0';
                ctx.font = "11px 'Orbitron', sans-serif";
                ctx.textAlign = 'center';
                ctx.fillText(node.name, pos.x, pos.y + pulse + 16);
            });

            requestAnimationFrame(animate);
        }

        animate();
    }

    // ── Demo Stats ──

    function getNetworkStats() {
        return {
            nodes: 47 + Math.floor(Math.random() * 5),
            capacity: '12.4 BTC',
            channels: 284 + Math.floor(Math.random() * 10),
            firestars: 9,
        };
    }

    // ── Public API ──
    return {
        initMatrixRain,
        initNetworkGraph,
        drawFireStar,
        getNetworkStats,
        networkNodes,
    };
})();
