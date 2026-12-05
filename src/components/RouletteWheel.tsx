import { useEffect, useMemo, useRef, useState } from 'react';
import {
  WheelOption,
  computeTargetRotation,
  getSliceIndexAtPointer,
} from '../lib/secretSanta';
import { playTick } from '../lib/sound';

interface RouletteWheelProps {
  options: WheelOption[];
  targetSliceIndex: number;
  soundEnabled: boolean;
  hasRevealed: boolean;
  onSpinStart: () => void;
  onSpinEnd: () => void;
}

interface SlicePalette {
  bg: string;
  text: string;
}

const PALETTE: SlicePalette[] = [
  { bg: '#1E4D3E', text: '#FAF6F0' }, // Deep spruce
  { bg: '#D94A38', text: '#FAF6F0' }, // Cranberry coral
  { bg: '#E5A93C', text: '#1C231F' }, // Warm gold
  { bg: '#4E7D6A', text: '#FAF6F0' }, // Forest sage
  { bg: '#C66643', text: '#FAF6F0' }, // Terracotta
  { bg: '#EFE3CE', text: '#1C231F' }, // Cream parchment
];

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function buildWedgePath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
    `A ${radius} ${radius} 0 ${largeArc} 0 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
    'Z',
  ].join(' ');
}

function formatSliceLabel(name: string, totalSlices: number): string {
  const maxLen = totalSlices >= 14 ? 11 : totalSlices >= 9 ? 13 : 16;
  if (name.length <= maxLen) return name;
  return `${name.slice(0, maxLen - 1)}…`;
}

export function RouletteWheel({
  options,
  targetSliceIndex,
  soundEnabled,
  hasRevealed,
  onSpinStart,
  onSpinEnd,
}: RouletteWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [pointerKick, setPointerKick] = useState(false);

  const animFrameRef = useRef<number | null>(null);
  const kickTimeoutRef = useRef<number | null>(null);
  const rotationRef = useRef(0);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
      if (kickTimeoutRef.current !== null) window.clearTimeout(kickTimeoutRef.current);
    };
  }, []);

  const sliceColors = useMemo(() => {
    const count = options.length;
    return options.map((_, i) => {
      let paletteIndex = i % PALETTE.length;
      if (count > 1 && i === count - 1 && paletteIndex === 0) {
        paletteIndex = 2;
      }
      return PALETTE[paletteIndex];
    });
  }, [options]);

  const count = options.length;
  const sliceAngle = 360 / count;
  const center = 210;
  const wheelRadius = 182;

  const fontSize =
    count <= 4 ? 17 : count <= 8 ? 14.5 : count <= 12 ? 12.5 : count <= 18 ? 10.5 : 9;

  const handleSpin = () => {
    if (isSpinning || count === 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const jitter = (Math.random() - 0.5) * 0.36; // within [-0.18, +0.18]
    const extraSpins = prefersReducedMotion ? 1 : 6 + Math.floor(Math.random() * 2);
    const startRotation = rotationRef.current;
    const endRotation = computeTargetRotation(
      startRotation,
      targetSliceIndex,
      count,
      extraSpins,
      jitter,
    );

    const durationMs = prefersReducedMotion ? 650 : 4600;
    let startTime: number | null = null;
    let lastSliceUnderPointer = getSliceIndexAtPointer(startRotation, count);

    setIsSpinning(true);
    onSpinStart();

    const step = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = Math.max(0, now - startTime);
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quartic ease-out for satisfying deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const currentRot = startRotation + (endRotation - startRotation) * eased;

      rotationRef.current = currentRot;
      setRotation(currentRot);

      const currentSlice = getSliceIndexAtPointer(currentRot, count);
      if (currentSlice !== lastSliceUnderPointer) {
        lastSliceUnderPointer = currentSlice;
        playTick(soundEnabledRef.current);
        setPointerKick(true);
        if (kickTimeoutRef.current !== null) {
          window.clearTimeout(kickTimeoutRef.current);
        }
        kickTimeoutRef.current = window.setTimeout(() => {
          setPointerKick(false);
        }, 70);
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        animFrameRef.current = null;
        rotationRef.current = endRotation;
        setRotation(endRotation);
        setPointerKick(false);
        setIsSpinning(false);
        onSpinEnd();
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  const pegs = useMemo(() => {
    const pegCount = Math.max(12, count * 2);
    return Array.from({ length: pegCount }, (_, i) => {
      const angle = (i * 360) / pegCount;
      return polarToCartesian(center, center, 192, angle);
    });
  }, [count]);

  return (
    <div className="wheel-stage">
      <div className="wheel-wrapper">
        {/* Top pointer */}
        <div
          className={`wheel-pointer ${pointerKick ? 'wheel-pointer--kick' : ''}`}
          aria-hidden="true"
        >
          <svg width="36" height="42" viewBox="0 0 36 42">
            <path
              d="M18 40 L4 11 A14 14 0 1 1 32 11 Z"
              fill="#D94A38"
              stroke="#FAF6F0"
              strokeWidth="3"
            />
            <circle cx="18" cy="14" r="5" fill="#F3C15A" />
          </svg>
        </div>

        {/* Spinning SVG Wheel */}
        <svg
          className="wheel-svg"
          viewBox="0 0 420 420"
          role="img"
          aria-label="Roleta de Amigo Secreto"
        >
          {/* Outer decorative ring */}
          <circle
            cx={center}
            cy={center}
            r="202"
            fill="#16382E"
            stroke="#D99B26"
            strokeWidth="4"
          />

          <g transform={`rotate(${rotation.toFixed(3)} ${center} ${center})`}>
            {pegs.map((peg, idx) => (
              <circle
                key={`peg-${idx}`}
                cx={peg.x}
                cy={peg.y}
                r="3.2"
                fill={idx % 2 === 0 ? '#F3C15A' : '#FAF6F0'}
                opacity="0.9"
              />
            ))}

            {count === 1 ? (
              <g>
                <circle
                  cx={center}
                  cy={center}
                  r={wheelRadius}
                  fill={sliceColors[0].bg}
                  stroke="#FAF6F0"
                  strokeWidth="2.5"
                />
                <text
                  x={center}
                  y={center - 82}
                  fill={sliceColors[0].text}
                  fontSize="20"
                  fontWeight="700"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  {formatSliceLabel(options[0].name, 1)}
                </text>
              </g>
            ) : (
              options.map((opt, idx) => {
                const startAngle = idx * sliceAngle;
                const endAngle = (idx + 1) * sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;
                const palette = sliceColors[idx];
                const labelRadius = wheelRadius * 0.63;
                const labelPos = polarToCartesian(center, center, labelRadius, midAngle);
                // Rotate text along slice radius so names fit neatly from hub outward
                const textRot = midAngle - 90;
                const flipText = textRot > 90 && textRot < 270;
                const finalTextRot = flipText ? textRot + 180 : textRot;

                return (
                  <g key={`${opt.originalIndex}-${opt.name}`}>
                    <path
                      d={buildWedgePath(center, center, wheelRadius, startAngle, endAngle)}
                      fill={palette.bg}
                      stroke="#FAF6F0"
                      strokeWidth="2.2"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill={palette.text}
                      fontSize={fontSize}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${finalTextRot} ${labelPos.x} ${labelPos.y})`}
                    >
                      {formatSliceLabel(opt.name, count)}
                    </text>
                  </g>
                );
              })
            )}

            {/* Inner hub ring */}
            <circle
              cx={center}
              cy={center}
              r="42"
              fill="#FAF6F0"
              stroke="#16382E"
              strokeWidth="4"
            />
          </g>
        </svg>

        {/* Center interactive button */}
        <button
          type="button"
          className="wheel-hub-btn"
          onClick={handleSpin}
          disabled={isSpinning}
          aria-label={isSpinning ? 'A girar roleta' : 'Girar roleta'}
        >
          {isSpinning ? '...' : hasRevealed ? '↻' : 'GIRAR'}
        </button>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-lg spin-cta"
        onClick={handleSpin}
        disabled={isSpinning}
      >
        {isSpinning
          ? 'A sortear...'
          : hasRevealed
            ? 'Girar outra vez (mesmo resultado)'
            : 'Girar a Roleta!'}
      </button>
    </div>
  );
}
