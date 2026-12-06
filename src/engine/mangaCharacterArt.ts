import {
  CustomFighterSpec,
  FighterId,
  FighterRuntime,
  ProjectedJoint,
  Vec2,
} from './types';

function norm(x: number, y: number): Vec2 {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

function perp(v: Vec2): Vec2 {
  return { x: -v.y, y: v.x };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function traceClosedSmoothSpline(ctx: CanvasRenderingContext2D, pts: Vec2[]): void {
  const n = pts.length;
  if (n < 3) return;
  const startMidX = (pts[n - 1].x + pts[0].x) * 0.5;
  const startMidY = (pts[n - 1].y + pts[0].y) * 0.5;
  ctx.beginPath();
  ctx.moveTo(startMidX, startMidY);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

export interface FighterVisualProfile {
  isLightTone: boolean;
  shoulderHalfW: number;
  chestHalfW: number;
  waistHalfW: number;
  hipHalfW: number;
  thighHalfW: number;
  kneeHalfW: number;
  shinHalfW: number;
  bootFlareHalfW: number;
  headRadius: number;
  torsoPrimary: string;
  torsoSecondary: string;
  garmentPrimary: string;
  garmentShadow: string;
  accentColor: string;
  trimHighlight: string;
  armBaseFill: string;
  armShadowFill: string;
  handFill: string;
}

export function getFighterVisualProfile(
  id: FighterId,
  appearance = 'classic_washi',
  customSpec?: CustomFighterSpec
): FighterVisualProfile {
  const bulk = id === 'custom' && customSpec ? customSpec.limbBulkScale : 1.0;
  const baseLight =
    id === 'custom' && customSpec
      ? customSpec.inkTone === 'light'
      : id === 'kuroblade' || id === 'onikaze' || id === 'kagero' || id === 'kard' || id === 'sledge';
  const isLightTone = appearance === 'midnight_sumi' ? false : baseLight;

  const isMidnight = appearance === 'midnight_sumi';
  const isScarlet = appearance === 'scarlet_ronin';

  switch (id) {
    case 'kuroblade':
      return {
        isLightTone,
        shoulderHalfW: 10.2,
        chestHalfW: 8.6,
        waistHalfW: 4.3,
        hipHalfW: 6.6,
        thighHalfW: 4.9,
        kneeHalfW: 3.7,
        shinHalfW: 5.9,
        bootFlareHalfW: 9.8,
        headRadius: 13.4,
        torsoPrimary: isMidnight ? '#272426' : '#EFEAE0',
        torsoSecondary: isMidnight ? '#151315' : '#C8C0B0',
        garmentPrimary: isMidnight ? '#121013' : '#181619',
        garmentShadow: '#0D0D0F',
        accentColor: isScarlet ? '#DC2626' : '#C8232C',
        trimHighlight: '#FAF7F0',
        armBaseFill: isMidnight ? '#242124' : '#ECE6DA',
        armShadowFill: '#141214',
        handFill: isMidnight ? '#2E2A2D' : '#E5DEC9',
      };
    case 'grimveil':
      return {
        isLightTone: false,
        shoulderHalfW: 9.4,
        chestHalfW: 7.4,
        waistHalfW: 3.7,
        hipHalfW: 5.6,
        thighHalfW: 3.7,
        kneeHalfW: 2.9,
        shinHalfW: 4.8,
        bootFlareHalfW: 8.6,
        headRadius: 13.0,
        torsoPrimary: '#242125',
        torsoSecondary: '#121013',
        garmentPrimary: '#131115',
        garmentShadow: '#09080A',
        accentColor: isScarlet ? '#C8232C' : '#9333EA',
        trimHighlight: '#E9D5FF',
        armBaseFill: '#1E1B1F',
        armShadowFill: '#0D0D0F',
        handFill: '#D6CFC2',
      };
    case 'onikaze':
      return {
        isLightTone,
        shoulderHalfW: 9.5,
        chestHalfW: 7.8,
        waistHalfW: 4.0,
        hipHalfW: 6.2,
        thighHalfW: 4.4,
        kneeHalfW: 3.4,
        shinHalfW: 5.4,
        bootFlareHalfW: 9.2,
        headRadius: 12.9,
        torsoPrimary: isMidnight ? '#2A2729' : '#F2ECE1',
        torsoSecondary: isMidnight ? '#161416' : '#CFC5B4',
        garmentPrimary: isMidnight ? '#1A181B' : '#EAE2D3',
        garmentShadow: '#3D3732',
        accentColor: '#C8232C',
        trimHighlight: '#FAF7F0',
        armBaseFill: isMidnight ? '#2B282B' : '#EAE3D5',
        armShadowFill: '#1A1718',
        handFill: isMidnight ? '#3A3538' : '#E4DBCA',
      };
    case 'kagero':
      return {
        isLightTone,
        shoulderHalfW: 13.8,
        chestHalfW: 11.4,
        waistHalfW: 7.0,
        hipHalfW: 8.8,
        thighHalfW: 6.0,
        kneeHalfW: 4.7,
        shinHalfW: 6.8,
        bootFlareHalfW: 11.6,
        headRadius: 14.8,
        torsoPrimary: isMidnight ? '#35312E' : '#DDD4C5',
        torsoSecondary: isMidnight ? '#1C1918' : '#A69C8D',
        garmentPrimary: '#181617',
        garmentShadow: '#0D0D0F',
        accentColor: isScarlet ? '#C8232C' : '#D97706',
        trimHighlight: '#FAF7F0',
        armBaseFill: isMidnight ? '#363230' : '#D5CCBC',
        armShadowFill: '#24201E',
        handFill: isMidnight ? '#443E3A' : '#CFC4B2',
      };
    case 'kard':
      return {
        isLightTone,
        shoulderHalfW: 8.6,
        chestHalfW: 6.8,
        waistHalfW: 3.5,
        hipHalfW: 5.4,
        thighHalfW: 3.9,
        kneeHalfW: 3.0,
        shinHalfW: 4.9,
        bootFlareHalfW: 8.8,
        headRadius: 12.6,
        torsoPrimary: isMidnight ? '#262429' : '#FAF7F0',
        torsoSecondary: isMidnight ? '#151317' : '#D6CFC2',
        garmentPrimary: isMidnight ? '#1A181D' : '#FAF7F0',
        garmentShadow: '#181619',
        accentColor: isScarlet ? '#DC2626' : '#C8232C',
        trimHighlight: '#FAF7F0',
        armBaseFill: isMidnight ? '#28252A' : '#F4EFE6',
        armShadowFill: '#1B191C',
        handFill: '#FAF7F0',
      };
    case 'ignis':
      return {
        isLightTone: false,
        shoulderHalfW: 10.6,
        chestHalfW: 8.8,
        waistHalfW: 4.4,
        hipHalfW: 6.3,
        thighHalfW: 4.6,
        kneeHalfW: 3.6,
        shinHalfW: 6.6,
        bootFlareHalfW: 11.8,
        headRadius: 13.0,
        torsoPrimary: isMidnight ? '#292423' : '#2C2624',
        torsoSecondary: '#141110',
        garmentPrimary: '#1A1615',
        garmentShadow: '#0D0D0F',
        accentColor: isScarlet ? '#DC2626' : '#F97316',
        trimHighlight: '#FDE047',
        armBaseFill: isMidnight ? '#2D2726' : '#D4C8B8',
        armShadowFill: '#231D1B',
        handFill: '#E5D9C8',
      };
    case 'caliber':
      return {
        isLightTone: false,
        shoulderHalfW: 9.4,
        chestHalfW: 7.7,
        waistHalfW: 4.1,
        hipHalfW: 5.9,
        thighHalfW: 4.2,
        kneeHalfW: 3.2,
        shinHalfW: 5.2,
        bootFlareHalfW: 9.2,
        headRadius: 12.9,
        torsoPrimary: '#242730',
        torsoSecondary: '#13151B',
        garmentPrimary: '#171A21',
        garmentShadow: '#0C0E13',
        accentColor: isScarlet ? '#C8232C' : '#3B82F6',
        trimHighlight: '#EFF6FF',
        armBaseFill: '#1E222B',
        armShadowFill: '#0F1117',
        handFill: '#16181F',
      };
    case 'sledge':
      return {
        isLightTone,
        shoulderHalfW: 12.4,
        chestHalfW: 10.4,
        waistHalfW: 6.4,
        hipHalfW: 8.0,
        thighHalfW: 5.6,
        kneeHalfW: 4.5,
        shinHalfW: 6.7,
        bootFlareHalfW: 11.2,
        headRadius: 14.4,
        torsoPrimary: isMidnight ? '#2F2C2A' : '#E5DEC9',
        torsoSecondary: isMidnight ? '#1B1918' : '#B7AE9E',
        garmentPrimary: '#2E2824',
        garmentShadow: '#171412',
        accentColor: isScarlet ? '#C8232C' : '#F59E0B',
        trimHighlight: '#FAF7F0',
        armBaseFill: isMidnight ? '#34302D' : '#DDD4C4',
        armShadowFill: '#2A2521',
        handFill: '#2B2622',
      };
    default:
      return {
        isLightTone,
        shoulderHalfW: 9.4 * bulk,
        chestHalfW: 7.8 * bulk,
        waistHalfW: 4.2 * bulk,
        hipHalfW: 6.0 * bulk,
        thighHalfW: 4.4 * bulk,
        kneeHalfW: 3.5 * bulk,
        shinHalfW: 5.6 * bulk,
        bootFlareHalfW: 9.6 * bulk,
        headRadius: 13.1 * bulk,
        torsoPrimary: isMidnight ? '#272426' : isLightTone ? '#EFEAE0' : '#2C2928',
        torsoSecondary: isMidnight ? '#141214' : isLightTone ? '#B8B0A0' : '#161414',
        garmentPrimary: '#1A181A',
        garmentShadow: '#0D0D0F',
        accentColor: customSpec?.accentColor ?? '#C8232C',
        trimHighlight: '#FAF7F0',
        armBaseFill: isMidnight ? '#292629' : isLightTone ? '#EAE3D5' : '#292626',
        armShadowFill: '#141214',
        handFill: isLightTone ? '#DFD7C6' : '#1B191B',
      };
  }
}

export function drawMangaBodyAndGarments(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  shoulderMid: ProjectedJoint,
  hitFlash: boolean,
  timeSec: number
): void {
  const j = f.joints;
  const id = f.id;
  const appearance = f.cosmetics?.appearance ?? 'classic_washi';
  const prof = getFighterVisualProfile(id, appearance, f.customSpec);
  const { isLightTone } = prof;

  const spineVec = norm(j.pelvis.worldX - shoulderMid.worldX, j.pelvis.worldY - shoulderMid.worldY);
  const latRight: Vec2 = { x: spineVec.y, y: -spineVec.x };

  const frontIsLeft = j.lFoot.worldZ >= j.rFoot.worldZ;
  const frontLegRaw = frontIsLeft
    ? { hip: j.lHip, knee: j.lKnee, foot: j.lFoot }
    : { hip: j.rHip, knee: j.rKnee, foot: j.rFoot };
  const backLegRaw = frontIsLeft
    ? { hip: j.rHip, knee: j.rKnee, foot: j.rFoot }
    : { hip: j.lHip, knee: j.lKnee, foot: j.lFoot };

  const zScale = (z: number) => clamp(1 + z * 0.004, 0.84, 1.16);

  const neckPt: Vec2 = {
    x: shoulderMid.worldX + (j.head.worldX - shoulderMid.worldX) * 0.24,
    y: shoulderMid.worldY + (j.head.worldY - shoulderMid.worldY) * 0.24,
  };
  const chestPt: Vec2 = {
    x: shoulderMid.worldX + (j.pelvis.worldX - shoulderMid.worldX) * 0.28,
    y: shoulderMid.worldY + (j.pelvis.worldY - shoulderMid.worldY) * 0.28,
  };
  const waistPt: Vec2 = {
    x: shoulderMid.worldX + (j.pelvis.worldX - shoulderMid.worldX) * 0.58,
    y: shoulderMid.worldY + (j.pelvis.worldY - shoulderMid.worldY) * 0.58,
  };

  const buildLegGeometry = (leg: { hip: ProjectedJoint; knee: ProjectedJoint; foot: ProjectedJoint }) => {
    const thighDir = norm(leg.knee.worldX - leg.hip.worldX, leg.knee.worldY - leg.hip.worldY);
    const shinDir = norm(leg.foot.worldX - leg.knee.worldX, leg.foot.worldY - leg.knee.worldY);

    const thighRight: Vec2 = { x: thighDir.y, y: -thighDir.x };
    const shinRight: Vec2 = { x: shinDir.y, y: -shinDir.x };

    const kScale = zScale(leg.knee.worldZ);
    const fScale = zScale(leg.foot.worldZ);

    const thighHalf = prof.thighHalfW * kScale;
    const kneeHalf = prof.kneeHalfW * kScale;
    const midShinHalf = prof.shinHalfW * fScale;
    const bootFlareHalf = prof.bootFlareHalfW * fScale;

    const midShinX = leg.knee.worldX + (leg.foot.worldX - leg.knee.worldX) * 0.54;
    const midShinY = leg.knee.worldY + (leg.foot.worldY - leg.knee.worldY) * 0.54;

    return {
      rightThigh: {
        x: (leg.hip.worldX + leg.knee.worldX) * 0.5 + thighRight.x * thighHalf,
        y: (leg.hip.worldY + leg.knee.worldY) * 0.5 + thighRight.y * thighHalf,
      },
      rightKnee: { x: leg.knee.worldX + thighRight.x * kneeHalf, y: leg.knee.worldY + thighRight.y * kneeHalf },
      rightMidShin: { x: midShinX + shinRight.x * midShinHalf, y: midShinY + shinRight.y * midShinHalf },
      rightBoot: {
        x: leg.foot.worldX + shinRight.x * bootFlareHalf + shinDir.x * 1.6,
        y: leg.foot.worldY + shinRight.y * bootFlareHalf + shinDir.y * 1.6,
      },
      soleMid: { x: leg.foot.worldX + shinDir.x * 3.8, y: leg.foot.worldY + shinDir.y * 2.8 },
      leftBoot: {
        x: leg.foot.worldX - shinRight.x * bootFlareHalf + shinDir.x * 1.6,
        y: leg.foot.worldY - shinRight.y * bootFlareHalf + shinDir.y * 1.6,
      },
      leftMidShin: { x: midShinX - shinRight.x * midShinHalf, y: midShinY - shinRight.y * midShinHalf },
      leftKnee: { x: leg.knee.worldX - thighRight.x * kneeHalf, y: leg.knee.worldY - thighRight.y * kneeHalf },
      leftThigh: {
        x: (leg.hip.worldX + leg.knee.worldX) * 0.5 - thighRight.x * thighHalf,
        y: (leg.hip.worldY + leg.knee.worldY) * 0.5 - thighRight.y * thighHalf,
      },
      midShinX,
      midShinY,
      shinOut: shinRight,
      shinDir,
      thighRight,
      hip: leg.hip,
      knee: leg.knee,
      foot: leg.foot,
      thighHalf,
    };
  };

  const frontLeg = buildLegGeometry(frontLegRaw);
  const backLeg = buildLegGeometry(backLegRaw);

  // Scabbard / Back Coat Tails rendered behind torso cleanly
  if (!hitFlash) {
    drawBehindGarmentDetails(ctx, f, shoulderMid, waistPt, prof, timeSec);
  }

  // 1. Background Leg
  const backPerimeter: Vec2[] = [
    { x: j.pelvis.worldX + latRight.x * (prof.hipHalfW * 0.86), y: j.pelvis.worldY + latRight.y * (prof.hipHalfW * 0.86) - 4 },
    backLeg.rightThigh,
    backLeg.rightKnee,
    backLeg.rightMidShin,
    backLeg.rightBoot,
    backLeg.soleMid,
    backLeg.leftBoot,
    backLeg.leftMidShin,
    backLeg.leftKnee,
    backLeg.leftThigh,
    { x: j.pelvis.worldX - latRight.x * (prof.hipHalfW * 0.86), y: j.pelvis.worldY - latRight.y * (prof.hipHalfW * 0.86) - 4 },
  ];

  ctx.save();
  traceClosedSmoothSpline(ctx, backPerimeter);
  if (hitFlash) {
    ctx.fillStyle = '#C8232C';
    ctx.fill();
  } else {
    ctx.save();
    ctx.clip();
    ctx.fillStyle =
      id === 'kuroblade' || id === 'onikaze'
        ? '#1F1D20'
        : id === 'kard'
          ? '#1A181C'
          : isLightTone
            ? '#ACA496'
            : '#131114';
    ctx.fillRect(f.x - 190, f.y - 230, 380, 340);

    // Hakama / Trouser fold lines on back thigh
    ctx.strokeStyle = isLightTone && id !== 'kuroblade' ? 'rgba(13, 13, 15, 0.35)' : 'rgba(244, 239, 230, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(backLeg.hip.worldX, backLeg.hip.worldY);
    ctx.lineTo(backLeg.knee.worldX, backLeg.knee.worldY);
    ctx.stroke();

    drawLegBootCuff(ctx, backLeg, prof, true);
    ctx.restore();

    traceClosedSmoothSpline(ctx, backPerimeter);
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // 2. Seamless Torso + Foreground Leg Hull
  const perimeter: Vec2[] = [
    { x: neckPt.x + latRight.x * 4.5, y: neckPt.y + latRight.y * 4.5 },
    { x: shoulderMid.worldX + latRight.x * prof.shoulderHalfW, y: shoulderMid.worldY + latRight.y * prof.shoulderHalfW },
    { x: chestPt.x + latRight.x * prof.chestHalfW, y: chestPt.y + latRight.y * prof.chestHalfW },
    { x: waistPt.x + latRight.x * prof.waistHalfW, y: waistPt.y + latRight.y * prof.waistHalfW },
    { x: j.pelvis.worldX + latRight.x * prof.hipHalfW, y: j.pelvis.worldY + latRight.y * prof.hipHalfW },
    frontLeg.rightThigh,
    frontLeg.rightKnee,
    frontLeg.rightMidShin,
    frontLeg.rightBoot,
    frontLeg.soleMid,
    frontLeg.leftBoot,
    frontLeg.leftMidShin,
    frontLeg.leftKnee,
    frontLeg.leftThigh,
    { x: j.pelvis.worldX - latRight.x * prof.hipHalfW, y: j.pelvis.worldY - latRight.y * prof.hipHalfW },
    { x: waistPt.x - latRight.x * prof.waistHalfW, y: waistPt.y - latRight.y * prof.waistHalfW },
    { x: chestPt.x - latRight.x * prof.chestHalfW, y: chestPt.y - latRight.y * prof.chestHalfW },
    { x: shoulderMid.worldX - latRight.x * prof.shoulderHalfW, y: shoulderMid.worldY - latRight.y * prof.shoulderHalfW },
    { x: neckPt.x - latRight.x * 4.5, y: neckPt.y - latRight.y * 4.5 },
  ];

  ctx.save();
  traceClosedSmoothSpline(ctx, perimeter);

  if (hitFlash) {
    ctx.fillStyle = '#C8232C';
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.clip();

  // Base Volumetric Torso Shading
  const bodyGrad = ctx.createLinearGradient(
    shoulderMid.worldX + f.facing * 14,
    shoulderMid.worldY,
    j.pelvis.worldX - f.facing * 14,
    j.pelvis.worldY + 28
  );
  bodyGrad.addColorStop(0, prof.torsoPrimary);
  bodyGrad.addColorStop(0.62, prof.torsoSecondary);
  bodyGrad.addColorStop(1, isLightTone ? '#787064' : '#0D0D0F');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(f.x - 190, f.y - 230, 380, 340);

  // Foreground Leg Pants / Hakama styling inside hull clip
  if (id === 'kuroblade' || id === 'kard' || id === 'caliber') {
    ctx.fillStyle = id === 'kard' ? '#17151A' : '#19171B';
    ctx.beginPath();
    ctx.moveTo(j.pelvis.worldX - 30, j.pelvis.worldY - 4);
    ctx.lineTo(j.pelvis.worldX + 30, j.pelvis.worldY - 4);
    ctx.lineTo(frontLeg.rightBoot.x + 28, frontLeg.rightBoot.y + 12);
    ctx.lineTo(frontLeg.leftBoot.x - 28, frontLeg.leftBoot.y + 12);
    ctx.closePath();
    ctx.fill();
  }

  // Fighter-Specific Layered Garments & Anatomical Illustration Details (inside clip)
  drawCharacterGarmentsInsideClip(
    ctx,
    f,
    shoulderMid,
    chestPt,
    waistPt,
    latRight,
    spineVec,
    frontLeg,
    prof,
    appearance
  );

  // Manga Cross-Hatch Shading along Ribcage & Front Thigh
  ctx.strokeStyle = isLightTone ? 'rgba(13, 13, 15, 0.34)' : 'rgba(244, 239, 230, 0.24)';
  ctx.lineWidth = 1.05;
  for (let h = -2; h <= 2; h++) {
    const rx = waistPt.x - f.facing * 3 + h * 1.4;
    const ry = shoulderMid.worldY + 10 + h * 3.4;
    ctx.beginPath();
    ctx.moveTo(rx - 5, ry - 2);
    ctx.lineTo(rx + 4, ry + 3);
    ctx.stroke();
  }
  {
    const tx = (frontLeg.hip.worldX + frontLeg.knee.worldX) * 0.5;
    const ty = (frontLeg.hip.worldY + frontLeg.knee.worldY) * 0.5;
    for (let h = -1; h <= 2; h++) {
      ctx.beginPath();
      ctx.moveTo(tx - 4, ty + h * 3.2 - 1);
      ctx.lineTo(tx + 4, ty + h * 3.2 + 2.5);
      ctx.stroke();
    }
  }

  // Boots / Greaves on Foreground Leg
  drawLegBootCuff(ctx, frontLeg, prof, false);

  // Crisp 2px Paper-White Rim-Light Highlight along camera-facing edge
  ctx.save();
  ctx.translate(-f.facing * 2.1, -1.0);
  traceClosedSmoothSpline(ctx, perimeter);
  ctx.strokeStyle = isLightTone ? 'rgba(255, 252, 245, 0.88)' : 'rgba(244, 239, 230, 0.78)';
  ctx.lineWidth = 2.1;
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end hull clip

  // Tapered G-Pen Outer Contour: thin sunlit edge + bold underside/back-facing ink weight
  traceClosedSmoothSpline(ctx, perimeter);
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  if (f.facing === 1) {
    ctx.rect(f.x - 195, f.y - 235, 197, 350);
  } else {
    ctx.rect(f.x - 2, f.y - 235, 197, 350);
  }
  ctx.clip();
  traceClosedSmoothSpline(ctx, perimeter);
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  // Outer silhouette separation rim
  ctx.save();
  ctx.beginPath();
  if (f.facing === 1) {
    ctx.rect(f.x + 2, f.y - 235, 195, 350);
  } else {
    ctx.rect(f.x - 197, f.y - 235, 195, 350);
  }
  ctx.clip();
  traceClosedSmoothSpline(ctx, perimeter);
  ctx.strokeStyle = isLightTone ? 'rgba(244, 239, 230, 0.44)' : 'rgba(244, 239, 230, 0.65)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // Over-hull Garment Overlays (overlapping collars, haori hems, coattails, rope belts, pauldrons)
  drawOverHullGarmentAccents(ctx, f, shoulderMid, chestPt, waistPt, latRight, frontLeg, prof, timeSec);

  ctx.restore();
}

function drawLegBootCuff(
  ctx: CanvasRenderingContext2D,
  leg: {
    midShinX: number;
    midShinY: number;
    shinOut: Vec2;
    shinDir: Vec2;
    rightBoot: Vec2;
    leftBoot: Vec2;
  },
  prof: FighterVisualProfile,
  isBackLeg: boolean
): void {
  // Flared sumi-ink lower boot
  ctx.fillStyle = '#0D0D0F';
  ctx.beginPath();
  ctx.moveTo(leg.midShinX + leg.shinOut.x * 26, leg.midShinY + leg.shinOut.y * 26);
  ctx.quadraticCurveTo(leg.midShinX, leg.midShinY + 3, leg.midShinX - leg.shinOut.x * 26, leg.midShinY - leg.shinOut.y * 26);
  ctx.lineTo(
    leg.leftBoot.x - leg.shinOut.x * 22 + leg.shinDir.x * 20,
    leg.leftBoot.y - leg.shinOut.y * 22 + leg.shinDir.y * 20
  );
  ctx.lineTo(
    leg.rightBoot.x + leg.shinOut.x * 22 + leg.shinDir.x * 20,
    leg.rightBoot.y + leg.shinOut.y * 22 + leg.shinDir.y * 20
  );
  ctx.closePath();
  ctx.fill();

  // Crisp boot cuff band / shin wrap accent
  if (!isBackLeg) {
    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(leg.midShinX - leg.shinOut.x * 16, leg.midShinY - leg.shinOut.y * 16 + 1);
    ctx.lineTo(leg.midShinX + leg.shinOut.x * 16, leg.midShinY + leg.shinOut.y * 16 + 1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 247, 240, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(leg.midShinX - leg.shinOut.x * 14, leg.midShinY - leg.shinOut.y * 14 - 2.5);
    ctx.lineTo(leg.midShinX + leg.shinOut.x * 14, leg.midShinY + leg.shinOut.y * 14 - 2.5);
    ctx.stroke();
  }
}

function drawBehindGarmentDetails(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  shoulderMid: ProjectedJoint,
  waistPt: Vec2,
  prof: FighterVisualProfile,
  timeSec: number
): void {
  const j = f.joints;
  const flutter = clamp(-f.vx * 1.4, -10, 10) + Math.sin(timeSec * 4.5 + f.slot) * 2.5;

  if (f.id === 'kuroblade') {
    // Lacquered Iaido Scabbard (Saya) slung diagonally across back waist
    ctx.save();
    const sx = waistPt.x - f.facing * 2;
    const sy = waistPt.y + 3;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx + f.facing * 12, sy - 6);
    ctx.quadraticCurveTo(sx - f.facing * 10, sy + 2, sx - f.facing * 32, sy + 14);
    ctx.stroke();

    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx + f.facing * 7, sy - 4);
    ctx.lineTo(sx - f.facing * 4, sy);
    ctx.stroke();
    ctx.restore();
  } else if (f.id === 'grimveil') {
    // Tattered Shinigami Mantle Coattail fluttering behind pelvis
    ctx.save();
    ctx.fillStyle = '#121014';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - f.facing * 5, shoulderMid.worldY + 4);
    ctx.quadraticCurveTo(
      j.pelvis.worldX - f.facing * (18 - flutter * 0.4),
      j.pelvis.worldY + 12,
      j.pelvis.worldX - f.facing * (28 - flutter),
      j.pelvis.worldY + 34
    );
    ctx.lineTo(j.pelvis.worldX - f.facing * (14 - flutter * 0.7), j.pelvis.worldY + 26);
    ctx.lineTo(j.pelvis.worldX - f.facing * (18 - flutter * 0.8), j.pelvis.worldY + 38);
    ctx.lineTo(j.pelvis.worldX + f.facing * 2, j.pelvis.worldY + 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (f.id === 'kard') {
    // Crisp Magician Swallowtail Coattails flaring symmetrically behind hips
    ctx.save();
    ctx.fillStyle = prof.garmentPrimary;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(waistPt.x - f.facing * 4, waistPt.y);
    ctx.quadraticCurveTo(
      j.pelvis.worldX - f.facing * (16 - flutter * 0.5),
      j.pelvis.worldY + 14,
      j.pelvis.worldX - f.facing * (22 - flutter),
      j.pelvis.worldY + 33
    );
    ctx.lineTo(j.pelvis.worldX - f.facing * (7 - flutter * 0.4), j.pelvis.worldY + 24);
    ctx.lineTo(j.pelvis.worldX - f.facing * 2, j.pelvis.worldY + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (f.id === 'caliber') {
    // Sleek Trenchcoat Back Flap & Shoulder Holster Strap
    ctx.save();
    ctx.fillStyle = '#14171F';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(waistPt.x - f.facing * 5, waistPt.y + 1);
    ctx.lineTo(j.pelvis.worldX - f.facing * (24 - flutter * 0.8), j.pelvis.worldY + 32);
    ctx.lineTo(j.pelvis.worldX - f.facing * (6 - flutter * 0.3), j.pelvis.worldY + 27);
    ctx.lineTo(j.pelvis.worldX + f.facing * 2, j.pelvis.worldY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(j.pelvis.worldX - f.facing * (21 - flutter * 0.8), j.pelvis.worldY + 30);
    ctx.lineTo(j.pelvis.worldX - f.facing * (7 - flutter * 0.3), j.pelvis.worldY + 26);
    ctx.stroke();
    ctx.restore();
  }
}

function drawCharacterGarmentsInsideClip(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  shoulderMid: ProjectedJoint,
  chestPt: Vec2,
  waistPt: Vec2,
  latRight: Vec2,
  _spineVec: Vec2,
  _frontLeg: unknown,
  prof: FighterVisualProfile,
  appearance: string
): void {
  const j = f.joints;
  const id = f.id;

  if (id === 'kuroblade') {
    // Open Dark Haori vest flanks + crisp crossed kimono V-lapel + Crimson Obi
    ctx.fillStyle = prof.garmentPrimary;
    ctx.fillRect(shoulderMid.worldX - f.facing * 18, shoulderMid.worldY - 6, 15, 36);
    // Crossed kimono V-collar
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 5, shoulderMid.worldY - 2);
    ctx.lineTo(chestPt.x + f.facing * 2, chestPt.y + 4);
    ctx.lineTo(shoulderMid.worldX + 6, shoulderMid.worldY - 2);
    ctx.stroke();
    // Waist Obi Sash
    ctx.fillStyle = prof.accentColor;
    ctx.fillRect(waistPt.x - 14, waistPt.y - 2.5, 28, 6);
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(waistPt.x - 14, waistPt.y - 2.5, 28, 6);
  } else if (id === 'grimveil') {
    // Bandaged Ribcage X-Wraps & High Reaper Cloak Trim
    ctx.strokeStyle = 'rgba(235, 229, 218, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 8, shoulderMid.worldY + 2);
    ctx.lineTo(waistPt.x + 8, waistPt.y);
    ctx.moveTo(shoulderMid.worldX + 8, shoulderMid.worldY + 2);
    ctx.lineTo(waistPt.x - 8, waistPt.y);
    ctx.stroke();
    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(waistPt.x - 12, waistPt.y + 1);
    ctx.lineTo(waistPt.x + 12, waistPt.y + 1);
    ctx.stroke();
  } else if (id === 'onikaze') {
    // Shrine Lancer Cross-Tunic Collar + Crimson Waist Sash + Pleated Hakama Fold
    ctx.fillStyle = '#0D0D0F';
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 7, shoulderMid.worldY - 3);
    ctx.lineTo(chestPt.x + f.facing * 2, chestPt.y + 5);
    ctx.lineTo(shoulderMid.worldX + 7, shoulderMid.worldY - 3);
    ctx.lineTo(shoulderMid.worldX + 4, shoulderMid.worldY + 2);
    ctx.lineTo(chestPt.x + f.facing * 1, chestPt.y + 1);
    ctx.lineTo(shoulderMid.worldX - 4, shoulderMid.worldY + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = prof.accentColor;
    ctx.fillRect(waistPt.x - 14, waistPt.y - 2.5, 28, 5.5);
  } else if (id === 'kagero') {
    // Muscular Bare Chest Pectoral Linework + Open Shrine Coat Flanks + Scar
    ctx.fillStyle = '#181617';
    ctx.fillRect(shoulderMid.worldX - 20, shoulderMid.worldY - 5, 8, 38);
    ctx.fillRect(shoulderMid.worldX + 11, shoulderMid.worldY - 5, 9, 38);

    // Pectoral & Ribcage Muscle Definition
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(chestPt.x - 7, chestPt.y - 1);
    ctx.quadraticCurveTo(chestPt.x, chestPt.y + 3, chestPt.x + 7, chestPt.y - 1);
    ctx.moveTo(chestPt.x + f.facing * 1, chestPt.y + 2);
    ctx.lineTo(waistPt.x + f.facing * 1, waistPt.y - 2);
    ctx.stroke();

    // Diagonal Chest Battle Scar
    ctx.strokeStyle = '#C8232C';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(chestPt.x - 5, chestPt.y - 4);
    ctx.lineTo(chestPt.x + 6, chestPt.y + 4);
    ctx.stroke();
  } else if (id === 'kard') {
    // Aristocratic Diamond-Checkered Waistcoat V + Crimson Cravat Tie
    ctx.fillStyle = '#17151A';
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 5, shoulderMid.worldY - 2);
    ctx.lineTo(shoulderMid.worldX + 5, shoulderMid.worldY - 2);
    ctx.lineTo(waistPt.x + 4, waistPt.y + 2);
    ctx.lineTo(waistPt.x - 4, waistPt.y + 2);
    ctx.closePath();
    ctx.fill();

    // Crimson tie diamond
    ctx.fillStyle = prof.accentColor;
    ctx.beginPath();
    ctx.moveTo(chestPt.x + f.facing * 1, chestPt.y - 5);
    ctx.lineTo(chestPt.x + f.facing * 4, chestPt.y);
    ctx.lineTo(chestPt.x + f.facing * 1, chestPt.y + 6);
    ctx.lineTo(chestPt.x - f.facing * 2, chestPt.y);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'ignis') {
    // Torn Sleeveless Martial Gi + Athletic Rib/Ab Bandage Wraps + Flame Belt
    ctx.fillStyle = '#DDD2C2';
    ctx.fillRect(chestPt.x - 10, chestPt.y + 1, 20, 12);
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(chestPt.x - 10, chestPt.y + 5);
    ctx.lineTo(chestPt.x + 10, chestPt.y + 7);
    ctx.moveTo(chestPt.x - 10, chestPt.y + 9);
    ctx.lineTo(chestPt.x + 10, chestPt.y + 11);
    ctx.stroke();

    ctx.fillStyle = prof.accentColor;
    ctx.fillRect(waistPt.x - 12, waistPt.y - 2, 24, 4.5);
  } else if (id === 'caliber') {
    // Trenchcoat Lapel + Crossed Azure Holster Harness Straps
    ctx.strokeStyle = '#FAF7F0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 6, shoulderMid.worldY);
    ctx.lineTo(waistPt.x, waistPt.y + 2);
    ctx.lineTo(shoulderMid.worldX + 6, shoulderMid.worldY);
    ctx.stroke();

    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 10, shoulderMid.worldY + 1);
    ctx.lineTo(waistPt.x + 10, waistPt.y + 2);
    ctx.moveTo(waistPt.x - 12, waistPt.y + 1);
    ctx.lineTo(waistPt.x + 12, waistPt.y + 1);
    ctx.stroke();
  } else if (id === 'sledge') {
    // Heavy Leather Blacksmith Apron + Riveted Straps + Utility Belt
    ctx.fillStyle = '#332C26';
    ctx.beginPath();
    ctx.moveTo(chestPt.x - 8, chestPt.y - 2);
    ctx.lineTo(chestPt.x + 8, chestPt.y - 2);
    ctx.lineTo(j.pelvis.worldX + 11, j.pelvis.worldY + 12);
    ctx.lineTo(j.pelvis.worldX - 11, j.pelvis.worldY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = prof.accentColor;
    ctx.fillRect(waistPt.x - 14, waistPt.y - 2, 28, 4.5);
  } else {
    // Custom Fighter Ninja/Ronin Tunic + Obi Belt
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 5, shoulderMid.worldY);
    ctx.lineTo(chestPt.x, chestPt.y + 4);
    ctx.lineTo(shoulderMid.worldX + 5, shoulderMid.worldY);
    ctx.stroke();
    ctx.fillStyle = prof.accentColor;
    ctx.fillRect(waistPt.x - 12, waistPt.y - 2, 24, 4.5);
  }

  if (appearance === 'scarlet_ronin') {
    ctx.strokeStyle = '#C8232C';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(waistPt.x - latRight.x * 13, waistPt.y - 2);
    ctx.lineTo(waistPt.x + latRight.x * 13, waistPt.y + 3);
    ctx.stroke();
  }
}

function drawOverHullGarmentAccents(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  shoulderMid: ProjectedJoint,
  _chestPt: Vec2,
  waistPt: Vec2,
  _latRight: Vec2,
  frontLeg: { knee: ProjectedJoint; foot: ProjectedJoint; midShinX: number; midShinY: number },
  prof: FighterVisualProfile,
  _timeSec: number
): void {
  const id = f.id;

  if (id === 'kagero') {
    // Thick Braided Shimenawa Rope Belt + Paper Shide Zigzag Talismans
    ctx.save();
    ctx.fillStyle = '#0D0D0F';
    ctx.strokeStyle = '#FAF7F0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(waistPt.x, waistPt.y + 2, 13.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White Paper Shide Charms hanging left/right
    for (const side of [-1, 1]) {
      const sx = waistPt.x + side * 8;
      const sy = waistPt.y + 5;
      ctx.fillStyle = '#FAF7F0';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sx - 2, sy);
      ctx.lineTo(sx + 3, sy);
      ctx.lineTo(sx + 5, sy + 6);
      ctx.lineTo(sx + 1, sy + 6);
      ctx.lineTo(sx + 3, sy + 12);
      ctx.lineTo(sx - 2, sy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (id === 'onikaze') {
    // Laminated Sode Shoulder Plate on Lead Shoulder
    ctx.save();
    const sx = shoulderMid.worldX - f.facing * 7;
    const sy = shoulderMid.worldY - 2;
    ctx.fillStyle = '#181619';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx - 7, sy - 4);
    ctx.lineTo(sx + 8, sy - 2);
    ctx.lineTo(sx + 6, sy + 10);
    ctx.lineTo(sx - 8, sy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy + 2);
    ctx.lineTo(sx + 6, sy + 3);
    ctx.stroke();
    ctx.restore();
  } else if (id === 'sledge') {
    // Colossal Riveted Foundry Pauldron on Lead Shoulder
    ctx.save();
    const sx = shoulderMid.worldX - f.facing * 8;
    const sy = shoulderMid.worldY - 2;
    ctx.fillStyle = '#3B3530';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, 11, 7.5, -0.2 * f.facing, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = prof.accentColor;
    ctx.beginPath();
    ctx.arc(sx - 4, sy + 1, 1.8, 0, Math.PI * 2);
    ctx.arc(sx + 4, sy + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (id === 'kuroblade' || id === 'caliber' || id === 'kard') {
    // Crisp Raised Jacket / Trench / Magician Collar wrapping neck
    ctx.save();
    ctx.fillStyle = prof.garmentPrimary;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - 10, shoulderMid.worldY - 1);
    ctx.lineTo(shoulderMid.worldX - 7, shoulderMid.worldY - 9);
    ctx.lineTo(shoulderMid.worldX + 7, shoulderMid.worldY - 9);
    ctx.lineTo(shoulderMid.worldX + 10, shoulderMid.worldY - 1);
    ctx.lineTo(shoulderMid.worldX, shoulderMid.worldY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (id === 'ignis') {
    // Blazing Flame Collar Embers at Ankle Greaves
    ctx.save();
    ctx.fillStyle = prof.accentColor;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(frontLeg.midShinX - 8, frontLeg.midShinY);
    ctx.lineTo(frontLeg.midShinX - 4, frontLeg.midShinY - 10);
    ctx.lineTo(frontLeg.midShinX + 2, frontLeg.midShinY - 4);
    ctx.lineTo(frontLeg.midShinX + 7, frontLeg.midShinY - 11);
    ctx.lineTo(frontLeg.midShinX + 8, frontLeg.midShinY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawMangaArm(
  ctx: CanvasRenderingContext2D,
  shoulder: ProjectedJoint,
  elbow: ProjectedJoint,
  hand: ProjectedJoint,
  shoulderMid: ProjectedJoint,
  id: FighterId,
  hitFlash: boolean,
  isOffHand: boolean,
  facing: 1 | -1,
  isInFront: boolean,
  customSpec?: FighterRuntime['customSpec'],
  appearance?: string
): void {
  const prof = getFighterVisualProfile(id, appearance ?? 'classic_washi', customSpec);
  const { isLightTone } = prof;

  const rootX = isInFront ? shoulder.worldX + (shoulderMid.worldX - shoulder.worldX) * 0.42 : shoulder.worldX;
  const rootY = isInFront ? shoulder.worldY + (shoulderMid.worldY - shoulder.worldY) * 0.42 : shoulder.worldY;

  const uDir = norm(elbow.worldX - rootX, elbow.worldY - rootY);
  const fDir = norm(hand.worldX - elbow.worldX, hand.worldY - elbow.worldY);
  const uPerp = perp(uDir);
  const fPerp = perp(fDir);

  if (uPerp.x * fPerp.x + uPerp.y * fPerp.y < 0) {
    fPerp.x = -fPerp.x;
    fPerp.y = -fPerp.y;
  }

  const avgPerp = norm(uPerp.x + fPerp.x, uPerp.y + fPerp.y);
  const zScale = clamp(1 + hand.worldZ * 0.004, 0.84, 1.16);

  const mult =
    id === 'kagero'
      ? 1.24
      : id === 'sledge'
        ? 1.16
        : id === 'kard'
          ? 0.9
          : id === 'custom' && customSpec
            ? customSpec.limbBulkScale
            : 1.0;

  // Wider kimono sleeve for Kuroblade/Kagero upper arm, sleek tailored sleeve for Kard/Caliber
  const sleeveBoost = id === 'kuroblade' ? 1.15 : 1.0;
  const rShoulder = (isLightTone ? 5.2 : 4.4) * mult * sleeveBoost * zScale;
  const rElbow = (isLightTone ? 4.0 : 3.3) * mult * sleeveBoost * zScale;
  const rWrist = (isLightTone ? 2.7 : 2.2) * mult * zScale;

  const sTop: Vec2 = { x: rootX + uPerp.x * rShoulder, y: rootY + uPerp.y * rShoulder };
  const eTop: Vec2 = { x: elbow.worldX + avgPerp.x * rElbow, y: elbow.worldY + avgPerp.y * rElbow };
  const wTop: Vec2 = { x: hand.worldX + fPerp.x * rWrist, y: hand.worldY + fPerp.y * rWrist };
  const wBot: Vec2 = { x: hand.worldX - fPerp.x * rWrist, y: hand.worldY - fPerp.y * rWrist };
  const eBot: Vec2 = { x: elbow.worldX - avgPerp.x * rElbow, y: elbow.worldY - avgPerp.y * rElbow };
  const sBot: Vec2 = { x: rootX - uPerp.x * rShoulder, y: rootY - uPerp.y * rShoulder };

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(sTop.x, sTop.y);
  ctx.quadraticCurveTo(eTop.x, eTop.y, wTop.x, wTop.y);
  ctx.lineTo(wBot.x, wBot.y);
  ctx.quadraticCurveTo(eBot.x, eBot.y, sBot.x, sBot.y);
  ctx.closePath();

  if (hitFlash) {
    ctx.fillStyle = '#C8232C';
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.fillStyle = prof.armBaseFill;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Forearm Sleeve Cuff / Gauntlet Wrap Details
  if (id === 'kuroblade' || id === 'onikaze' || id === 'ignis' || id === 'sledge' || id === 'grimveil') {
    const midForeX = (elbow.worldX + hand.worldX) * 0.5;
    const midForeY = (elbow.worldY + hand.worldY) * 0.5;
    ctx.fillStyle = id === 'ignis' ? '#F4EFE6' : id === 'sledge' ? '#2E2824' : '#141215';
    ctx.beginPath();
    ctx.moveTo(midForeX - fPerp.x * 12, midForeY - fPerp.y * 12);
    ctx.lineTo(midForeX + fPerp.x * 12, midForeY + fPerp.y * 12);
    ctx.lineTo(hand.worldX + fPerp.x * 12 + fDir.x * 6, hand.worldY + fPerp.y * 12 + fDir.y * 6);
    ctx.lineTo(hand.worldX - fPerp.x * 12 + fDir.x * 6, hand.worldY - fPerp.y * 12 + fDir.y * 6);
    ctx.closePath();
    ctx.fill();

    // Forearm wrap stripe
    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(midForeX - fPerp.x * 7, midForeY - fPerp.y * 7);
    ctx.lineTo(midForeX + fPerp.x * 7, midForeY + fPerp.y * 7);
    ctx.stroke();
  }

  // Underside shadow + deltoid cross-hatching
  ctx.strokeStyle = isLightTone ? 'rgba(13, 13, 15, 0.28)' : 'rgba(244, 239, 230, 0.16)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(sBot.x, sBot.y);
  ctx.quadraticCurveTo(eBot.x, eBot.y, wBot.x, wBot.y);
  ctx.stroke();

  ctx.strokeStyle = isLightTone ? 'rgba(13, 13, 15, 0.34)' : 'rgba(244, 239, 230, 0.24)';
  ctx.lineWidth = 1.0;
  for (let d = 0; d < 3; d++) {
    const hx = rootX + uDir.x * (5 + d * 3.5);
    const hy = rootY + uDir.y * (5 + d * 3.5);
    ctx.beginPath();
    ctx.moveTo(hx - uPerp.x * 3.2, hy - uPerp.y * 3.2);
    ctx.lineTo(hx + uPerp.x * 2.2, hy + uPerp.y * 2.2);
    ctx.stroke();
  }

  // Paper-white Rim Highlight
  ctx.strokeStyle = isLightTone ? 'rgba(255, 253, 248, 0.85)' : 'rgba(244, 239, 230, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(sTop.x, sTop.y);
  ctx.quadraticCurveTo(eTop.x, eTop.y, wTop.x, wTop.y);
  ctx.stroke();
  ctx.restore();

  // Tapered G-Pen Arm Line Weight
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(sTop.x, sTop.y);
  ctx.quadraticCurveTo(eTop.x, eTop.y, wTop.x, wTop.y);
  ctx.stroke();

  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(wBot.x, wBot.y);
  ctx.quadraticCurveTo(eBot.x, eBot.y, sBot.x, sBot.y);
  if (!isInFront) {
    ctx.moveTo(sTop.x, sTop.y);
    ctx.lineTo(sBot.x, sBot.y);
  }
  ctx.stroke();

  // Expressive Manga Hand Construction
  const wristAngle = Math.atan2(hand.worldY - elbow.worldY, hand.worldX - elbow.worldX);
  ctx.translate(hand.worldX, hand.worldY);
  ctx.rotate(wristAngle);

  const openSplayHand = isOffHand && id !== 'grimveil' && id !== 'onikaze' && id !== 'kagero' && id !== 'sledge';
  if (openSplayHand || id === 'kard') {
    ctx.fillStyle = prof.handFill;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(-1, -2.5);
    ctx.lineTo(4.5, -5.2);
    ctx.lineTo(10.5, -4.8);
    ctx.lineTo(5.5, -1.8);
    ctx.lineTo(11.5, -0.2);
    ctx.lineTo(5.5, 1.6);
    ctx.lineTo(9.5, 4.8);
    ctx.lineTo(3.5, 3.6);
    ctx.lineTo(-1, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Solid Weapon-Gripping Fist with thumb fold & knuckle ticks
    ctx.fillStyle = prof.handFill;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-2, -4.0, 8.8, 8.0, 2.6);
    ctx.fill();
    ctx.stroke();

    // Thumb curl & finger crease
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(1.5, -3.5 * facing);
    ctx.lineTo(4.2, 0.2 * facing);
    ctx.moveTo(4.0, -3.2);
    ctx.lineTo(4.0, 3.2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawMangaHeadAndFace(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  shoulderX: number,
  shoulderY: number,
  hitFlash: boolean,
  timeSec: number
): void {
  const j = f.joints;
  const cx = j.head.worldX;
  const cy = j.head.worldY;
  const facing = f.facing;
  const id = f.id;
  const appearance = f.cosmetics?.appearance ?? 'classic_washi';
  const prof = getFighterVisualProfile(id, appearance, f.customSpec);
  const r = prof.headRadius;

  ctx.save();

  if (hitFlash) {
    ctx.fillStyle = '#C8232C';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Neck + Sternocleidomastoid Muscle Line
  ctx.fillStyle = prof.isLightTone ? '#CEC5B5' : '#231F20';
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 4.4, cy + r * 0.5);
  ctx.lineTo(cx + 4.4, cy + r * 0.5);
  ctx.lineTo(shoulderX + 6.5, shoulderY + 2);
  ctx.lineTo(shoulderX - 6.5, shoulderY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const hairWind = clamp(-f.vx * 0.72, -6.5, 6.5) + Math.sin(timeSec * 5.4 + f.slot) * 1.4;

  // Back-of-Head Hair / Ponytail / Plume behind Skull
  drawBackHairLayer(ctx, cx, cy, r, facing, id, prof, hairWind, timeSec);

  // Sculpted Manga Head Contour (cranium + angled jawline + chin instead of generic sphere!)
  const traceHeadContour = () => {
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.85, cy - r * 0.25);
    ctx.quadraticCurveTo(cx - facing * r * 0.95, cy - r * 1.02, cx, cy - r * 1.02);
    ctx.quadraticCurveTo(cx + facing * r * 0.92, cy - r * 0.98, cx + facing * r * 0.96, cy - r * 0.1);
    // Cheekbone & sharp manga chin
    ctx.lineTo(cx + facing * r * 0.88, cy + r * 0.45);
    ctx.lineTo(cx + facing * r * 0.36, cy + r * 0.98);
    ctx.lineTo(cx - facing * r * 0.34, cy + r * 0.84);
    ctx.quadraticCurveTo(cx - facing * r * 0.82, cy + r * 0.5, cx - facing * r * 0.85, cy - r * 0.25);
    ctx.closePath();
  };

  traceHeadContour();
  const faceGrad = ctx.createRadialGradient(cx + facing * 4, cy - 4, r * 0.14, cx - facing * 2, cy + 2, r * 1.15);
  if (id === 'grimveil') {
    faceGrad.addColorStop(0, '#36323B');
    faceGrad.addColorStop(0.55, '#19161D');
    faceGrad.addColorStop(1, '#09080B');
  } else if (prof.isLightTone || id === 'ignis' || id === 'caliber') {
    faceGrad.addColorStop(0, '#FAF6EE');
    faceGrad.addColorStop(0.52, '#E2D8C7');
    faceGrad.addColorStop(0.84, '#9B9082');
    faceGrad.addColorStop(1, '#36312D');
  } else {
    faceGrad.addColorStop(0, '#DFD7C8');
    faceGrad.addColorStop(0.5, '#8B8378');
    faceGrad.addColorStop(0.82, '#2B2826');
    faceGrad.addColorStop(1, '#0D0D0F');
  }
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Back-of-jaw Shadow Hatching clipped inside skull
  ctx.save();
  traceHeadContour();
  ctx.clip();
  ctx.strokeStyle = id === 'grimveil' ? 'rgba(233, 213, 255, 0.2)' : 'rgba(13, 13, 15, 0.4)';
  ctx.lineWidth = 1.05;
  for (let i = -3; i <= 2; i++) {
    const ox = cx - facing * (r * 0.52) + i * 2.1;
    const oy = cy + 3 + Math.abs(i) * 0.8;
    ctx.beginPath();
    ctx.moveTo(ox - 2.5, oy - 3.5);
    ctx.lineTo(ox + 2.5, oy + 3.5);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp G-Pen Jawline & Rim
  traceHeadContour();
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 1.75;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Expressive Manga Facial Features (Eyes, Brows, Nose, Mouth, Masks, Scars)
  drawFacialExpression(ctx, f, cx, cy, r, facing, prof);

  // Foreground Sculpted Hair / Hood / Goggles / Flame Crown / Headband
  drawFrontHairAndHeadgear(ctx, f, cx, cy, r, facing, prof, hairWind, timeSec);

  ctx.restore();
}

function drawBackHairLayer(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  facing: 1 | -1,
  id: FighterId,
  prof: FighterVisualProfile,
  hairWind: number,
  timeSec: number
): void {
  if (id === 'onikaze') {
    // High Wild Lancer Ponytail trailing dynamically
    ctx.save();
    ctx.fillStyle = '#141214';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.72, cy - r * 0.45);
    ctx.quadraticCurveTo(
      cx - facing * (r * 1.75) + hairWind * 0.5,
      cy - r * 0.8,
      cx - facing * (r * 2.25) + hairWind,
      cy - r * 0.05
    );
    ctx.lineTo(cx - facing * (r * 1.55) + hairWind * 0.7, cy + r * 0.15);
    ctx.lineTo(cx - facing * (r * 1.85) + hairWind * 0.8, cy + r * 0.45);
    ctx.quadraticCurveTo(cx - facing * (r * 1.1), cy + r * 0.25, cx - facing * r * 0.68, cy - r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (id === 'kuroblade') {
    // Back spiky ronin collar hair
    ctx.save();
    ctx.fillStyle = '#121013';
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.65, cy - r * 0.4);
    ctx.lineTo(cx - facing * (r * 1.45) + hairWind * 0.4, cy - r * 0.15);
    ctx.lineTo(cx - facing * (r * 1.05) + hairWind * 0.3, cy + r * 0.22);
    ctx.lineTo(cx - facing * (r * 1.35) + hairWind * 0.5, cy + r * 0.45);
    ctx.lineTo(cx - facing * r * 0.55, cy + r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (id === 'caliber') {
    // Spiked Cobalt Flame Crown rising behind head
    const flicker = Math.sin(timeSec * 10.2) * 2.3;
    ctx.save();
    ctx.fillStyle = prof.accentColor;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.5, cy - r * 0.65);
    ctx.lineTo(cx - facing * r * 1.2 + hairWind * 0.5, cy - r * 1.75 + flicker);
    ctx.lineTo(cx - facing * r * 0.35, cy - r * 1.3);
    ctx.lineTo(cx + facing * r * 0.15 + hairWind * 0.3, cy - r * 2.05 - flicker * 0.6);
    ctx.lineTo(cx + facing * r * 0.58, cy - r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawFacialExpression(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  cx: number,
  cy: number,
  r: number,
  facing: 1 | -1,
  prof: FighterVisualProfile
): void {
  const id = f.id;
  const isHurt = f.state === 'HITSTUN' || f.state === 'GUARD_STUN' || f.state === 'KNOCKDOWN';
  const isFierce = f.state.startsWith('ATTACK_') || f.state === 'DASH';
  const isBraced = f.state === 'BLOCK' || f.state === 'PARRY_ACTIVE';

  const eyeX = cx + facing * (r * 0.38);
  const eyeY = cy - r * 0.06;

  // Grimveil Hooded Void + Single Glowing Spectral Eye + Stitched Lower Mask
  if (id === 'grimveil') {
    // Lower face dark cloth mask
    ctx.fillStyle = '#121015';
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.4, cy + r * 0.12);
    ctx.lineTo(cx + facing * r * 0.9, cy + r * 0.06);
    ctx.lineTo(cx + facing * r * 0.36, cy + r * 0.96);
    ctx.lineTo(cx - facing * r * 0.35, cy + r * 0.82);
    ctx.closePath();
    ctx.fill();

    // Glowing violet/white Shinigami slit eye
    ctx.fillStyle = isHurt ? '#FCA5A5' : prof.trimHighlight;
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY - 1, 3.6, isHurt ? 1.1 : 1.9, -0.22 * facing, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = prof.accentColor;
    ctx.beginPath();
    ctx.arc(eyeX + facing * 0.7, eyeY - 1, 1.1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Nose Silhouette Bridge
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx + facing * r * 0.66, cy + r * 0.02);
  ctx.lineTo(cx + facing * r * 0.78, cy + r * 0.25);
  ctx.lineTo(cx + facing * r * 0.6, cy + r * 0.3);
  ctx.stroke();

  // Sharp Manga Eye + Brow
  if (isHurt) {
    // Wincing >< eye
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(eyeX - facing * 3.5, eyeY - 2.2);
    ctx.lineTo(eyeX + facing * 2.2, eyeY);
    ctx.lineTo(eyeX - facing * 3.5, eyeY + 2.2);
    ctx.stroke();
  } else {
    // Sclera & Iris
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(eyeX - facing * 4.2, eyeY - (isFierce ? 1.8 : 1.0));
    ctx.lineTo(eyeX + facing * 3.8, eyeY - 0.5);
    ctx.lineTo(eyeX + facing * 2.2, eyeY + (isFierce ? 1.8 : 2.3));
    ctx.lineTo(eyeX - facing * 3.2, eyeY + 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Colored Iris / Sharp Pupil
    ctx.fillStyle =
      id === 'kuroblade' || id === 'onikaze'
        ? '#991B1B'
        : id === 'ignis'
          ? '#EA580C'
          : id === 'caliber'
            ? '#2563EB'
            : '#0D0D0F';
    ctx.beginPath();
    ctx.arc(eyeX + facing * 0.8, eyeY + 0.4, 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Furrowed Manga Brow Line
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = id === 'kagero' || id === 'sledge' ? 2.4 : 1.85;
    ctx.beginPath();
    ctx.moveTo(eyeX - facing * 4.6, eyeY - (isFierce ? 2.2 : 3.2));
    ctx.lineTo(eyeX + facing * 4.2, eyeY - (isFierce ? 0.5 : 2.1));
    ctx.stroke();
  }

  // Character-Specific Facial Accents (Mask, Scar, Bandana, Stubble)
  if (id === 'kard') {
    // Domino Masquerade Half-Mask
    ctx.fillStyle = '#0D0D0F';
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.25, eyeY - 3.8);
    ctx.lineTo(cx + facing * r * 0.86, eyeY - 2.6);
    ctx.lineTo(cx + facing * r * 0.72, eyeY + 3.2);
    ctx.lineTo(cx - facing * r * 0.1, eyeY + 2.4);
    ctx.closePath();
    ctx.fill();
    // Slit eye glow inside mask
    ctx.fillStyle = '#FAF7F0';
    ctx.beginPath();
    ctx.ellipse(eyeX + facing * 0.5, eyeY, 2.5, 1.15, -0.15 * facing, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'kuroblade') {
    // Diagonal Cheek Scar
    ctx.strokeStyle = '#C8232C';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx + facing * 1.0, cy + 2.2);
    ctx.lineTo(cx + facing * 4.8, cy + 5.8);
    ctx.stroke();
  } else if (id === 'kagero') {
    // Heavy Brow Battle Scar
    ctx.strokeStyle = '#C8232C';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(eyeX - facing * 1.5, eyeY - 5.5);
    ctx.lineTo(eyeX + facing * 2.2, eyeY + 4.5);
    ctx.stroke();
  } else if (id === 'caliber') {
    // Cool Half-Tint Marksman Visor Rim
    ctx.fillStyle = 'rgba(37, 99, 235, 0.36)';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.2;
    ctx.fillRect(eyeX - 4.5, eyeY - 2.2, 9.2, 4.4);
    ctx.strokeRect(eyeX - 4.5, eyeY - 2.2, 9.2, 4.4);
  }

  // Expressive Mouth
  const mx = cx + facing * (r * 0.45);
  const my = cy + r * 0.54;
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 1.45;
  if (isHurt || isFierce) {
    // Battle Shout / Grit Teeth
    ctx.fillStyle = isHurt ? '#7F1D1D' : '#FAF7F0';
    ctx.beginPath();
    ctx.ellipse(mx, my, 3.2, isHurt ? 2.4 : 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isBraced) {
    ctx.beginPath();
    ctx.moveTo(mx - 2.8, my);
    ctx.lineTo(mx + 2.8, my);
    ctx.stroke();
  } else if (id === 'kard' || id === 'ignis') {
    // Confident Smirk
    ctx.beginPath();
    ctx.moveTo(mx - 3.0, my + 0.5);
    ctx.quadraticCurveTo(mx, my + 1.8, mx + facing * 3.4, my - 1.2);
    ctx.stroke();
  } else {
    // Stoic Determined Line
    ctx.beginPath();
    ctx.moveTo(mx - 2.6, my);
    ctx.lineTo(mx + 2.6, my - 0.5);
    ctx.stroke();
  }
}

function drawFrontHairAndHeadgear(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  cx: number,
  cy: number,
  r: number,
  facing: 1 | -1,
  prof: FighterVisualProfile,
  hairWind: number,
  _timeSec: number
): void {
  const id = f.id;
  const appearance = f.cosmetics?.appearance ?? 'classic_washi';

  if (id === 'grimveil') {
    // Deep Pointed Shinigami Reaper Hood casting brow in shadow
    ctx.save();
    ctx.fillStyle = '#141216';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx - facing * (r * 1.18), cy + r * 0.55);
    ctx.quadraticCurveTo(cx - facing * (r * 1.45), cy - r * 0.65, cx - facing * (r * 0.35) + hairWind * 0.35, cy - r * 1.38);
    ctx.quadraticCurveTo(cx + facing * (r * 0.85), cy - r * 1.15, cx + facing * (r * 1.02), cy - r * 0.25);
    ctx.quadraticCurveTo(cx + facing * (r * 0.2), cy - r * 0.42, cx - facing * (r * 0.45), cy + r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + facing * (r * 0.96), cy - r * 0.25);
    ctx.quadraticCurveTo(cx + facing * (r * 0.2), cy - r * 0.42, cx - facing * (r * 0.4), cy + r * 0.42);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.fillStyle = id === 'kard' ? '#1E1B22' : '#121013';
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 1.45;
  ctx.lineJoin = 'round';

  if (id === 'kuroblade') {
    // Layered Ronin Spikes + Sharp Lock over Brow
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.95, cy - r * 0.2);
    ctx.lineTo(cx - facing * r * 1.2 + hairWind * 0.3, cy - r * 0.95);
    ctx.lineTo(cx - facing * r * 0.45, cy - r * 0.9);
    ctx.lineTo(cx - facing * r * 0.1 + hairWind * 0.2, cy - r * 1.42);
    ctx.lineTo(cx + facing * r * 0.42, cy - r * 0.92);
    ctx.lineTo(cx + facing * r * 1.05, cy - r * 0.72);
    ctx.lineTo(cx + facing * r * 0.78, cy - r * 0.2);
    ctx.lineTo(cx + facing * r * 0.35, cy - r * 0.46);
    ctx.lineTo(cx + facing * r * 0.12, cy - r * 0.08); // Hanging brow lock
    ctx.lineTo(cx - facing * r * 0.15, cy - r * 0.48);
    ctx.lineTo(cx - facing * r * 0.58, cy - r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'onikaze') {
    // Sleek Swept Temple Hair + High Topknot + Knotted Hachimaki Headband
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.92, cy - r * 0.25);
    ctx.lineTo(cx - facing * r * 0.85, cy - r * 1.08);
    ctx.lineTo(cx - facing * r * 0.1, cy - r * 1.32);
    ctx.lineTo(cx + facing * r * 0.92, cy - r * 0.78);
    ctx.lineTo(cx + facing * r * 0.58, cy - r * 0.32);
    ctx.lineTo(cx - facing * r * 0.25, cy - r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Knotted Crimson Hachimaki Headband
    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.94, cy - r * 0.36);
    ctx.lineTo(cx + facing * r * 0.96, cy - r * 0.42);
    ctx.stroke();
  } else if (id === 'kagero') {
    // Wild Lion-Mane Crown & Sumo Chonmage Topknot
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.96, cy - r * 0.18);
    ctx.lineTo(cx - facing * r * 1.15, cy - r * 0.95);
    ctx.lineTo(cx - facing * r * 0.45, cy - r * 1.35);
    ctx.lineTo(cx + facing * r * 0.12, cy - r * 1.55); // Topknot bump
    ctx.lineTo(cx + facing * r * 0.52, cy - r * 1.15);
    ctx.lineTo(cx + facing * r * 0.98, cy - r * 0.65);
    ctx.lineTo(cx + facing * r * 0.48, cy - r * 0.42);
    ctx.lineTo(cx - facing * r * 0.45, cy - r * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'kard') {
    // Tousled Aristocratic Bangs + Cheek Side-Lock
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.9, cy - r * 0.12);
    ctx.quadraticCurveTo(cx - facing * r * 0.95, cy - r * 1.28, cx + facing * r * 0.25, cy - r * 1.24);
    ctx.lineTo(cx + facing * r * 1.05, cy - r * 0.52);
    ctx.lineTo(cx + facing * r * 0.45, cy - r * 0.24);
    ctx.lineTo(cx + facing * r * 0.18, cy - r * 0.48);
    ctx.lineTo(cx - facing * r * 0.24, cy + r * 0.14);
    ctx.lineTo(cx - facing * r * 0.55, cy - r * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'ignis') {
    // Towering Flame-Spike Martial Hair + Orange Combat Headband
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.95, cy - r * 0.22);
    ctx.lineTo(cx - facing * r * 1.32, cy - r * 1.1);
    ctx.lineTo(cx - facing * r * 0.58, cy - r * 1.05);
    ctx.lineTo(cx - facing * r * 0.12 + hairWind * 0.25, cy - r * 1.72);
    ctx.lineTo(cx + facing * r * 0.35, cy - r * 1.15);
    ctx.lineTo(cx + facing * r * 0.96, cy - r * 1.28);
    ctx.lineTo(cx + facing * r * 0.85, cy - r * 0.42);
    ctx.lineTo(cx - facing * r * 0.35, cy - r * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = prof.accentColor;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.92, cy - r * 0.42);
    ctx.lineTo(cx + facing * r * 0.92, cy - r * 0.46);
    ctx.stroke();
  } else if (id === 'caliber') {
    // Sleek Swept Marksman Hair framing azure visor
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.92, cy - r * 0.2);
    ctx.lineTo(cx - facing * r * 0.98, cy - r * 1.05);
    ctx.lineTo(cx + facing * r * 0.15, cy - r * 1.18);
    ctx.lineTo(cx + facing * r * 0.98, cy - r * 0.58);
    ctx.lineTo(cx + facing * r * 0.42, cy - r * 0.28);
    ctx.lineTo(cx - facing * r * 0.25, cy - r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'sledge') {
    // Short Rugged Blacksmith Spikes + Brass/Ink Foundry Goggles resting on Forehead
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.92, cy - r * 0.25);
    ctx.lineTo(cx - facing * r * 1.05, cy - r * 1.08);
    ctx.lineTo(cx - facing * r * 0.3, cy - r * 1.28);
    ctx.lineTo(cx + facing * r * 0.45, cy - r * 1.18);
    ctx.lineTo(cx + facing * r * 0.92, cy - r * 0.65);
    ctx.lineTo(cx - facing * r * 0.4, cy - r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Foundry Goggle Band + Lens on Brow
    ctx.fillStyle = '#181617';
    ctx.fillRect(cx - r * 0.85, cy - r * 0.68, r * 1.72, 4.5);
    ctx.fillStyle = prof.accentColor;
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx + facing * (r * 0.46), cy - r * 0.54, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Custom Fighter Spiky Hair + Headband
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.9, cy - r * 0.2);
    ctx.lineTo(cx - facing * r * 1.15, cy - r * 1.05);
    ctx.lineTo(cx - facing * r * 0.2, cy - r * 1.35);
    ctx.lineTo(cx + facing * r * 0.95, cy - r * 0.72);
    ctx.lineTo(cx + facing * r * 0.45, cy - r * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Scarlet Ronin Headband Overlay (when equipped)
  if ((id === 'custom' || appearance === 'scarlet_ronin') && id !== 'onikaze' && id !== 'ignis') {
    ctx.strokeStyle = id === 'custom' && f.customSpec ? f.customSpec.accentColor : '#C8232C';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - facing * r * 0.92, cy - r * 0.36);
    ctx.lineTo(cx + facing * r * 0.94, cy - r * 0.4);
    ctx.stroke();
  }

  // Crisp Hair Rim Highlight
  ctx.strokeStyle = 'rgba(250, 247, 240, 0.52)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, facing === 1 ? -1.4 : Math.PI + 0.3, facing === 1 ? -0.35 : Math.PI + 1.4);
  ctx.stroke();

  ctx.restore();
}
