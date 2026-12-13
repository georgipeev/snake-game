/**
 * Storybook Hand-Painted 2.5D Renderer for Snake Quest.
 * Matches the lush, warm meadow & rune-portal aesthetic of title_art.jpg
 * with seamless painted textures, cobblestone paths, wildflowers/ferns/mushrooms,
 * border canopy trees, continuous tapered 2.5D snakes, and golden-hour lighting.
 */
class GameRenderer {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.miniCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas.getContext("2d");

    this.grassPattern = null;
    this.waterPattern = null;
    this.pathPattern = null;
    this.woodPattern = null;
    this.rockPattern = null;
    this.roofPattern = null;
    this.wallPattern = null;

    this.decorCache = new Map();

    this.loadPattern("/static/assets/sprites/grass_bg.jpg", 384, (pat) => (this.grassPattern = pat));
    this.loadPattern("/static/assets/sprites/water_bg.jpg", 320, (pat) => (this.waterPattern = pat));
    this.loadPattern("/static/assets/sprites/stone_path_bg.jpg", 256, (pat) => (this.pathPattern = pat));
    this.loadPattern("/static/assets/sprites/wood_bridge_bg.jpg", 220, (pat) => (this.woodPattern = pat));
    this.loadPattern("/static/assets/sprites/rock_bg.jpg", 256, (pat) => (this.rockPattern = pat));
    this.loadPattern("/static/assets/sprites/roof_tile_bg.jpg", 180, (pat) => (this.roofPattern = pat));
    this.loadPattern("/static/assets/sprites/wall_stone_bg.jpg", 220, (pat) => (this.wallPattern = pat));
  }

  loadPattern(src, size, assignFn) {
    const img = new Image();
    img.src = src;
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      off.getContext("2d").drawImage(img, 0, 0, size, size);
      assignFn(this.ctx.createPattern(off, "repeat"));
    };
  }

  getViewScale() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    return Math.max(0.58, Math.min(1.0, Math.min(w / 920, h / 620)));
  }

  // Deterministic PRNG for scenic meadow flora & border trees
  seededRng(seed) {
    let s = (seed * 9301 + 49297) % 233280;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  distPointToSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  getLevelDecor(level) {
    if (this.decorCache.has(level.id)) return this.decorCache.get(level.id);

    const rng = this.seededRng(level.id * 137 + 19);

    // 1. Build scenic winding cobblestone path connecting spawn -> bridges -> goal
    const goal = level.portal || level.cage || { x: level.worldWidth - 240, y: level.worldHeight / 2 };
    const pathNodes = [{ x: level.spawn.x, y: level.spawn.y }];
    // Sort bridges roughly by distance from spawn along x/y progression
    const sortedBridges = [...level.bridges]
      .map((b) => ({
        x: b.x + b.w / 2,
        y: b.y + b.h / 2,
        dStart: Math.hypot(b.x + b.w / 2 - level.spawn.x, b.y + b.h / 2 - level.spawn.y),
        dGoal: Math.hypot(b.x + b.w / 2 - goal.x, b.y + b.h / 2 - goal.y),
      }))
      .sort((a, b) => a.dStart - a.dGoal);

    // Pick up to 2 main bridges along the route so paths feel natural and storybook-like
    if (sortedBridges.length > 0) {
      pathNodes.push({ x: sortedBridges[0].x, y: sortedBridges[0].y });
      if (sortedBridges.length > 2) {
        const lastB = sortedBridges[sortedBridges.length - 1];
        if (Math.hypot(lastB.x - sortedBridges[0].x, lastB.y - sortedBridges[0].y) > 420) {
          pathNodes.push({ x: lastB.x, y: lastB.y });
        }
      }
    }
    pathNodes.push({ x: goal.x, y: goal.y });

    const isNearRiver = (x, y, pad = 22) => {
      for (const r of level.rivers) {
        for (let i = 0; i < r.points.length - 1; i++) {
          if (this.distPointToSeg(x, y, r.points[i].x, r.points[i].y, r.points[i + 1].x, r.points[i + 1].y) <= r.halfWidth + pad) {
            return true;
          }
        }
      }
      return false;
    };

    const isInsideObstacle = (x, y, pad = 16) => {
      for (const b of level.boulders) {
        if (Math.hypot(x - b.x, y - b.y) < b.r + pad) return true;
      }
      for (const bld of level.buildings) {
        if (x >= bld.x - pad && x <= bld.x + bld.w + pad && y >= bld.y - pad && y <= bld.y + bld.h + pad) return true;
      }
      return false;
    };

    // 2. Scatter wildflowers, clovers, ferns, and mushrooms across the meadow
    const flora = [];
    const flowerColors = ["#f472b6", "#60a5fa", "#fde047", "#ffffff", "#fb923c"];
    const count = Math.floor((level.worldWidth * level.worldHeight) / 14500);
    for (let i = 0; i < count; i++) {
      const x = 60 + rng() * (level.worldWidth - 120);
      const y = 60 + rng() * (level.worldHeight - 120);
      if (isNearRiver(x, y, 14) || isInsideObstacle(x, y, 10)) continue;
      const roll = rng();
      if (roll < 0.45) {
        flora.push({
          kind: "flower",
          x,
          y,
          color: flowerColors[Math.floor(rng() * flowerColors.length)],
          size: 3.2 + rng() * 2.8,
          count: 2 + Math.floor(rng() * 4),
          seed: rng() * 10,
        });
      } else if (roll < 0.78) {
        flora.push({
          kind: "fern",
          x,
          y,
          scale: 0.75 + rng() * 0.65,
          rot: rng() * Math.PI * 2,
        });
      } else if (roll < 0.91) {
        flora.push({
          kind: "clover",
          x,
          y,
          scale: 0.8 + rng() * 0.5,
        });
      } else {
        flora.push({
          kind: "mushroom",
          x,
          y,
          scale: 0.8 + rng() * 0.55,
        });
      }
    }

    // Extra ferns & mushrooms nestled beside boulders for that title_art.jpg look
    for (const b of level.boulders) {
      for (let k = 0; k < 3; k++) {
        const a = rng() * Math.PI * 2;
        const fx = b.x + Math.cos(a) * (b.r + 10);
        const fy = b.y + Math.sin(a) * (b.r * 0.82 + 8);
        if (!isNearRiver(fx, fy, 8)) {
          flora.push({
            kind: k === 0 ? "mushroom" : "fern",
            x: fx,
            y: fy,
            scale: 0.85 + rng() * 0.4,
            rot: a,
          });
        }
      }
    }

    // 3. Framing 2.5D canopy trees along the world borders
    const trees = [];
    const step = 155;
    for (let x = 50; x < level.worldWidth - 40; x += step) {
      trees.push({ x: x + (rng() - 0.5) * 40, y: 24 + rng() * 16, r: 44 + rng() * 16, seed: rng() * 20 });
      trees.push({ x: x + (rng() - 0.5) * 40, y: level.worldHeight - 18 - rng() * 14, r: 46 + rng() * 16, seed: rng() * 20 });
    }
    for (let y = 140; y < level.worldHeight - 120; y += step) {
      trees.push({ x: 24 + rng() * 16, y: y + (rng() - 0.5) * 40, r: 44 + rng() * 16, seed: rng() * 20 });
      trees.push({ x: level.worldWidth - 22 - rng() * 16, y: y + (rng() - 0.5) * 40, r: 44 + rng() * 16, seed: rng() * 20 });
    }

    const decor = { pathNodes, flora, trees };
    this.decorCache.set(level.id, decor);
    return decor;
  }

  render(state) {
    const ctx = this.ctx;
    const scale = this.getViewScale();
    const vw = this.canvas.width / scale;
    const vh = this.canvas.height / scale;
    const { level, cam, time } = state;
    const decor = this.getLevelDecor(level);

    ctx.save();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.scale(scale, scale);

    // Camera shake offset
    const shakeX = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;
    const shakeY = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;
    ctx.translate(-cam.x + shakeX, -cam.y + shakeY);

    // 1. Lush hand-painted grass meadow
    this.drawGrass(ctx, level, cam, vw, vh);

    // 2. Winding cobblestone & earthy dirt path (matching title_art.jpg)
    this.drawMeadowPath(ctx, decor.pathNodes);

    // 3. Meadow flora (wildflowers, clovers, ferns, red mushrooms) culled to camera
    this.drawFlora(ctx, decor.flora, cam, vw, vh, time);

    // 4. Rivers with 2.5D mossy/sandy banks & flowing water
    this.drawRivers(ctx, level, time);

    // 5. Hand-painted weathered oak bridges
    this.drawBridges(ctx, level);

    // 6. Portal floor glow
    if (level.portal) {
      this.drawPortalFloor(ctx, level.portal, time);
    }

    // 7. Depth-sorted 2.5D entities, trees & props (painter's algorithm by base Y)
    const drawList = [];

    for (const tr of decor.trees) {
      if (tr.x + 90 < cam.x || tr.x - 90 > cam.x + vw || tr.y + 90 < cam.y || tr.y - 120 > cam.y + vh) continue;
      drawList.push({ y: tr.y + 18, fn: () => this.drawTree(ctx, tr, time) });
    }

    for (const b of level.boulders) {
      drawList.push({ y: b.y + b.r * 0.4, fn: () => this.drawBoulder(ctx, b) });
    }
    for (const bld of level.buildings) {
      drawList.push({ y: bld.y + bld.h, fn: () => this.drawBuilding(ctx, bld, time) });
    }
    if (level.portal) {
      drawList.push({ y: level.portal.y + 14, fn: () => this.drawPortalArch(ctx, level.portal, time) });
    }
    if (state.cage) {
      drawList.push({
        y: state.cage.y + state.cage.height * 0.45,
        fn: () => this.drawCageAndSister(ctx, state, time),
      });
    }
    if (state.sister && state.sister.free) {
      drawList.push({
        y: state.sister.y + 12,
        fn: () => this.drawSnakeEntity(ctx, state.sister, time, true),
      });
    }

    for (const h of state.humans) {
      drawList.push({
        y: h.y + (h.isBoss ? 24 : 14),
        fn: () => this.drawHuman(ctx, h, time),
      });
    }

    // Player snake
    drawList.push({
      y: state.snake.y + 14,
      fn: () => this.drawSnakeEntity(ctx, state.snake, time, false, state),
    });

    // Flying nets
    for (const net of state.nets) {
      drawList.push({
        y: net.y + 10,
        fn: () => this.drawNet(ctx, net, time),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.fn();
    }

    // 8. Tail lash VFX, particles & floating texts
    if (state.snake.lashTimer > 0) {
      this.drawLashArc(ctx, state.snake);
    }
    this.drawParticles(ctx, state.particles);
    this.drawFloatingTexts(ctx, state.floatingTexts);

    // 9. Cooldown ring indicator under snake if cooling down
    if (state.snake.attackCooldown > 0 && state.phase === "playing") {
      this.drawCooldownRing(ctx, state.snake);
    }

    ctx.restore();

    // 10. Warm golden-hour sunlight beams & soft storybook vignette (screen-space)
    this.drawGoldenAtmosphere(ctx, this.canvas.width, this.canvas.height);

    // 11. Minimap
    this.drawMinimap(state);
  }

  drawGrass(ctx, level, cam, vw, vh) {
    ctx.fillStyle = this.grassPattern || "#4e8f3d";
    const x0 = Math.max(0, Math.floor(cam.x - 40));
    const y0 = Math.max(0, Math.floor(cam.y - 40));
    const w = Math.min(level.worldWidth - x0, vw + 80);
    const h = Math.min(level.worldHeight - y0, vh + 80);
    ctx.fillRect(x0, y0, w, h);

    // Dappled warm sunlight patches
    ctx.fillStyle = "rgba(255, 245, 165, 0.075)";
    for (let gx = 180; gx < level.worldWidth; gx += 460) {
      for (let gy = 180; gy < level.worldHeight; gy += 440) {
        if (gx + 240 < cam.x || gx - 240 > cam.x + vw || gy + 180 < cam.y || gy - 180 > cam.y + vh) continue;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 190, 120, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawMeadowPath(ctx, nodes) {
    if (!nodes || nodes.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const traceSmoothPath = () => {
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < nodes.length; i++) {
        const prev = nodes[i - 1];
        const cur = nodes[i];
        const midX = (prev.x + cur.x) / 2;
        const midY = (prev.y + cur.y) / 2;
        const bend = (i % 2 === 0 ? 1 : -1) * 55;
        ctx.quadraticCurveTo(midX, midY + bend, cur.x, cur.y);
      }
    };

    // Soft mossy grass blend border
    traceSmoothPath();
    ctx.strokeStyle = "rgba(74, 114, 48, 0.45)";
    ctx.lineWidth = 86;
    ctx.stroke();

    // Warm earthy dirt shoulder
    traceSmoothPath();
    ctx.strokeStyle = "#8a6843";
    ctx.lineWidth = 68;
    ctx.stroke();

    // Hand-painted mossy cobblestone texture inside path
    traceSmoothPath();
    ctx.strokeStyle = this.pathPattern || "#9e8b70";
    ctx.lineWidth = 54;
    ctx.stroke();

    ctx.restore();
  }

  drawFlora(ctx, flora, cam, vw, vh, time) {
    for (const f of flora) {
      if (f.x + 28 < cam.x || f.x - 28 > cam.x + vw || f.y + 28 < cam.y || f.y - 28 > cam.y + vh) continue;
      if (f.kind === "flower") {
        ctx.save();
        const sway = Math.sin(time * 2.2 + f.seed) * 1.4;
        for (let i = 0; i < f.count; i++) {
          const ox = Math.cos(f.seed + i * 2.1) * 7 + sway;
          const oy = Math.sin(f.seed + i * 1.7) * 5;
          // Stem/leaf shadow
          ctx.fillStyle = "#2d6126";
          ctx.beginPath();
          ctx.arc(f.x + ox, f.y + oy + 2, f.size * 0.9, 0, Math.PI * 2);
          ctx.fill();
          // Petals
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(f.x + ox, f.y + oy, f.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
          // Center pollen dot
          ctx.fillStyle = f.color === "#fde047" ? "#d97706" : "#fef08a";
          ctx.beginPath();
          ctx.arc(f.x + ox, f.y + oy, f.size * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (f.kind === "fern") {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(f.scale, f.scale);
        for (let b = 0; b < 5; b++) {
          ctx.save();
          ctx.rotate((b - 2) * 0.55);
          ctx.fillStyle = b % 2 === 0 ? "#2e6f2c" : "#449438";
          ctx.beginPath();
          ctx.ellipse(9, 0, 10, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      } else if (f.kind === "clover") {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(f.scale, f.scale);
        ctx.fillStyle = "#52a840";
        for (let c = 0; c < 3; c++) {
          const a = (c * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 3.5, Math.sin(a) * 3.5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (f.kind === "mushroom") {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(f.scale, f.scale);
        ctx.fillStyle = "rgba(10, 20, 10, 0.25)";
        ctx.beginPath();
        ctx.ellipse(2, 4, 7, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f5ebd6";
        ctx.fillRect(-2.5, -4, 5, 8);
        ctx.fillStyle = "#c94432";
        ctx.beginPath();
        ctx.arc(0, -4, 7, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(-2.5, -7, 1.4, 0, Math.PI * 2);
        ctx.arc(2.5, -6, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawTree(ctx, tr, time) {
    const { x, y, r, seed } = tr;
    const sway = Math.sin(time * 1.4 + seed) * 2.2;
    ctx.save();

    // Soft dappled shadow
    ctx.fillStyle = "rgba(10, 26, 12, 0.34)";
    ctx.beginPath();
    ctx.ellipse(x + 12, y + 18, r * 1.15, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm oak trunk
    ctx.fillStyle = "#5c3d24";
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 24, 20, 36, 5);
    ctx.fill();
    ctx.fillStyle = "#7a5332";
    ctx.fillRect(x - 6, y - 22, 6, 32);

    // Layered storybook foliage puffs
    const puffs = [
      { ox: -r * 0.38, oy: -28, rad: r * 0.68, col: "#255e28" },
      { ox: r * 0.38, oy: -26, rad: r * 0.65, col: "#2c6b2d" },
      { ox: 0, oy: -42, rad: r * 0.78, col: "#357d34" },
      { ox: -r * 0.16, oy: -48, rad: r * 0.56, col: "#53a341" },
      { ox: r * 0.14, oy: -54, rad: r * 0.40, col: "#74bf4c" },
    ];
    for (const p of puffs) {
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(x + p.ox + sway, y + p.oy, p.rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawRivers(ctx, level, time) {
    for (const river of level.rivers) {
      const pts = river.points;
      const hw = river.halfWidth;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Soft mossy bank blend
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = "#5b7d3b";
      ctx.lineWidth = hw * 2 + 34;
      ctx.stroke();

      // Warm sandy/earthy bank rim
      ctx.strokeStyle = "#9c8356";
      ctx.lineWidth = hw * 2 + 22;
      ctx.stroke();

      // 2.5D recessed shadow wall along bank lip
      ctx.save();
      ctx.translate(0, 5);
      ctx.strokeStyle = "#1b495e";
      ctx.lineWidth = hw * 2 + 6;
      ctx.stroke();
      ctx.restore();

      // Flowing water texture
      ctx.lineWidth = hw * 2;
      if (this.waterPattern) {
        ctx.save();
        ctx.translate(0, (time * 28) % 320);
        ctx.strokeStyle = this.waterPattern;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = "#2884b8";
        ctx.stroke();
      }

      // Painterly foam & caustic highlights
      ctx.strokeStyle = "rgba(225, 250, 255, 0.34)";
      ctx.lineWidth = 3.5;
      ctx.setLineDash([20, 36]);
      ctx.lineDashOffset = -time * 50;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  drawBridges(ctx, level) {
    for (const b of level.bridges) {
      ctx.save();
      // Drop shadow onto water
      ctx.fillStyle = "rgba(8, 25, 38, 0.44)";
      ctx.beginPath();
      ctx.roundRect(b.x + 6, b.y + 12, b.w, b.h, 8);
      ctx.fill();

      // Bridge 2.5D underside thickness
      ctx.fillStyle = "#4d311a";
      ctx.beginPath();
      ctx.roundRect(b.x, b.y + 8, b.w, b.h, 7);
      ctx.fill();

      // Bridge deck using hand-painted weathered oak texture!
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 7);
      ctx.clip();
      ctx.fillStyle = this.woodPattern || "#9c6b3b";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      // Warm rim bevel
      ctx.strokeStyle = "rgba(255, 232, 185, 0.25)";
      ctx.lineWidth = 4;
      ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      ctx.restore();

      // Stone/wood approach posts & timber railings
      ctx.strokeStyle = "#4a2e16";
      ctx.lineWidth = 2;
      if (b.orientation === "h") {
        ctx.fillStyle = "#6e4624";
        ctx.fillRect(b.x, b.y - 4, b.w, 10);
        ctx.fillRect(b.x, b.y + b.h - 6, b.w, 10);
        ctx.fillStyle = "#b8844c";
        ctx.fillRect(b.x, b.y - 6, b.w, 4);
        ctx.fillRect(b.x, b.y + b.h - 8, b.w, 4);
        for (const px of [b.x + 6, b.x + b.w / 2 - 5, b.x + b.w - 16]) {
          ctx.fillStyle = "#5c391b";
          ctx.fillRect(px, b.y - 9, 10, 14);
          ctx.fillRect(px, b.y + b.h - 9, 10, 14);
        }
      } else {
        ctx.fillStyle = "#6e4624";
        ctx.fillRect(b.x - 4, b.y, 10, b.h);
        ctx.fillRect(b.x + b.w - 6, b.y, 10, b.h);
        ctx.fillStyle = "#b8844c";
        ctx.fillRect(b.x - 4, b.y, 4, b.h);
        ctx.fillRect(b.x + b.w - 6, b.y, 4, b.h);
        for (const py of [b.y + 6, b.y + b.h / 2 - 5, b.y + b.h - 16]) {
          ctx.fillStyle = "#5c391b";
          ctx.fillRect(b.x - 9, py, 14, 10);
          ctx.fillRect(b.x + b.w - 9, py, 14, 10);
        }
      }
      ctx.restore();
    }
  }

  drawBoulder(ctx, b) {
    const { x, y, r, seed } = b;
    ctx.save();

    // Soft ambient-occlusion + directional sun shadow
    ctx.fillStyle = "rgba(10, 22, 10, 0.42)";
    ctx.beginPath();
    ctx.ellipse(x + 10, y + r * 0.40, r * 1.15, r * 0.66, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Craggy multi-vertex rock silhouette
    const tracePoly = (scaleX, scaleY, offY) => {
      ctx.beginPath();
      const pts = 11;
      for (let i = 0; i < pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const jitter = 0.84 + ((Math.sin(seed * 17 + i * 9) + 1) * 0.13);
        const px = x + Math.cos(a) * r * scaleX * jitter;
        const py = y + offY + Math.sin(a) * r * scaleY * jitter;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // Real granite texture clipped to boulder silhouette
    tracePoly(1.02, 0.84, -r * 0.16);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = this.rockPattern || "#6e7375";
    ctx.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);

    // 3D directional lighting overlay (warm sun top-left, deep crevice shadow bottom-right)
    const lightGrad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.48, r * 0.12, x + r * 0.1, y, r * 1.25);
    lightGrad.addColorStop(0, "rgba(255, 248, 220, 0.34)");
    lightGrad.addColorStop(0.55, "rgba(120, 120, 115, 0.04)");
    lightGrad.addColorStop(1, "rgba(18, 22, 24, 0.58)");
    ctx.fillStyle = lightGrad;
    ctx.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);

    // Subtle olive moss creeping up lower-left & top crevices
    ctx.fillStyle = "rgba(82, 130, 52, 0.48)";
    ctx.beginPath();
    ctx.ellipse(x - r * 0.28, y - r * 0.42, r * 0.42, r * 0.20, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(68, 112, 42, 0.42)";
    ctx.beginPath();
    ctx.ellipse(x + r * 0.15, y + r * 0.32, r * 0.55, r * 0.22, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp dark rocky outline
    tracePoly(1.02, 0.84, -r * 0.16);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#2b3033";
    ctx.stroke();

    // Small scattered pebbles at base for grounded realism
    ctx.fillStyle = "#777c7a";
    for (let p = 0; p < 3; p++) {
      const pa = seed * 3 + p * 1.9;
      const px = x + Math.cos(pa) * (r * 0.96);
      const py = y + r * 0.32 + Math.sin(pa) * 8;
      ctx.beginPath();
      ctx.ellipse(px, py, 4.5, 2.8, pa, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawBuilding(ctx, bld, time) {
    const { x, y, w, h, roofHeight, roofColor, kind } = bld;
    const wallLift = kind === "tower" ? 48 : 34;
    const wallTop = y - wallLift;
    const wallH = h + wallLift - 6;
    ctx.save();

    // Ground shadow cast toward bottom-right
    ctx.fillStyle = "rgba(10, 22, 10, 0.44)";
    ctx.beginPath();
    ctx.roundRect(x + 14, y + 14, w + 4, h + 2, 8);
    ctx.fill();

    // Stone plinth / foundation border
    ctx.fillStyle = "#5c574e";
    ctx.fillRect(x - 3, y + h - 12, w + 6, 12);
    ctx.strokeStyle = "#36332d";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 3, y + h - 12, w + 6, 12);

    // Textured Wall (weathered timber planks for barn, masonry/plaster for cottage & tower)
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, wallTop, w, wallH);
    ctx.clip();
    if (kind === "barn") {
      ctx.fillStyle = this.woodPattern || "#7d4c2c";
      ctx.fillRect(x, wallTop, w, wallH);
      ctx.fillStyle = "rgba(130, 42, 28, 0.36)";
      ctx.fillRect(x, wallTop, w, wallH);
    } else {
      ctx.fillStyle = this.wallPattern || "#d8ccb4";
      ctx.fillRect(x, wallTop, w, wallH);
    }

    // 2.5D Shadow cast down the wall from the overhanging roof eaves
    const eaveShadow = ctx.createLinearGradient(x, wallTop, x, wallTop + 36);
    eaveShadow.addColorStop(0, "rgba(18, 16, 12, 0.55)");
    eaveShadow.addColorStop(1, "rgba(18, 16, 12, 0)");
    ctx.fillStyle = eaveShadow;
    ctx.fillRect(x, wallTop, w, 38);

    // Side edge ambient shading
    const sideShade = ctx.createLinearGradient(x, y, x + w, y);
    sideShade.addColorStop(0, "rgba(255, 245, 220, 0.12)");
    sideShade.addColorStop(0.85, "rgba(0, 0, 0, 0)");
    sideShade.addColorStop(1, "rgba(20, 16, 12, 0.25)");
    ctx.fillStyle = sideShade;
    ctx.fillRect(x, wallTop, w, wallH);
    ctx.restore();

    ctx.strokeStyle = "#3b3228";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, wallTop, w, wallH);

    // Timber corner posts & horizontal crossbeam
    ctx.fillStyle = "#52351e";
    ctx.fillRect(x, wallTop, 7, wallH);
    ctx.fillRect(x + w - 7, wallTop, 7, wallH);
    ctx.fillRect(x, y + h - 54, w, 6);

    if (kind === "barn") {
      // Double wooden barn doors with iron strap hinges
      const dw = w * 0.44;
      const dx = x + w * 0.28;
      const dy = y + h - 46;
      ctx.fillStyle = "#4d2f18";
      ctx.fillRect(dx, dy, dw, 40);
      ctx.strokeStyle = "#2b190b";
      ctx.lineWidth = 2;
      ctx.strokeRect(dx, dy, dw, 40);
      ctx.beginPath();
      ctx.moveTo(dx + dw / 2, dy);
      ctx.lineTo(dx + dw / 2, dy + 40);
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + dw / 2, dy + 40);
      ctx.moveTo(dx + dw, dy);
      ctx.lineTo(dx + dw / 2, dy + 40);
      ctx.stroke();
      // Iron hinge straps
      ctx.fillStyle = "#334155";
      ctx.fillRect(dx + 2, dy + 8, 12, 3);
      ctx.fillRect(dx + dw - 14, dy + 8, 12, 3);
    } else {
      // Stepped stone threshold + paneled oak door with iron hinges
      const dx = x + w * 0.41;
      const dw = w * 0.18;
      const dy = y + h - 42;
      ctx.fillStyle = "#8a857b";
      ctx.fillRect(dx - 4, y + h - 6, dw + 8, 7);
      ctx.fillStyle = "#4f311b";
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, 36, [7, 7, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = "#29180c";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Plank seams + iron handle
      ctx.strokeStyle = "#362010";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dx + dw * 0.35, dy + 2);
      ctx.lineTo(dx + dw * 0.35, dy + 35);
      ctx.moveTo(dx + dw * 0.65, dy + 2);
      ctx.lineTo(dx + dw * 0.65, dy + 35);
      ctx.stroke();
      ctx.fillStyle = "#d4af37";
      ctx.beginPath();
      ctx.arc(dx + dw * 0.78, dy + 19, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Recessed multi-pane windows with wooden shutters, warm interior glow & glass sheen
      for (const wx of [x + w * 0.14, x + w * 0.70]) {
        const wy = y + h - 38;
        // Shutters
        ctx.fillStyle = "#4d321c";
        ctx.fillRect(wx - 5, wy, 5, 19);
        ctx.fillRect(wx + 20, wy, 5, 19);
        // Window frame & warm glass
        const glassGrad = ctx.createLinearGradient(wx, wy, wx + 20, wy + 19);
        glassGrad.addColorStop(0, "#fef08a");
        glassGrad.addColorStop(0.6, "#f59e0b");
        glassGrad.addColorStop(1, "#b45309");
        ctx.fillStyle = glassGrad;
        ctx.fillRect(wx, wy, 20, 19);
        // Glass diagonal sheen
        ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
        ctx.beginPath();
        ctx.moveTo(wx + 2, wy + 2);
        ctx.lineTo(wx + 11, wy + 2);
        ctx.lineTo(wx + 2, wy + 11);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#3b2716";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, 20, 19);
        ctx.beginPath();
        ctx.moveTo(wx + 10, wy);
        ctx.lineTo(wx + 10, wy + 19);
        ctx.moveTo(wx, wy + 9.5);
        ctx.lineTo(wx + 20, wy + 9.5);
        ctx.stroke();
        // Stone sill & flower box
        ctx.fillStyle = "#5c3a20";
        ctx.fillRect(wx - 3, wy + 19, 26, 6);
        ctx.fillStyle = "#3f7a32";
        ctx.fillRect(wx - 1, wy + 17, 22, 3);
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.arc(wx + 4, wy + 17, 2.8, 0, Math.PI * 2);
        ctx.arc(wx + 16, wy + 17, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Chimney + gentle smoke puff on cottages
    if (kind === "cottage") {
      const cx = x + w * 0.77;
      const cy = wallTop - roofHeight + 10;
      ctx.fillStyle = "#6e655e";
      ctx.fillRect(cx, cy - 14, 17, 28);
      ctx.fillStyle = "#524b46";
      ctx.fillRect(cx - 2, cy - 16, 21, 5);
      ctx.strokeStyle = "#36312d";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(cx, cy - 14, 17, 28);
      for (let s = 0; s < 3; s++) {
        const t = (time * 0.42 + s * 0.33) % 1;
        ctx.fillStyle = `rgba(248, 244, 236, ${(1 - t) * 0.32})`;
        ctx.beginPath();
        ctx.arc(cx + 8 + Math.sin(time * 2 + s) * 4, cy - 18 - t * 30, 4 + t * 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2.5D Textured Shingled Roof
    const roofTopY = wallTop - roofHeight;
    const roofBaseY = wallTop + h * 0.48;
    const traceRoof = () => {
      ctx.beginPath();
      if (kind === "tower") {
        ctx.moveTo(x - 13, roofBaseY);
        ctx.lineTo(x + w / 2, roofTopY);
        ctx.lineTo(x + w + 13, roofBaseY);
      } else {
        ctx.moveTo(x - 13, roofBaseY);
        ctx.lineTo(x + 14, roofTopY);
        ctx.lineTo(x + w - 14, roofTopY);
        ctx.lineTo(x + w + 13, roofBaseY);
      }
      ctx.closePath();
    };

    ctx.save();
    traceRoof();
    ctx.clip();
    ctx.fillStyle = this.roofPattern || roofColor;
    ctx.fillRect(x - 16, roofTopY - 4, w + 32, roofBaseY - roofTopY + 8);
    // Subtle color tint & 3D slope shading
    ctx.fillStyle = roofColor;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(x - 16, roofTopY - 4, w + 32, roofBaseY - roofTopY + 8);
    ctx.globalAlpha = 1;
    const rShade = ctx.createLinearGradient(x, roofTopY, x + w * 0.3, roofBaseY);
    rShade.addColorStop(0, "rgba(255, 240, 200, 0.16)");
    rShade.addColorStop(0.65, "rgba(0, 0, 0, 0)");
    rShade.addColorStop(1, "rgba(15, 10, 8, 0.38)");
    ctx.fillStyle = rShade;
    ctx.fillRect(x - 16, roofTopY - 4, w + 32, roofBaseY - roofTopY + 8);
    ctx.restore();

    // Crisp roof outline + exposed wooden eaves/ridge beam
    traceRoof();
    ctx.strokeStyle = "#2b1d17";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (kind !== "tower") {
      ctx.fillStyle = "#5c3d24";
      ctx.beginPath();
      ctx.roundRect(x + 12, roofTopY - 3, w - 24, 6, 3);
      ctx.fill();
      ctx.strokeStyle = "#362212";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      // Tower iron finial spike
      ctx.fillStyle = "#334155";
      ctx.fillRect(x + w / 2 - 2, roofTopY - 12, 4, 14);
      ctx.beginPath();
      ctx.arc(x + w / 2, roofTopY - 12, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawPortalFloor(ctx, portal, time) {
    ctx.save();
    const pulse = 1 + Math.sin(time * 4) * 0.08;
    const grad = ctx.createRadialGradient(portal.x, portal.y, 10, portal.x, portal.y, portal.radius * 2.1 * pulse);
    grad.addColorStop(0, "rgba(217, 70, 239, 0.55)");
    grad.addColorStop(0.45, "rgba(139, 92, 246, 0.32)");
    grad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(portal.x, portal.y + 10, portal.radius * 2.0 * pulse, portal.radius * 1.25 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPortalArch(ctx, portal, time) {
    const { x, y, radius } = portal;
    ctx.save();

    // Stone pedestal shadow
    ctx.fillStyle = "rgba(12, 22, 16, 0.44)";
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 20, radius * 1.25, radius * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cracked mossy stone steps at base (like title_art.jpg!)
    ctx.fillStyle = "#82888a";
    ctx.beginPath();
    ctx.roundRect(x - radius * 1.05, y + 8, radius * 2.1, 16, 4);
    ctx.fill();
    ctx.fillStyle = "#9aa1a3";
    ctx.beginPath();
    ctx.roundRect(x - radius * 0.85, y + 2, radius * 1.7, 12, 4);
    ctx.fill();

    // Glowing swirling violet-magenta vortex inside arch
    const vortexGrad = ctx.createRadialGradient(x, y - 14, 3, x, y - 14, radius * 0.82);
    vortexGrad.addColorStop(0, "#ffffff");
    vortexGrad.addColorStop(0.25, "#f0abfc");
    vortexGrad.addColorStop(0.6, "#9333ea");
    vortexGrad.addColorStop(1, "#3b0764");
    ctx.fillStyle = vortexGrad;
    ctx.beginPath();
    ctx.ellipse(x, y - 14, radius * 0.76, radius * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spiral arms inside vortex
    ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
    ctx.lineWidth = 2.5;
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let t = 0; t <= 16; t++) {
        const frac = t / 16;
        const a = time * 3.4 + (arm * Math.PI * 2) / 3 + frac * 3.6;
        const rx = Math.cos(a) * frac * radius * 0.65;
        const ry = Math.sin(a) * frac * radius * 0.82;
        if (t === 0) ctx.moveTo(x + rx, y - 14 + ry);
        else ctx.lineTo(x + rx, y - 14 + ry);
      }
      ctx.stroke();
    }

    // Carved stone arch & pillars
    ctx.strokeStyle = "#7a8082";
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(x, y - 16, radius * 0.92, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = "#484d4f";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y - 16, radius * 1.13, Math.PI, 0, false);
    ctx.stroke();

    ctx.fillStyle = "#6c7275";
    ctx.fillRect(x - radius * 0.92 - 10, y - 18, 20, 36);
    ctx.fillRect(x + radius * 0.92 - 10, y - 18, 20, 36);

    // Glowing carved runes on stone arch
    ctx.fillStyle = "#e879f9";
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + ((i + 1) / 6) * Math.PI;
      const rx = x + Math.cos(a) * radius * 0.92;
      const ry = y - 16 + Math.sin(a) * radius * 0.92;
      ctx.beginPath();
      ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Creeping ivy vines on the arch (matching title_art.jpg!)
    ctx.strokeStyle = "#3f7d32";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - radius * 0.92, y + 6);
    ctx.quadraticCurveTo(x - radius * 1.05, y - 28, x - radius * 0.55, y - radius * 0.96);
    ctx.moveTo(x + radius * 0.92, y + 4);
    ctx.quadraticCurveTo(x + radius * 0.98, y - 24, x + radius * 0.45, y - radius * 0.98);
    ctx.stroke();

    ctx.fillStyle = "#65b344";
    for (const [vx, vy] of [
      [x - radius * 0.95, y - 14],
      [x - radius * 0.72, y - 42],
      [x + radius * 0.88, y - 18],
      [x + radius * 0.55, y - 50],
    ]) {
      ctx.beginPath();
      ctx.ellipse(vx, vy, 5.5, 3, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating fairy sparkles
    for (let i = 0; i < 6; i++) {
      const a = time * 2.5 + (i * Math.PI * 2) / 6;
      const sx = x + Math.cos(a) * radius * 0.75;
      const sy = y - 18 + Math.sin(a * 1.3) * radius * 0.88;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#f0abfc";
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Label
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.beginPath();
    ctx.roundRect(x - 36, y - radius * 1.5 - 16, 72, 22, 8);
    ctx.fill();
    ctx.fillStyle = "#f5d0fe";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PORTAL", x, y - radius * 1.5 - 1);
    ctx.restore();
  }

  drawCageAndSister(ctx, state, time) {
    const cage = state.cage;
    if (!cage) return;
    const { x, y, width, height, strength, maxStrength, hitFlash } = cage;
    const left = x - width / 2;
    const top = y - height / 2;

    ctx.save();
    ctx.fillStyle = "rgba(10, 18, 12, 0.44)";
    ctx.beginPath();
    ctx.ellipse(x + 8, y + height * 0.48, width * 0.62, height * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone plinth base
    ctx.fillStyle = "#525866";
    ctx.beginPath();
    ctx.roundRect(left - 6, top + 10, width + 12, height - 4, 6);
    ctx.fill();

    if (!cage.broken && state.sister) {
      this.drawSnakeEntity(ctx, state.sister, time, true);
    }

    if (!cage.broken) {
      const shake = hitFlash > 0 ? Math.sin(time * 60) * 4 : 0;
      ctx.save();
      ctx.translate(shake, 0);

      const cageTop = top - 36;
      const barColor = hitFlash > 0 ? "#fef08a" : "#94a3b8";

      const cols = 6;
      for (let i = 0; i <= cols; i++) {
        const bx = left + (width * i) / cols;
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(bx, cageTop + 10);
        ctx.lineTo(bx, top + 18);
        ctx.stroke();

        ctx.strokeStyle = barColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(bx, cageTop);
        ctx.lineTo(bx, top + height);
        ctx.stroke();
      }

      ctx.lineWidth = 6;
      ctx.strokeStyle = "#cbd5e1";
      ctx.strokeRect(left, cageTop, width, 24);
      ctx.strokeRect(left, top + height - 6, width, 6);

      // Golden padlock
      ctx.fillStyle = "#eab308";
      ctx.fillRect(x - 10, top + height - 26, 20, 18);
      ctx.strokeStyle = "#713f12";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 10, top + height - 26, 20, 18);

      // Cage strength bar ABOVE the cage
      const barW = 124;
      const barH = 12;
      const bx = x - barW / 2;
      const by = cageTop - 28;
      ctx.fillStyle = "rgba(10, 18, 14, 0.88)";
      ctx.beginPath();
      ctx.roundRect(bx - 5, by - 18, barW + 10, 34, 8);
      ctx.fill();

      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`CAGE STRENGTH: ${strength}/${maxStrength}`, x, by - 4);

      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fillRect(bx, by, barW, barH);
      const pct = Math.max(0, strength / maxStrength);
      ctx.fillStyle = pct > 0.5 ? "#f59e0b" : "#ef4444";
      ctx.fillRect(bx, by, barW * pct, barH);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, barW, barH);

      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Draws a continuous, smoothly tapered storybook 2.5D snake matching title_art.jpg:
   * soft shadow, warm cream-yellow underbelly, emerald/teal dorsal gradient,
   * scale/diamond markings, sculpted snout, and glossy eyes with catchlights.
   */
  drawSnakeEntity(ctx, snake, time, isSister = false, state = null) {
    const pts = snake.segments;
    if (!pts || pts.length === 0) return;

    const n = pts.length;
    const baseRadius = isSister ? 11.5 : 15.5;

    // Compute smooth spine normals and lift
    const spine = pts.map((p, i) => {
      const t = i / (n - 1 || 1);
      const rad = baseRadius * (1 - t * 0.72);
      const lift = Math.sin(time * 7 - i * 0.55) * 1.6;
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      const tx = prev.x - next.x;
      const ty = prev.y - next.y;
      const len = Math.hypot(tx, ty) || 1;
      const nx = -ty / len;
      const ny = tx / len;
      return { x: p.x, y: p.y - 3 + lift, rawY: p.y, rad, nx, ny, t };
    });

    ctx.save();

    // 1. Soft continuous shadow under body
    ctx.fillStyle = "rgba(10, 22, 10, 0.30)";
    for (let i = n - 1; i >= 0; i--) {
      const s = spine[i];
      ctx.beginPath();
      ctx.ellipse(s.x + 5, s.rawY + 8, s.rad * 1.05, s.rad * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Helper to build tapered ribbon polygon along spine
    const buildRibbon = (widthScale = 1.0, offsetY = 0) => {
      const leftPts = [];
      const rightPts = [];
      for (let i = 0; i < n; i++) {
        const s = spine[i];
        const r = s.rad * widthScale;
        leftPts.push({ x: s.x + s.nx * r, y: s.y + offsetY + s.ny * r });
        rightPts.push({ x: s.x - s.nx * r, y: s.y + offsetY - s.ny * r });
      }
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x, leftPts[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
      const tail = spine[n - 1];
      ctx.lineTo(tail.x, tail.y + offsetY);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
      ctx.closePath();
    };

    // 2. Warm cream-yellow underbelly rim (shifted slightly down in Y for 2.5D belly visibility!)
    buildRibbon(0.98, 4);
    ctx.fillStyle = isSister ? "#d8f5dc" : "#f0db8b";
    ctx.fill();
    ctx.strokeStyle = isSister ? "#115e59" : "#14532d";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 3. Main emerald / teal-mint body ribbon
    buildRibbon(1.0, 0);
    ctx.fillStyle = isSister ? "#27b5a6" : "#279948";
    ctx.fill();
    ctx.strokeStyle = isSister ? "#0f524c" : "#134723";
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4. Dorsal painterly ridge & scale markings
    for (let i = n - 2; i >= 1; i--) {
      const s = spine[i];
      if (i % 2 === 0) {
        ctx.fillStyle = isSister ? "rgba(153, 246, 228, 0.38)" : "rgba(134, 239, 172, 0.36)";
        ctx.beginPath();
        ctx.arc(s.x, s.y - s.rad * 0.22, s.rad * 0.56, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isSister ? "#137a72" : "#166534";
        ctx.beginPath();
        ctx.ellipse(s.x, s.y - s.rad * 0.12, s.rad * 0.42, s.rad * 0.28, snake.angle, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Sculpted Storybook Head
    const hx = snake.x;
    const hy = snake.y - 5;
    const angle = snake.angle;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);

    // Flicking forked tongue
    if (Math.sin(time * 8 + (isSister ? 2 : 0)) > 0.2) {
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(27, 0);
      ctx.lineTo(32, -4);
      ctx.moveTo(27, 0);
      ctx.lineTo(32, 4);
      ctx.stroke();
    }

    const headR = isSister ? 13 : 17.5;

    // Warm cream chin/jaw under-shadow
    ctx.fillStyle = isSister ? "#ccf5df" : "#f5e396";
    ctx.beginPath();
    ctx.ellipse(3, 3, headR * 1.16, headR * 0.90, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted emerald / teal head
    const headGrad = ctx.createRadialGradient(4, -4, 2, 2, 0, headR * 1.3);
    if (isSister) {
      headGrad.addColorStop(0, "#8ff5ea");
      headGrad.addColorStop(0.55, "#34c7b7");
      headGrad.addColorStop(1, "#0f766e");
    } else {
      headGrad.addColorStop(0, "#86ef7d");
      headGrad.addColorStop(0.55, "#34b252");
      headGrad.addColorStop(1, "#14532d");
    }
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(2, 0, headR * 1.18, headR * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isSister ? "#0f524c" : "#124222";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Cute nostrils near snout
    ctx.fillStyle = isSister ? "#0f524c" : "#113d1f";
    ctx.beginPath();
    ctx.arc(headR * 0.85, -3.5, 1.3, 0, Math.PI * 2);
    ctx.arc(headR * 0.85, 3.5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Expressive glossy eyes with catchlights (like title_art.jpg)
    const ex = isSister ? 6.5 : 7.5;
    const ey = isSister ? 5.8 : 6.8;
    const er = isSister ? 4.4 : 4.8;
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex, side * ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isSister ? "#0f524c" : "#124222";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(ex + 1.4, side * ey, er * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Glossy catchlight
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex + 2.2, side * ey - 1.3, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sister flower crest
    if (isSister) {
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(-6, -8, 4.5, 0, Math.PI * 2);
      ctx.arc(-2, -11, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(-4, -9, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Net trap overlay
    if (!isSister && state && state.trapped && state.trapped.type === "net") {
      ctx.strokeStyle = "#f1f5f9";
      ctx.lineWidth = 2.6;
      for (let r = -22; r <= 22; r += 11) {
        ctx.beginPath();
        ctx.moveTo(hx - 24, hy + r);
        ctx.lineTo(hx + 24, hy + r - 8);
        ctx.moveTo(hx + r, hy - 24);
        ctx.lineTo(hx + r - 8, hy + 24);
        ctx.stroke();
      }
    }

    if (isSister && snake.showHeart) {
      ctx.fillStyle = "#fb7185";
      ctx.font = "bold 20px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("♥", hx, hy - 26 - Math.abs(Math.sin(time * 5)) * 8);
    }

    ctx.restore();
  }

  drawHuman(ctx, h, time) {
    const scale = h.isBoss ? 1.54 : 1.04;
    const isTripped = h.incapacitatedTimer > 0;
    const facingX = Math.cos(h.angle || 0);
    const dirSign = facingX >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(h.x, h.y);

    // Realistic soft contact shadow (wider horizontal shadow when lying tripped)
    ctx.fillStyle = "rgba(10, 22, 10, 0.40)";
    ctx.beginPath();
    if (isTripped) {
      ctx.ellipse(-8 * dirSign * scale, 7 * scale, 24 * scale, 9 * scale, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(4, 14 * scale, 16 * scale, 8 * scale, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.save();
    if (isTripped) {
      // Lay the exact same detailed character flat onto their side
      ctx.translate(4 * dirSign * scale, 4 * scale);
      ctx.rotate(-dirSign * 1.44);
    }
    ctx.scale(scale, scale);
    const stride = isTripped ? 0.55 : Math.sin(time * 10 + (h.seed || 0));
    const bob = isTripped ? 0 : Math.abs(stride) * 2.2;

    // Cloak behind hunter / boss
    ctx.fillStyle = h.isBoss ? "#540d0d" : "#2f4f2f";
    ctx.beginPath();
    ctx.moveTo(-10, -18 - bob);
    ctx.quadraticCurveTo(-16, -2, -14, 11);
    ctx.lineTo(14, 11);
    ctx.quadraticCurveTo(16, -2, 10, -18 - bob);
    ctx.closePath();
    ctx.fill();

    // Articulated Striding Legs & Leather Boots
    for (const [legIdx, side] of [-1, 1].entries()) {
      const legSwing = stride * (legIdx === 0 ? 4.5 : -4.5);
      const lx = side * 4.5;
      // Trousers
      ctx.strokeStyle = h.isBoss ? "#1e293b" : "#3f3226";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(lx, 1 - bob);
      ctx.lineTo(lx + legSwing * 0.3, 8);
      ctx.lineTo(lx + legSwing * 0.5, 13);
      ctx.stroke();
      // Leather Boot
      ctx.fillStyle = "#2b1d12";
      ctx.beginPath();
      ctx.ellipse(lx + legSwing * 0.5 + dirSign * 1.8, 13.5, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Realistic Tapered Torso (Broad shoulders, narrower waist)
    const torsoGrad = ctx.createLinearGradient(-12, -21 - bob, 12, 3 - bob);
    if (h.isBoss) {
      torsoGrad.addColorStop(0, "#64748b");
      torsoGrad.addColorStop(0.5, "#334155");
      torsoGrad.addColorStop(1, "#0f172a");
    } else {
      torsoGrad.addColorStop(0, "#b46936");
      torsoGrad.addColorStop(0.6, "#7c3f1c");
      torsoGrad.addColorStop(1, "#4a240e");
    }
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(-12, -19 - bob);
    ctx.lineTo(12, -19 - bob);
    ctx.lineTo(9, 2 - bob);
    ctx.lineTo(-9, 2 - bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = h.isBoss ? "#0f172a" : "#3a1d0b";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Shirt collar / Leather cross-strap or Boss breastplate ridge
    if (h.isBoss) {
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -18 - bob);
      ctx.lineTo(0, 0 - bob);
      ctx.stroke();
      // Forged iron shoulder pauldrons
      for (const s of [-1, 1]) {
        const pGrad = ctx.createRadialGradient(s * 12 - 2, -18 - bob, 1, s * 12, -16 - bob, 8);
        pGrad.addColorStop(0, "#cbd5e1");
        pGrad.addColorStop(1, "#334155");
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.ellipse(s * 12, -16 - bob, 6.5, 5, s * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    } else {
      // Cream collar & leather satchel strap
      ctx.fillStyle = "#e6dcc8";
      ctx.beginPath();
      ctx.moveTo(-4, -19 - bob);
      ctx.lineTo(0, -13 - bob);
      ctx.lineTo(4, -19 - bob);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#3e2412";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-9, -18 - bob);
      ctx.lineTo(8, 1 - bob);
      ctx.stroke();
    }

    // Belt with metallic buckle
    ctx.fillStyle = "#2b190d";
    ctx.fillRect(-9.5, -2 - bob, 19, 3.8);
    ctx.fillStyle = h.isBoss ? "#facc15" : "#94a3b8";
    ctx.fillRect(-2.5, -2.5 - bob, 5, 4.8);

    // Articulated Arms & Hands (splayed when tripped, reaching when standing/chasing)
    const armAngle = isTripped ? (dirSign > 0 ? -0.45 : Math.PI + 0.45) : (h.angle || 0);
    const reach = isTripped ? 11 : h.grabbing ? 15 : 10;
    for (const [idx, s] of [-1, 1].entries()) {
      const swing = h.grabbing ? 0 : isTripped ? (idx === 0 ? -4 : 4) : stride * (idx === 0 ? -2.5 : 2.5);
      const sx = s * 10.5;
      const sy = -15 - bob;
      const ex = sx + Math.cos(armAngle) * (reach * 0.55);
      const ey = sy + Math.sin(armAngle) * (reach * 0.55) + swing * 0.4;
      const hx = sx + Math.cos(armAngle) * reach;
      const hy = sy + Math.sin(armAngle) * reach + swing;

      // Sleeve
      ctx.strokeStyle = h.isBoss ? "#334155" : "#8f4e27";
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Forearm & hand
      ctx.strokeStyle = h.isBoss ? "#475569" : "#e6b07e";
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      ctx.fillStyle = h.isBoss ? "#1e293b" : "#e6b07e";
      ctx.beginPath();
      ctx.arc(hx, hy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boss Iron Net-Launcher Crossbow
    if (h.isBoss) {
      ctx.save();
      ctx.translate(Math.cos(armAngle) * 11, -12 - bob + Math.sin(armAngle) * 11);
      ctx.rotate(armAngle);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.quadraticCurveTo(10, 0, 4, 9);
      ctx.stroke();
      ctx.fillStyle = "#5c3a21";
      ctx.fillRect(-3, -2, 13, 4);
      ctx.restore();
    }

    // Neck & Realistic Shaded Head
    ctx.fillStyle = "#cfa072";
    ctx.fillRect(-3, -22 - bob, 6, 4);

    const headGrad = ctx.createRadialGradient(-2, -30 - bob, 1.5, 0, -28 - bob, 10);
    headGrad.addColorStop(0, "#f5cba1");
    headGrad.addColorStop(0.7, "#dfa775");
    headGrad.addColorStop(1, "#b57b4e");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, -28.5 - bob, 8.2, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6e4425";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Facial features (eyes, brow, subtle beard/stubble) shifted slightly in facing direction
    const faceShift = dirSign * 1.6;
    if (!h.isBoss) {
      // Rugged hunter stubble/beard
      ctx.fillStyle = "rgba(62, 38, 22, 0.55)";
      ctx.beginPath();
      ctx.arc(faceShift, -25.5 - bob, 6.2, 0.15, Math.PI - 0.15);
      ctx.fill();

      // Eyes (dizzy X eyes when tripped!)
      ctx.fillStyle = "#1e293b";
      if (isTripped) {
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.4;
        for (const ex of [faceShift - 2.6, faceShift + 2.6]) {
          ctx.beginPath();
          ctx.moveTo(ex - 1.3, -30.3 - bob);
          ctx.lineTo(ex + 1.3, -27.7 - bob);
          ctx.moveTo(ex + 1.3, -30.3 - bob);
          ctx.lineTo(ex - 1.3, -27.7 - bob);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(faceShift - 2.6, -29 - bob, 1.15, 0, Math.PI * 2);
        ctx.arc(faceShift + 2.6, -29 - bob, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Weathered Leather Ranger Hat (slightly tilted if tripped)
      ctx.save();
      if (isTripped) {
        ctx.translate(0, -34.5 - bob);
        ctx.rotate(-dirSign * 0.22);
        ctx.translate(0, 34.5 + bob);
      }
      const hatGrad = ctx.createLinearGradient(-12, -41 - bob, 12, -32 - bob);
      hatGrad.addColorStop(0, "#7c4927");
      hatGrad.addColorStop(1, "#452410");
      ctx.fillStyle = hatGrad;
      ctx.beginPath();
      ctx.ellipse(0, -34.5 - bob, 13, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b1608";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-7, -42 - bob, 14, 8, [5, 5, 0, 0]);
      ctx.fill();
      ctx.fillStyle = "#2e1a0c";
      ctx.fillRect(-7, -36.5 - bob, 14, 2);
      ctx.restore();
    } else {
      // Boss Horned Iron Helm with shadowed visor & fierce glowing eyes
      const helmGrad = ctx.createLinearGradient(-10, -40 - bob, 10, -28 - bob);
      helmGrad.addColorStop(0, "#64748b");
      helmGrad.addColorStop(1, "#1e293b");
      ctx.fillStyle = helmGrad;
      ctx.beginPath();
      ctx.arc(0, -30.5 - bob, 10, Math.PI, 0);
      ctx.lineTo(10, -27 - bob);
      ctx.lineTo(-10, -27 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Dark visor slit + glowing eyes (dimmed/amber if tripped)
      ctx.fillStyle = "#090d16";
      ctx.fillRect(-7, -30 - bob, 14, 3.8);
      ctx.fillStyle = isTripped ? "#f59e0b" : "#ef4444";
      ctx.fillRect(faceShift - 4.5, -29.2 - bob, 3, 2);
      ctx.fillRect(faceShift + 1.5, -29.2 - bob, 3, 2);

      // Curved steel horns
      ctx.fillStyle = "#e2e8f0";
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 8, -32 - bob);
        ctx.quadraticCurveTo(s * 16, -37 - bob, s * 14, -44 - bob);
        ctx.quadraticCurveTo(s * 11, -38 - bob, s * 5, -35 - bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    if (h.isBoss && h.windupTimer > 0 && !isTripped) {
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -12, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Dizzy stars & recovery countdown drawn upright above the tripped character
    if (isTripped) {
      for (let i = 0; i < 3; i++) {
        const a = time * 5.5 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 14px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("★", Math.cos(a) * 18 * scale, -18 * scale + Math.sin(a) * 6);
      }

      ctx.fillStyle = "#fef08a";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${h.incapacitatedTimer.toFixed(1)}s`, 0, -30 * scale);
    }

    ctx.restore();
  }

  drawNet(ctx, net, time) {
    ctx.save();
    ctx.translate(net.x, net.y);
    ctx.rotate(time * 7 + net.angle);

    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.beginPath();
    ctx.arc(4, 8, net.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, net.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.8;
    for (let d = -12; d <= 12; d += 8) {
      ctx.beginPath();
      ctx.moveTo(d, -net.radius + 3);
      ctx.lineTo(d, net.radius - 3);
      ctx.moveTo(-net.radius + 3, d);
      ctx.lineTo(net.radius - 3, d);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLashArc(ctx, snake) {
    const progress = 1 - snake.lashTimer / 0.28;
    const alpha = Math.max(0, 1 - progress * 0.85);
    ctx.save();
    ctx.translate(snake.x, snake.y - 4);
    ctx.rotate(snake.angle);

    const arcRadius = 48 + progress * 78;
    ctx.strokeStyle = `rgba(134, 239, 172, ${alpha})`;
    ctx.lineWidth = 14 * (1 - progress * 0.6);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, -1.0, 1.0);
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, arcRadius + 6, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  }

  drawCooldownRing(ctx, snake) {
    const frac = 1 - snake.attackCooldown / 3.0;
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.6)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(snake.x, snake.y + 4, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.restore();
  }

  drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, texts) {
    for (const ft of texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = "bold 15px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#08120c";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  drawGoldenAtmosphere(ctx, w, h) {
    ctx.save();
    // Warm sunlit upper-left glow like title_art.jpg
    const sunGrad = ctx.createRadialGradient(w * 0.14, h * 0.08, 10, w * 0.18, h * 0.12, Math.max(w, h) * 0.65);
    sunGrad.addColorStop(0, "rgba(255, 244, 175, 0.14)");
    sunGrad.addColorStop(0.5, "rgba(255, 235, 140, 0.04)");
    sunGrad.addColorStop(1, "rgba(255, 235, 140, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft edge vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(8, 20, 10, 0.28)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  drawMinimap(state) {
    const mctx = this.miniCtx;
    const mw = this.miniCanvas.width;
    const mh = this.miniCanvas.height;
    const { level, snake, humans, cage } = state;

    const sx = mw / level.worldWidth;
    const sy = mh / level.worldHeight;

    mctx.clearRect(0, 0, mw, mh);
    mctx.fillStyle = "#264d24";
    mctx.fillRect(0, 0, mw, mh);

    mctx.strokeStyle = "#38bdf8";
    mctx.lineCap = "round";
    mctx.lineWidth = 5;
    for (const r of level.rivers) {
      mctx.beginPath();
      mctx.moveTo(r.points[0].x * sx, r.points[0].y * sy);
      for (let i = 1; i < r.points.length; i++) {
        mctx.lineTo(r.points[i].x * sx, r.points[i].y * sy);
      }
      mctx.stroke();
    }

    mctx.fillStyle = "#d97706";
    for (const b of level.bridges) {
      mctx.fillRect(b.x * sx, b.y * sy, Math.max(4, b.w * sx), Math.max(4, b.h * sy));
    }

    mctx.fillStyle = "#64748b";
    for (const bld of level.buildings) {
      mctx.fillRect(bld.x * sx, bld.y * sy, bld.w * sx, bld.h * sy);
    }

    if (level.portal) {
      mctx.fillStyle = "#e879f9";
      mctx.beginPath();
      mctx.arc(level.portal.x * sx, level.portal.y * sy, 5.5, 0, Math.PI * 2);
      mctx.fill();
    }
    if (cage) {
      mctx.fillStyle = "#facc15";
      mctx.fillRect(cage.x * sx - 5, cage.y * sy - 5, 10, 10);
    }

    for (const h of humans) {
      mctx.fillStyle = h.incapacitatedTimer > 0 ? "#94a3b8" : h.isBoss ? "#ef4444" : "#fb923c";
      mctx.beginPath();
      mctx.arc(h.x * sx, h.y * sy, h.isBoss ? 4.5 : 3.2, 0, Math.PI * 2);
      mctx.fill();
    }

    mctx.fillStyle = "#4ade80";
    mctx.beginPath();
    mctx.arc(snake.x * sx, snake.y * sy, 4, 0, Math.PI * 2);
    mctx.fill();
  }
}

window.GameRenderer = GameRenderer;
