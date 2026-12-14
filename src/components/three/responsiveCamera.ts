export interface ResponsiveCameraMetrics {
  aspect: number;
  baseFov: number;
  distanceScale: number;
  followOffset: [number, number, number];
  overviewCamPos: [number, number, number];
  parkCamPos: [number, number, number];
}

export function getResponsiveCameraMetrics(
  width: number,
  height: number,
): ResponsiveCameraMetrics {
  const safeW = Math.max(320, width || 1280);
  const safeH = Math.max(320, height || 720);
  const aspect = safeW / safeH;

  // Smoothly widen FOV and pull back camera distance on narrower/portrait viewports
  const narrowFactor = Math.max(0, Math.min(1, (1.5 - aspect) / (1.5 - 0.55)));
  const baseFov = Math.round(38 + narrowFactor * 14); // 38 desktop -> 52 mobile portrait
  const portraitBoost = aspect < 0.8 ? 1.35 : 1;
  const distanceScale = (1 + narrowFactor * 0.22) * portraitBoost;
  const verticalBoost = aspect < 0.8 ? 1.18 : 1;

  return {
    aspect,
    baseFov,
    distanceScale,
    followOffset: [
      12.2 * distanceScale,
      10.6 * (1 + narrowFactor * 0.2) * verticalBoost,
      12.2 * distanceScale,
    ],
    overviewCamPos: [
      23.5 * distanceScale,
      29.5 * (1 + narrowFactor * 0.16) * verticalBoost,
      23.5 * distanceScale,
    ],
    parkCamPos: [
      0,
      26 * (1 + narrowFactor * 0.14) * verticalBoost,
      32 * distanceScale,
    ],
  };
}
