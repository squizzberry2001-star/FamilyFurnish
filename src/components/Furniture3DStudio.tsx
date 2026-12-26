"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Info,
  Lightbulb,
  Loader2,
  RotateCcw,
  Ruler,
  Save,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { cn } from "@/lib/format";
import { CAMERA_ANGLES, INTERIOR_STYLES, type DesignAdvisoryItem } from "@/lib/ai-3d-meta";
import type { FurnitureType } from "@/types";

export interface Furniture3DProps {
  name: string;
  furnitureType: FurnitureType;
  lengthCm: number;
  heightCm: number;
  depthCm: number;
  materialName: string;
  finishingName: string;
  colorTone: string;
  colorHex: string;
  doors: number;
  drawers: number;
  shelves: number;
  includeLed: boolean;
  includeMirror: boolean;
  addons: string[];
  onRenderSaved?: (renderId: string, previewDataUrl: string) => void;
}

type LightingMood = "studio" | "warm" | "evening";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [207, 166, 121];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
}

// 3D Projection helper
function projectPoint(
  p: Vec3,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  scale: number
): { x: number; y: number; depth: number } {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Rotate around Y (yaw)
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;

  // Rotate around X (pitch)
  const y2 = p.y * cosP - z1 * sinP;
  const z2 = p.y * sinP + z1 * cosP;

  const camDist = 6.2;
  const persp = camDist / Math.max(1.2, camDist - z2 * 0.48);

  return {
    x: cx + x1 * scale * persp,
    y: cy - y2 * scale * persp,
    depth: z2,
  };
}

interface BoxSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  stroke?: string;
  isGlass?: boolean;
  isEmissive?: boolean;
  isMetal?: boolean;
}

function drawFurnitureScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  props: Furniture3DProps,
  yaw: number,
  pitch: number,
  lighting: LightingMood,
  showDimensions: boolean,
  forExport = false
) {
  ctx.clearRect(0, 0, width, height);

  // Studio Background gradient by lighting mood
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  if (lighting === "studio") {
    bg.addColorStop(0, "#F6F3ED");
    bg.addColorStop(0.65, "#EDE7DD");
    bg.addColorStop(1, "#E2D9CC");
  } else if (lighting === "warm") {
    bg.addColorStop(0, "#F5E9DA");
    bg.addColorStop(0.65, "#E8D5BF");
    bg.addColorStop(1, "#D8BEA3");
  } else {
    bg.addColorStop(0, "#1D1917");
    bg.addColorStop(0.65, "#28221E");
    bg.addColorStop(1, "#171412");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural radial studio light glow
  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.32,
    10,
    width * 0.5,
    height * 0.45,
    width * 0.55
  );
  if (lighting === "evening") {
    glow.addColorStop(0, "rgba(255, 204, 130, 0.16)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  } else {
    glow.addColorStop(0, "rgba(255, 255, 255, 0.55)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Normalize physical cm dimensions to balanced 3D world units
  const maxDim = Math.max(props.lengthCm, props.heightCm, props.depthCm, 100);
  const norm = 2.65 / maxDim;
  const W = Math.max(0.45, props.lengthCm * norm);
  const H = Math.max(0.35, props.heightCm * norm);
  const D = Math.max(0.14, props.depthCm * norm);

  const cx = width * 0.5;
  const cy = height * 0.56;
  const scale = Math.min(width, height) * 0.255;

  const proj = (x: number, y: number, z: number) =>
    projectPoint({ x, y, z }, yaw, pitch, cx, cy, scale);

  // Floor architectural grid plane at y = -H/2
  const floorY = -H / 2;
  const gridSpan = Math.max(W, D) * 0.95 + 0.8;
  const steps = 8;
  ctx.save();
  ctx.strokeStyle =
    lighting === "evening" ? "rgba(255,240,220,0.08)" : "rgba(110,90,70,0.12)";
  ctx.lineWidth = 1;
  for (let i = -steps / 2; i <= steps / 2; i++) {
    const t = (i / (steps / 2)) * gridSpan;
    const a1 = proj(-gridSpan, floorY, t);
    const a2 = proj(gridSpan, floorY, t);
    ctx.beginPath();
    ctx.moveTo(a1.x, a1.y);
    ctx.lineTo(a2.x, a2.y);
    ctx.stroke();

    const b1 = proj(t, floorY, -gridSpan);
    const b2 = proj(t, floorY, gridSpan);
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.stroke();
  }
  ctx.restore();

  // Contact soft shadow on floor
  const shadowPts = [
    proj(-W / 2 - 0.1, floorY, -D / 2 - 0.1),
    proj(W / 2 + 0.14, floorY, -D / 2 - 0.1),
    proj(W / 2 + 0.14, floorY, D / 2 + 0.14),
    proj(-W / 2 - 0.1, floorY, D / 2 + 0.14),
  ];
  ctx.save();
  ctx.fillStyle =
    lighting === "evening" ? "rgba(0,0,0,0.52)" : "rgba(42,30,22,0.16)";
  ctx.beginPath();
  shadowPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Build parametric 3D box geometry for the selected furniture type
  const boxes: BoxSpec[] = [];
  const mainCol = props.colorHex || "#CFA679";
  const accentDark = "#332B26";
  const topSlabCol = props.addons.some((a) => a.toLowerCase().includes("granit"))
    ? "#2A2B2D"
    : props.addons.some((a) => a.toLowerCase().includes("solid"))
      ? "#F5F3EF"
      : shadeHex(mainCol, 0.92);

  const plinthH =
    props.furnitureType === "kitchen_upper" || props.furnitureType === "wall_panel"
      ? 0
      : Math.min(0.14, H * 0.11);

  if (props.furnitureType === "table") {
    const topThick = Math.min(0.1, H * 0.1);
    const legW = Math.min(0.1, W * 0.06);
    // Tabletop
    boxes.push({
      x: 0,
      y: H / 2 - topThick / 2,
      z: 0,
      w: W,
      h: topThick,
      d: D,
      color: mainCol,
    });
    // Left pedestal or legs
    if (props.drawers > 0) {
      const pedW = Math.min(W * 0.3, 0.65);
      boxes.push({
        x: W / 2 - pedW / 2 - 0.04,
        y: -topThick / 2,
        z: 0,
        w: pedW,
        h: H - topThick,
        d: D * 0.9,
        color: shadeHex(mainCol, 0.94),
      });
      // Left 2 legs
      boxes.push({
        x: -W / 2 + legW,
        y: -topThick / 2,
        z: -D / 2 + legW,
        w: legW,
        h: H - topThick,
        d: legW,
        color: accentDark,
      });
      boxes.push({
        x: -W / 2 + legW,
        y: -topThick / 2,
        z: D / 2 - legW,
        w: legW,
        h: H - topThick,
        d: legW,
        color: accentDark,
      });
    } else {
      const corners = [
        [-W / 2 + legW, -D / 2 + legW],
        [W / 2 - legW, -D / 2 + legW],
        [-W / 2 + legW, D / 2 - legW],
        [W / 2 - legW, D / 2 - legW],
      ];
      for (const [lx, lz] of corners) {
        boxes.push({
          x: lx,
          y: -topThick / 2,
          z: lz,
          w: legW,
          h: H - topThick,
          d: legW,
          color: accentDark,
        });
      }
    }
  } else if (props.furnitureType === "bed_frame") {
    const baseH = H * 0.32;
    const headThick = Math.min(0.16, D * 0.12);
    // Headboard panel
    boxes.push({
      x: 0,
      y: 0,
      z: -D / 2 + headThick / 2,
      w: W,
      h: H,
      d: headThick,
      color: mainCol,
    });
    // Bed platform frame
    boxes.push({
      x: 0,
      y: floorY + baseH / 2,
      z: headThick / 2,
      w: W * 0.96,
      h: baseH,
      d: D - headThick,
      color: shadeHex(mainCol, 0.93),
    });
    // Mattress silhouette on top
    const matH = baseH * 0.65;
    boxes.push({
      x: 0,
      y: floorY + baseH + matH / 2,
      z: headThick / 2 + 0.02,
      w: W * 0.9,
      h: matH,
      d: (D - headThick) * 0.93,
      color: "#F4F1EA",
      stroke: "#DDD6CB",
    });
    if (props.includeLed) {
      boxes.push({
        x: 0,
        y: H * 0.36,
        z: -D / 2 + headThick + 0.015,
        w: W * 0.9,
        h: 0.025,
        d: 0.02,
        color: "#FFE3A3",
        isEmissive: true,
      });
    }
  } else if (props.furnitureType === "backdrop_tv") {
    const panelD = Math.max(0.08, D * 0.22);
    const credH = H * 0.22;
    // Main wall backdrop panel
    boxes.push({
      x: 0,
      y: 0,
      z: -D / 2 + panelD / 2,
      w: W,
      h: H,
      d: panelD,
      color: mainCol,
    });
    // Center marble/matte screen panel + TV mockup
    boxes.push({
      x: 0,
      y: H * 0.08,
      z: -D / 2 + panelD + 0.025,
      w: W * 0.62,
      h: H * 0.56,
      d: 0.04,
      color: "#F3EFEA",
    });
    boxes.push({
      x: 0,
      y: H * 0.1,
      z: -D / 2 + panelD + 0.06,
      w: W * 0.44,
      h: H * 0.32,
      d: 0.03,
      color: "#1B1B1D",
    });
    // Floating lower TV credenza
    boxes.push({
      x: 0,
      y: floorY + credH * 0.72,
      z: 0.05,
      w: W * 0.94,
      h: credH,
      d: D * 0.78,
      color: shadeHex(mainCol, 0.88),
    });
    if (props.includeLed) {
      boxes.push({
        x: 0,
        y: H * 0.08,
        z: -D / 2 + panelD + 0.008,
        w: W * 0.65,
        h: H * 0.59,
        d: 0.012,
        color: "#FFD98E",
        isEmissive: true,
      });
    }
  } else if (props.furnitureType === "wall_panel") {
    // Architectural vertical wooden slats (kisi-kisi)
    const slatCount = Math.min(18, Math.max(6, Math.round(props.lengthCm / 15)));
    const slatW = (W / slatCount) * 0.58;
    // Backing board
    boxes.push({
      x: 0,
      y: 0,
      z: -D * 0.35,
      w: W,
      h: H,
      d: D * 0.25,
      color: "#2C2825",
    });
    for (let i = 0; i < slatCount; i++) {
      const sx = -W / 2 + ((i + 0.5) * W) / slatCount;
      boxes.push({
        x: sx,
        y: 0,
        z: D * 0.15,
        w: slatW,
        h: H,
        d: D * 0.65,
        color: mainCol,
      });
    }
  } else {
    // Standard cabinetry: Kitchen Lower, Kitchen Upper, Wardrobe, Credenza, Custom
    // Recessed plinth base
    if (plinthH > 0) {
      boxes.push({
        x: 0,
        y: floorY + plinthH / 2,
        z: -0.04,
        w: W * 0.96,
        h: plinthH,
        d: D * 0.88,
        color: accentDark,
      });
    }

    const bodyH = H - plinthH;
    const bodyCenterY = floorY + plinthH + bodyH / 2;

    // Main carcass box
    boxes.push({
      x: 0,
      y: bodyCenterY,
      z: 0,
      w: W,
      h: bodyH,
      d: D,
      color: mainCol,
    });

    // Top Table Slab for kitchen_lower or credenza
    if (props.furnitureType === "kitchen_lower" || props.furnitureType === "credenza") {
      const slabH = Math.min(0.075, H * 0.07);
      boxes.push({
        x: 0,
        y: H / 2 + slabH / 2,
        z: 0.02,
        w: W + 0.04,
        h: slabH,
        d: D + 0.05,
        color: topSlabCol,
      });
    }

    // LED strip under kitchen_upper or inside display
    if (props.includeLed) {
      const ledY =
        props.furnitureType === "kitchen_upper"
          ? floorY + 0.015
          : H / 2 - 0.06;
      boxes.push({
        x: 0,
        y: ledY,
        z: D / 2 - 0.04,
        w: W * 0.92,
        h: 0.025,
        d: 0.03,
        color: "#FFE19C",
        isEmissive: true,
      });
    }
  }

  // Convert all boxes to drawable 3D faces with painter's depth sorting
  interface FacePoly {
    pts: Array<{ x: number; y: number }>;
    depth: number;
    fill: string;
    stroke: string;
    isEmissive?: boolean;
  }

  const faces: FacePoly[] = [];
  const lightBoost = lighting === "evening" ? 0.72 : lighting === "warm" ? 1.03 : 1.0;

  for (const b of boxes) {
    const hw = b.w / 2;
    const hh = b.h / 2;
    const hd = b.d / 2;

    const v = [
      proj(b.x - hw, b.y - hh, b.z - hd), // 0: L B Back
      proj(b.x + hw, b.y - hh, b.z - hd), // 1: R B Back
      proj(b.x + hw, b.y + hh, b.z - hd), // 2: R T Back
      proj(b.x - hw, b.y + hh, b.z - hd), // 3: L T Back
      proj(b.x - hw, b.y - hh, b.z + hd), // 4: L B Front
      proj(b.x + hw, b.y - hh, b.z + hd), // 5: R B Front
      proj(b.x + hw, b.y + hh, b.z + hd), // 6: R T Front
      proj(b.x - hw, b.y + hh, b.z + hd), // 7: L T Front
    ];

    const quads: Array<{ idx: [number, number, number, number]; shade: number }> = [
      { idx: [4, 5, 6, 7], shade: 1.0 * lightBoost }, // Front
      { idx: [1, 0, 3, 2], shade: 0.72 * lightBoost }, // Back
      { idx: [3, 2, 6, 7], shade: 1.14 * lightBoost }, // Top
      { idx: [0, 1, 5, 4], shade: 0.58 * lightBoost }, // Bottom
      { idx: [5, 1, 2, 6], shade: 0.84 * lightBoost }, // Right
      { idx: [0, 4, 7, 3], shade: 0.78 * lightBoost }, // Left
    ];

    for (const q of quads) {
      const pts = q.idx.map((i) => v[i]);
      // Back-face culling in screen coordinates (2D cross product)
      const cross =
        (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y) -
        (pts[1].y - pts[0].y) * (pts[2].x - pts[0].x);
      if (cross >= 0) continue;

      const avgDepth = (pts[0].depth + pts[1].depth + pts[2].depth + pts[3].depth) / 4;
      faces.push({
        pts: pts.map((p) => ({ x: p.x, y: p.y })),
        depth: avgDepth,
        fill: b.isEmissive ? b.color : shadeHex(b.color, q.shade),
        stroke: b.stroke || (b.isEmissive ? "#FFD278" : "rgba(30,22,16,0.22)"),
        isEmissive: b.isEmissive,
      });
    }
  }

  // Sort back-to-front
  faces.sort((a, b) => a.depth - b.depth);

  for (const f of faces) {
    ctx.save();
    if (f.isEmissive) {
      ctx.shadowColor = "#FFC86B";
      ctx.shadowBlur = lighting === "evening" ? 26 : 12;
    }
    ctx.beginPath();
    f.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = f.fill;
    ctx.fill();
    ctx.strokeStyle = f.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Draw Front Facade Joinery Details (Door seams, Drawer lines, Mirror/Glass, Handles) when front face is visible
  const frontVisible = Math.cos(yaw) > -0.15;
  if (
    frontVisible &&
    !["wall_panel", "bed_frame", "table"].includes(props.furnitureType)
  ) {
    const fz = D / 2 + 0.005;
    const bodyBottom = floorY + plinthH;
    const bodyTop = H / 2;
    const bodyH = bodyTop - bodyBottom;

    ctx.save();
    ctx.strokeStyle = "rgba(28, 22, 18, 0.38)";
    ctx.lineWidth = 1.25;

    const totalCols = Math.max(1, props.doors + (props.drawers > 0 ? 1 : 0));
    const drawerCols = props.drawers > 0 ? 1 : 0;
    const doorCols = Math.max(0, totalCols - drawerCols);

    // Draw vertical door divisions & handles
    for (let c = 1; c < totalCols; c++) {
      const x = -W / 2 + (c * W) / totalCols;
      const pTop = proj(x, bodyTop, fz);
      const pBot = proj(x, bodyBottom, fz);
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.stroke();
    }

    // Mirror / Fluted glass panel overlay on center door(s)
    if (props.includeMirror && doorCols >= 1) {
      const mCol = Math.floor(doorCols / 2);
      const xL = -W / 2 + (mCol * W) / totalCols + 0.04;
      const xR = -W / 2 + ((mCol + 1) * W) / totalCols - 0.04;
      const mPts = [
        proj(xL, bodyBottom + 0.05, fz),
        proj(xR, bodyBottom + 0.05, fz),
        proj(xR, bodyTop - 0.05, fz),
        proj(xL, bodyTop - 0.05, fz),
      ];
      const grad = ctx.createLinearGradient(mPts[0].x, mPts[2].y, mPts[2].x, mPts[0].y);
      grad.addColorStop(0, "rgba(225, 238, 245, 0.62)");
      grad.addColorStop(0.5, "rgba(180, 200, 212, 0.35)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0.72)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      mPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(50,50,55,0.45)";
      ctx.stroke();
    }

    // Sleek vertical handles on doors
    ctx.strokeStyle = lighting === "evening" ? "#DFC3A3" : "#2D241E";
    ctx.lineWidth = 2.2;
    for (let c = 0; c < doorCols; c++) {
      const isRight = c % 2 === 0;
      const colLeft = -W / 2 + (c * W) / totalCols;
      const colRight = -W / 2 + ((c + 1) * W) / totalCols;
      const hx = isRight ? colRight - 0.055 : colLeft + 0.055;
      const hyMid = bodyBottom + bodyH * 0.52;
      const hLen = Math.min(0.28, bodyH * 0.22);
      const h1 = proj(hx, hyMid - hLen / 2, fz);
      const h2 = proj(hx, hyMid + hLen / 2, fz);
      ctx.beginPath();
      ctx.moveTo(h1.x, h1.y);
      ctx.lineTo(h2.x, h2.y);
      ctx.stroke();
    }

    // Horizontal drawer seams & pull handles on last column
    if (props.drawers > 0) {
      const colLeft = -W / 2 + (doorCols * W) / totalCols;
      const colRight = W / 2;
      const dCount = Math.min(6, props.drawers);
      ctx.strokeStyle = "rgba(28, 22, 18, 0.38)";
      ctx.lineWidth = 1.25;
      for (let d = 1; d < dCount; d++) {
        const dy = bodyBottom + (d * bodyH) / dCount;
        const p1 = proj(colLeft, dy, fz);
        const p2 = proj(colRight, dy, fz);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.strokeStyle = lighting === "evening" ? "#DFC3A3" : "#2D241E";
      ctx.lineWidth = 2;
      for (let d = 0; d < dCount; d++) {
        const dy = bodyBottom + ((d + 0.5) * bodyH) / dCount;
        const midX = (colLeft + colRight) / 2;
        const p1 = proj(midX - 0.09, dy, fz);
        const p2 = proj(midX + 0.09, dy, fz);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 3D Architectural Dimension Lines & Labels (Panjang × Tinggi × Dalam cm)
  if (showDimensions) {
    const dimColor = lighting === "evening" ? "#E8B78C" : "#7D4724";
    const drawDim = (a: Vec3, b: Vec3, label: string, offsetY = 0) => {
      const pa = proj(a.x, a.y, a.z);
      const pb = proj(b.x, b.y, b.z);
      ctx.save();
      ctx.strokeStyle = dimColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoints
      ctx.fillStyle = dimColor;
      ctx.beginPath();
      ctx.arc(pa.x, pa.y, 3, 0, Math.PI * 2);
      ctx.arc(pb.x, pb.y, 3, 0, Math.PI * 2);
      ctx.fill();

      // Label pill
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2 + offsetY;
      ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = lighting === "evening" ? "rgba(28,23,20,0.88)" : "rgba(255,255,255,0.92)";
      ctx.strokeStyle = dimColor;
      ctx.lineWidth = 1;
      const rx = mx - tw / 2 - 7;
      const ry = my - 10;
      ctx.beginPath();
      ctx.roundRect(rx, ry, tw + 14, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lighting === "evening" ? "#F7EDE5" : "#241D19";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, mx, my);
      ctx.restore();
    };

    // Length (Panjang)
    drawDim(
      { x: -W / 2, y: floorY - 0.14, z: D / 2 + 0.18 },
      { x: W / 2, y: floorY - 0.14, z: D / 2 + 0.18 },
      `P: ${props.lengthCm} cm`,
      12
    );
    // Height (Tinggi)
    drawDim(
      { x: -W / 2 - 0.22, y: floorY, z: D / 2 },
      { x: -W / 2 - 0.22, y: H / 2, z: D / 2 },
      `T: ${props.heightCm} cm`,
      0
    );
    // Depth (Dalam)
    drawDim(
      { x: W / 2 + 0.18, y: floorY - 0.14, z: -D / 2 },
      { x: W / 2 + 0.18, y: floorY - 0.14, z: D / 2 },
      `D: ${props.depthCm} cm`,
      12
    );
  }

  // Architectural Spec Watermark bar when exporting HD PNG
  if (forExport) {
    ctx.save();
    ctx.fillStyle = "rgba(36, 29, 25, 0.9)";
    ctx.fillRect(0, height - 56, width, 56);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(`FamilyFurnish Studio — ${props.name}`, 28, height - 24);
    ctx.fillStyle = "#E8C8A9";
    ctx.font = "500 14px ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `${props.lengthCm}×${props.heightCm}×${props.depthCm} cm  |  ${props.materialName}  |  ${props.colorTone}`,
      width - 28,
      height - 24
    );
    ctx.restore();
  }
}

export function Furniture3DStudio(props: Furniture3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [yaw, setYaw] = useState(-0.56);
  const [pitch, setPitch] = useState(0.28);
  const [lighting, setLighting] = useState<LightingMood>("studio");
  const [showDimensions, setShowDimensions] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);

  // Drag orbit state
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  // AI Photorealistic Render states
  const [viewMode, setViewMode] = useState<"interactive" | "ai">("interactive");
  const [style, setStyle] = useState(INTERIOR_STYLES[0].id);
  const [cameraAngle, setCameraAngle] = useState(CAMERA_ANGLES[0]);
  const [customNotes, setCustomNotes] = useState("");
  const [use3DReference, setUse3DReference] = useState(false);
  const [showCompiledPrompt, setShowCompiledPrompt] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [aiImage, setAiImage] = useState<string | null>(null);
  const [aiEngine, setAiEngine] = useState<string>("");
  const [aiPrompt, setAiPrompt] = useState<string>("");
  const [aiMessage, setAiMessage] = useState<string>("");
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [advisory, setAdvisory] = useState<DesignAdvisoryItem[]>([]);
  const [savingRender, setSavingRender] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  // Auto-rotate animation
  useEffect(() => {
    if (!autoRotate || viewMode !== "interactive") return;
    let frame = 0;
    const tick = () => {
      setYaw((prev) => prev + 0.008);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [autoRotate, viewMode]);

  // Draw Interactive 3D Canvas
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    drawFurnitureScene(ctx, w, h, props, yaw, pitch, lighting, showDimensions, false);
    ctx.restore();
  }, [props, yaw, pitch, lighting, showDimensions]);

  useEffect(() => {
    redraw();
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [redraw]);

  // Live lightweight engineering advisory via pure client calculation mirrors server
  const localAdvisory = useMemo<DesignAdvisoryItem[]>(() => {
    if (advisory.length > 0) return advisory;
    const list: DesignAdvisoryItem[] = [];
    if (props.doors > 0) {
      const dw = props.lengthCm / props.doors;
      if (dw > 62) {
        list.push({
          level: "warning",
          title: `Lebar pintu ${dw.toFixed(0)} cm terlalu lebar`,
          detail: `Ideal 40–55 cm/daun pintu agar engsel tidak turun. Coba set ${Math.ceil(props.lengthCm / 50)} pintu.`,
        });
      }
    }
    if (props.furnitureType === "wardrobe" && props.depthCm < 55) {
      list.push({
        level: "warning",
        title: `Kedalaman lemari (${props.depthCm} cm) sempit untuk hanger`,
        detail: "Standar kedalaman wardrobe dewasa 58–60 cm.",
      });
    }
    if (props.furnitureType === "kitchen_lower" && (props.heightCm < 78 || props.heightCm > 92)) {
      list.push({
        level: "warning",
        title: `Tinggi kitchen bawah (${props.heightCm} cm) non-standar`,
        detail: "Tinggi ergonomis meja dapur umumnya 82–88 cm.",
      });
    }
    if (list.length === 0) {
      list.push({
        level: "ok",
        title: "Proporsi Dimensi Presisi & Siap Produksi",
        detail: `Ukuran ${props.lengthCm}×${props.heightCm}×${props.depthCm} cm proporsional untuk finishing ${props.finishingName}.`,
      });
    }
    return list;
  }, [advisory, props.doors, props.lengthCm, props.depthCm, props.heightCm, props.furnitureType, props.finishingName]);

  // Pointer orbit handlers (Mouse + Touch)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setAutoRotate(false);
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    setYaw((prev) => prev + dx * 0.01);
    setPitch((prev) => Math.max(-0.2, Math.min(0.85, prev + dy * 0.008)));
  };
  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  // Export HD 3D Studio PNG (with architectural spec footer)
  const renderHighResSnapshot = useCallback((): string => {
    const off = document.createElement("canvas");
    off.width = 1440;
    off.height = 900;
    const ctx = off.getContext("2d");
    if (ctx) {
      drawFurnitureScene(ctx, 1440, 900, props, yaw, pitch, lighting, showDimensions, true);
    }
    return off.toDataURL("image/jpeg", 0.9);
  }, [props, yaw, pitch, lighting, showDimensions]);

  // Clean 512x320 label-free 3D massing reference image for multimodal AI (FLUX.2 / Gemini Image)
  const renderClean3DReference = useCallback((): string => {
    const off = document.createElement("canvas");
    off.width = 512;
    off.height = 320;
    const ctx = off.getContext("2d");
    if (ctx) {
      drawFurnitureScene(ctx, 512, 320, props, yaw, pitch, "studio", false, false);
    }
    return off.toDataURL("image/jpeg", 0.85);
  }, [props, yaw, pitch]);

  const handleDownloadCurrent = () => {
    const dataUrl = viewMode === "ai" && aiImage ? aiImage : renderHighResSnapshot();
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `FamilyFurnish-3D-${props.name.replace(/[^a-zA-Z0-9]+/g, "-")}.jpg`;
    a.click();
  };

  // Call AI Photorealistic 3D Generator
  const handleGenerateAI = async () => {
    setGenerating(true);
    setAiMessage("");
    setNeedsApiKey(false);
    setSavedNotice("");
    try {
      const refBase64 = use3DReference ? renderClean3DReference() : undefined;
      const res = await fetch("/api/ai/render-3d", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: props.name,
          furnitureType: props.furnitureType,
          lengthCm: props.lengthCm,
          heightCm: props.heightCm,
          depthCm: props.depthCm,
          materialName: props.materialName,
          finishingName: props.finishingName,
          colorTone: props.colorTone,
          colorHex: props.colorHex,
          doors: props.doors,
          drawers: props.drawers,
          shelves: props.shelves,
          includeLed: props.includeLed,
          includeMirror: props.includeMirror,
          addons: props.addons,
          style,
          cameraAngle,
          customNotes,
          referenceImageBase64: refBase64,
          use3DReference,
        }),
      });
      const data = await res.json();
      if (data.prompt) setAiPrompt(data.prompt);
      if (Array.isArray(data.advisory)) setAdvisory(data.advisory);
      if (data.message) setAiMessage(data.message);
      if (data.needsApiKey) setNeedsApiKey(true);

      if (data.imageDataUrl) {
        setAiImage(data.imageDataUrl);
        setAiEngine(data.modelUsed || data.engine || "AI 3D");
        setViewMode("ai");
      } else {
        const snap = renderHighResSnapshot();
        setAiImage(snap);
        setAiEngine("3D Parametric Studio (Offline)");
        setViewMode("ai");
      }
    } catch {
      setAiMessage("Gagal menghubungi layanan AI. Menggunakan snapshot 3D Studio lokal.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToGallery = async () => {
    setSavingRender(true);
    setSavedNotice("");
    try {
      const imageData = viewMode === "ai" && aiImage ? aiImage : renderHighResSnapshot();
      const res = await fetch("/api/ai/render-3d", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: props.name,
          furniture_type: props.furnitureType,
          dimensions_label: `${props.lengthCm} × ${props.heightCm} × ${props.depthCm} cm`,
          style,
          camera_angle: cameraAngle,
          prompt: aiPrompt,
          engine:
            viewMode === "ai" && aiEngine.toLowerCase().includes("gemini")
              ? "gemini-ai"
              : viewMode === "ai" && aiEngine.toLowerCase().includes("flux")
                ? "cloudflare-flux-ai"
                : "3d-parametric-studio",
          image_data: imageData,
        }),
      });
      const data = await res.json();
      if (res.ok && data.render) {
        setSavedNotice("Render 3D disimpan & siap dilampirkan ke pengajuan!");
        props.onRenderSaved?.(data.render.id, imageData);
      }
    } finally {
      setSavingRender(false);
    }
  };

  return (
    <div className="bg-white border border-[#E6DFD4] rounded-2xl overflow-hidden shadow-xs">
      {/* Studio Header */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#FAF8F4] border-b border-[#E6DFD4] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#241D19] text-[#E8C8A9] flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1E1916] leading-tight">
              AI 3D Furniture Studio
            </h3>
            <p className="text-[11px] text-[#685F57]">
              Geser 360° real-time atau generate foto 3D AI dari ukuran custom Anda
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center bg-[#EFEAE2] p-1 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => setViewMode("interactive")}
            className={cn(
              "px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5",
              viewMode === "interactive"
                ? "bg-white text-[#1E1916] shadow-xs"
                : "text-[#685F57] hover:text-[#1E1916]"
            )}
          >
            <Eye className="w-3.5 h-3.5" />
            3D Interaktif
          </button>
          <button
            type="button"
            onClick={() => setViewMode("ai")}
            className={cn(
              "px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5",
              viewMode === "ai"
                ? "bg-[#9A5B32] text-white shadow-xs"
                : "text-[#685F57] hover:text-[#1E1916]"
            )}
          >
            <Wand2 className="w-3.5 h-3.5" />
            Hasil AI 3D
          </button>
        </div>
      </div>

      {/* Viewport Area */}
      <div className="relative">
        {viewMode === "interactive" ? (
          <div className="relative h-[300px] sm:h-[340px] w-full select-none touch-none">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-full cursor-grab active:cursor-grabbing block"
            />

            {/* Floating Camera & Lighting Controls */}
            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
              {[
                { label: "3/4", y: -0.56, p: 0.28 },
                { label: "Depan", y: 0, p: 0.08 },
                { label: "Kanan", y: 0.65, p: 0.25 },
                { label: "Atas", y: -0.45, p: 0.62 },
              ].map((cam) => (
                <button
                  key={cam.label}
                  type="button"
                  onClick={() => {
                    setAutoRotate(false);
                    setYaw(cam.y);
                    setPitch(cam.p);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/85 hover:bg-white backdrop-blur-xs border border-[#E0D7CA] text-[11px] font-semibold text-[#1E1916] shadow-xs transition cursor-pointer"
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setLighting((l) =>
                    l === "studio" ? "warm" : l === "warm" ? "evening" : "studio"
                  )
                }
                title="Ganti Pencahayaan Ruangan"
                className="p-2 rounded-lg bg-white/85 hover:bg-white backdrop-blur-xs border border-[#E0D7CA] text-[#1E1916] shadow-xs cursor-pointer"
              >
                {lighting === "evening" ? (
                  <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[#9A5B32]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowDimensions((s) => !s)}
                title="Tampilkan / Sembunyikan Garis Ukuran"
                className={cn(
                  "p-2 rounded-lg backdrop-blur-xs border shadow-xs cursor-pointer",
                  showDimensions
                    ? "bg-[#9A5B32] text-white border-[#9A5B32]"
                    : "bg-white/85 text-[#1E1916] border-[#E0D7CA]"
                )}
              >
                <Ruler className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                title="Putar Otomatis 360°"
                className={cn(
                  "p-2 rounded-lg backdrop-blur-xs border shadow-xs cursor-pointer",
                  autoRotate
                    ? "bg-[#241D19] text-white border-[#241D19]"
                    : "bg-white/85 text-[#1E1916] border-[#E0D7CA]"
                )}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bottom spec pill */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
              <div className="px-3 py-1.5 rounded-xl bg-[#241D19]/85 backdrop-blur-xs text-white text-[11px] font-mono tabular-nums flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/40"
                  style={{ backgroundColor: props.colorHex }}
                />
                <span>
                  {props.lengthCm} × {props.heightCm} × {props.depthCm} cm
                </span>
                <span className="hidden sm:inline text-[#D6C5B3]">• {props.colorTone}</span>
              </div>
              <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-white/80 text-[10px] font-medium text-[#5A5149]">
                Drag untuk putar 3D
              </span>
            </div>
          </div>
        ) : (
          <div className="relative min-h-[300px] sm:min-h-[340px] bg-[#1E1916] flex items-center justify-center">
            {generating ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-white gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#9A5B32]/25 border border-[#C68553]/40 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-[#E8B78C] animate-spin" />
                </div>
                <p className="text-sm font-semibold">AI sedang merender visual 3D fotorealistis…</p>
                <p className="text-xs text-[#BFB3A8] max-w-sm">
                  Menyusun proporsi {props.lengthCm}×{props.heightCm}×{props.depthCm} cm, material{" "}
                  {props.materialName}, gaya {style}.
                </p>
              </div>
            ) : aiImage ? (
              <div className="w-full relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={aiImage}
                  alt={`Render 3D ${props.name}`}
                  className="w-full h-[300px] sm:h-[340px] object-cover"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-xs text-[11px] font-semibold text-[#F4DFC8] flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  {aiEngine || "AI 3D Render"}
                </span>
              </div>
            ) : (
              <div className="p-8 text-center text-[#CFC4B8] max-w-md space-y-3">
                <Camera className="w-9 h-9 mx-auto text-[#C68553]" />
                <p className="text-sm font-semibold text-white">
                  Belum ada render foto AI untuk ukuran ini
                </p>
                <p className="text-xs leading-relaxed">
                  Pilih gaya interior di bawah lalu klik <strong>Generate Gambar 3D AI</strong>{" "}
                  untuk menghasilkan visualisasi ruang fotorealistis yang bisa langsung dilampirkan
                  ke penawaran customer.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* AI Generation Controls */}
      <div className="p-4 sm:p-5 space-y-4 border-t border-[#E6DFD4] bg-white">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
              Gaya Ruangan AI
            </label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs font-medium text-[#1E1916] focus:outline-none focus:border-[#9A5B32]"
            >
              {INTERIOR_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57] mb-1">
              Sudut Kamera 3D
            </label>
            <select
              value={cameraAngle}
              onChange={(e) => setCameraAngle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs font-medium text-[#1E1916] focus:outline-none focus:border-[#9A5B32]"
            >
              {CAMERA_ANGLES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
              Instruksi Tambahan AI (Prioritas Utama — Bahasa Indonesia / Inggris)
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5E544C] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={use3DReference}
                onChange={(e) => setUse3DReference(e.target.checked)}
                className="accent-[#9A5B32] rounded"
              />
              <span>Kunci Blok 3D</span>
            </label>
          </div>
          <textarea
            rows={2}
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder="Contoh: buat bentuk huruf L, warna putih doff kombinasi kayu oak, tambah kompor tanam di kiri, sink di kanan dekat jendela besar & tanaman monstera…"
            className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs text-[#1E1916] focus:outline-none focus:border-[#9A5B32]"
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              "bentuk huruf L",
              "pintu kaca fluted dengan LED",
              "kompor tanam di kiri & sink di kanan",
              "dekat jendela besar & tanaman monstera",
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() =>
                  setCustomNotes((prev) =>
                    prev.trim() ? `${prev.trim()}, ${chip}` : chip
                  )
                }
                className="px-2 py-0.5 rounded-lg bg-[#F3EDE5] hover:bg-[#E7DDD0] text-[10px] font-semibold text-[#5E544C] transition cursor-pointer"
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateAI}
            disabled={generating}
            className="flex-1 min-w-[200px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#241D19] to-[#6E3E20] hover:from-[#332924] hover:to-[#844B27] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4 text-[#F4CA9C]" />
            )}
            <span>{generating ? "Merender 3D AI…" : "Generate Gambar 3D AI"}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveToGallery}
            disabled={savingRender}
            className="py-2.5 px-3.5 rounded-xl bg-[#F3EDE5] hover:bg-[#E7DDD0] text-[#1E1916] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#9A5B32]" />
            <span>{savingRender ? "Menyimpan…" : "Lampirkan ke Penawaran"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCurrent}
            className="py-2.5 px-3.5 rounded-xl border border-[#DDD4C7] hover:bg-[#FAF8F4] text-[#1E1916] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh HD</span>
          </button>
        </div>

        {savedNotice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#E9F4F0] border border-[#B8DEC9] text-[#224B3E] text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {aiPrompt && (
          <div className="rounded-xl border border-[#E6DFD4] bg-[#FAF8F4] px-3.5 py-2.5 text-[11px] text-[#5E544C]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowCompiledPrompt((s) => !s)}
                className="font-semibold text-[#1E1916] hover:text-[#9A5B32] cursor-pointer text-left"
              >
                {showCompiledPrompt ? "▼ Sembunyikan" : "▶ Lihat"} Prompt AI Terjemahan (EN) yang Dipakai
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(aiPrompt);
                  setCopiedPrompt(true);
                  setTimeout(() => setCopiedPrompt(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#DDD4C7] font-semibold cursor-pointer shrink-0"
              >
                <Copy className="w-3 h-3" />
                {copiedPrompt ? "Tersalin!" : "Salin"}
              </button>
            </div>
            {showCompiledPrompt && (
              <p className="mt-2 font-mono text-[10px] leading-relaxed text-[#4C443D] break-words">
                {aiPrompt}
              </p>
            )}
          </div>
        )}

        {aiMessage && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#FEF5E7] border border-[#F1D5A7] text-[#7D4E13] text-xs leading-relaxed space-y-1.5">
            <p>{aiMessage}</p>
            {needsApiKey && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Link
                  href="/pengaturan#ai"
                  className="inline-flex items-center gap-1 font-bold text-[#9A5B32] underline"
                >
                  Atur Gemini API Key di Pengaturan →
                </Link>
                {aiPrompt && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(aiPrompt);
                      setCopiedPrompt(true);
                      setTimeout(() => setCopiedPrompt(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/80 border border-[#E5C999] font-semibold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedPrompt ? "Prompt Tersalin!" : "Salin Prompt Arsitektur"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* AI Joinery & Ergonomic Advisory */}
        <div className="pt-2 border-t border-[#F0EAE1] space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#685F57] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#9A5B32]" />
            Analisis AI Konstruksi & Efisiensi Bahan
          </div>
          <div className="space-y-1.5">
            {localAdvisory.map((item, idx) => (
              <div
                key={idx}
                className={cn(
                  "px-3 py-2 rounded-xl text-xs flex items-start gap-2 border",
                  item.level === "warning"
                    ? "bg-amber-50/70 border-amber-200 text-amber-950"
                    : item.level === "tip"
                      ? "bg-sky-50/70 border-sky-200 text-sky-950"
                      : "bg-[#EFF7F3] border-[#CBE5D8] text-[#1F4A3B]"
                )}
              >
                {item.level === "warning" ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                ) : item.level === "tip" ? (
                  <Info className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#265C4B] shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-semibold">{item.title}: </span>
                  <span className="opacity-90">{item.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
