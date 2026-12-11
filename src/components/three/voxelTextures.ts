import * as THREE from 'three';
import type { CertificationItem, ProjectItem } from '../../data/portfolioData';

export function createFireflySpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(255, 252, 232, 1)');
    grad.addColorStop(0.35, 'rgba(253, 224, 138, 0.85)');
    grad.addColorStop(0.7, 'rgba(251, 191, 36, 0.25)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function createKioskBillboardTexture(
  project: ProjectItem,
): THREE.CanvasTexture {
  const width = 560;
  const height = 380;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Warm cream stone poster background
    ctx.fillStyle = '#FCF9F2';
    ctx.fillRect(0, 0, width, height);

    // Top pastel accent header band
    ctx.fillStyle = project.accentColor;
    ctx.fillRect(0, 0, width, 16);

    // Subtle soft frame
    ctx.strokeStyle = '#E5DEC9';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 26, width - 24, height - 38);

    // Category text
    ctx.fillStyle = project.accentColor;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`${project.category}  ·  ${project.updatedLabel}`, 34, 72);

    // Project Title
    ctx.fillStyle = '#1E293B';
    ctx.font = '700 30px "Outfit", sans-serif';
    const titleLines = wrapLines(ctx, project.title, width - 68, 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, 34, 118 + i * 36);
    });

    // Subtitle
    const bodyY = 118 + titleLines.length * 36 + 10;
    ctx.fillStyle = '#475569';
    ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
    const descLines = wrapLines(ctx, project.description, width - 68, 3);
    descLines.forEach((line, i) => {
      ctx.fillText(line, 34, bodyY + i * 26);
    });

    // Stack footer
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(34, height - 78);
    ctx.lineTo(width - 34, height - 78);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '500 17px "JetBrains Mono", monospace';
    ctx.fillText(project.techStack.slice(0, 3).join(' · '), 34, height - 42);

    ctx.fillStyle = project.accentColor;
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Step or Click →', width - 34, height - 42);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createCertPlaqueTexture(
  cert: CertificationItem,
): THREE.CanvasTexture {
  const width = 560;
  const height = 400;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Ivory & soft parchment plaque
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#FFFDF7');
    grad.addColorStop(1, '#F5EFE0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = cert.accentColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, width - 28, height - 28);

    ctx.strokeStyle = '#DDD4BE';
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, width - 52, height - 52);

    ctx.fillStyle = cert.accentColor;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`${cert.issuer}  ·  ${cert.date}`, 48, 78);

    ctx.fillStyle = '#1E293B';
    ctx.font = '700 30px "Outfit", sans-serif';
    const lines = wrapLines(ctx, cert.title, width - 96, 3);
    lines.forEach((line, i) => {
      ctx.fillText(line, 48, 142 + i * 40);
    });

    ctx.fillStyle = '#475569';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Awarded to Allah Bukhsh', 48, height - 102);

    ctx.fillStyle = '#64748B';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(cert.serialCode, 48, height - 62);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
