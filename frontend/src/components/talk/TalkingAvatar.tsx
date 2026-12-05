"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

// Two ways to bring "Lily" to life, picked at runtime:
//
// 1. Video loops — if /avatar/idle.mp4 and /avatar/talking.mp4 exist (short,
//    seamless 9:16 clips generated from /avatar/teacher.png with an
//    image-to-video tool), the idle clip plays while she listens and the
//    talking clip crossfades in while her voice plays.
// 2. Fallback — the still /avatar/teacher.png, with an SVG mouth whose opening
//    follows the live loudness of her voice (getLevel), random blinks, and a
//    gentle breathing / head-sway motion.
//
// The SVG coordinates below are pixel positions in the 720×1280 teacher.png;
// the container keeps the same 9:16 aspect so they line up exactly.

const IMG = "/avatar/teacher.png";
const IDLE_VIDEO = "/avatar/idle.mp4";
const TALK_VIDEO = "/avatar/talking.mp4";

const MOUTH = { cx: 366, cy: 469, rx: 25, maxRy: 11 };
const EYES = [
  { cx: 295, cy: 365 },
  { cx: 425, cy: 365 },
];

let videoCheck: Promise<boolean> | null = null;
function hasVideos(): Promise<boolean> {
  videoCheck ??= Promise.all(
    [IDLE_VIDEO, TALK_VIDEO].map((src) =>
      fetch(src, { method: "HEAD" })
        .then((r) => r.ok && (r.headers.get("content-type") ?? "").startsWith("video"))
        .catch(() => false),
    ),
  ).then((rs) => rs.every(Boolean));
  return videoCheck;
}

export function TalkingAvatar({
  speaking,
  getLevel,
  className = "",
}: {
  speaking: boolean;
  /** Current voice loudness, 0..1 — polled every animation frame. */
  getLevel: () => number;
  className?: string;
}) {
  const [mode, setMode] = useState<"loading" | "video" | "image">("loading");

  useEffect(() => {
    let alive = true;
    hasVideos().then((ok) => alive && setMode(ok ? "video" : "image"));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className={`relative aspect-[9/16] overflow-hidden bg-[#c9c9c9] ${className}`}>
      {mode === "video" ? <VideoAvatar speaking={speaking} /> : <ImageAvatar speaking={speaking} getLevel={getLevel} />}
    </div>
  );
}

function VideoAvatar({ speaking }: { speaking: boolean }) {
  const talkRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = talkRef.current;
    if (!v) return;
    if (speaking) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }
  }, [speaking]);

  const common = "absolute inset-0 h-full w-full object-cover transition-opacity duration-300";
  return (
    <>
      <video src={IDLE_VIDEO} poster={IMG} autoPlay loop muted playsInline className={common} />
      <video
        ref={talkRef}
        src={TALK_VIDEO}
        loop
        muted
        playsInline
        preload="auto"
        className={`${common} ${speaking ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}

function ImageAvatar({ speaking, getLevel }: { speaking: boolean; getLevel: () => number }) {
  const mouthRef = useRef<SVGEllipseElement>(null);
  const teethRef = useRef<SVGEllipseElement>(null);
  const lidsRef = useRef<SVGGElement>(null);

  // Mouth follows the voice loudness, smoothed so it doesn't jitter.
  useEffect(() => {
    let raf = 0;
    let open = 0;
    const tick = () => {
      const target = Math.min(1, getLevel() * 1.6);
      open += (target - open) * (target > open ? 0.55 : 0.3);
      const ry = open < 0.04 ? 0 : 2 + open * (MOUTH.maxRy - 2);
      mouthRef.current?.setAttribute("ry", ry.toFixed(2));
      mouthRef.current?.setAttribute("rx", (MOUTH.rx - open * 4).toFixed(2));
      teethRef.current?.setAttribute("opacity", open > 0.25 ? "1" : "0");
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [getLevel]);

  // Random natural blinks.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const blink = () => {
      lidsRef.current?.setAttribute("opacity", "1");
      setTimeout(() => lidsRef.current?.setAttribute("opacity", "0"), 110);
      timer = setTimeout(blink, 2200 + Math.random() * 3500);
    };
    timer = setTimeout(blink, 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <motion.div
      className="absolute inset-0 origin-bottom"
      animate={
        speaking
          ? { scale: [1, 1.012, 1], rotate: [0, 0.6, -0.4, 0], y: [0, -3, 0] }
          : { scale: [1, 1.008, 1], rotate: 0, y: 0 }
      }
      transition={{ duration: speaking ? 2.4 : 4, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={IMG} alt="Lily" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      <svg viewBox="0 0 720 1280" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="lily-mouth" cx="50%" cy="30%" r="70%">
            <stop offset="0" stopColor="#4a1416" />
            <stop offset="0.6" stopColor="#6e2224" />
            <stop offset="1" stopColor="#b55a50" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="lily-teeth" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff6f0" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff6f0" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lily-lid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e3bba8" />
            <stop offset="0.8" stopColor="#d8ab97" />
            <stop offset="1" stopColor="#3a2420" />
          </linearGradient>
          <filter id="lily-soft">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
        </defs>
        <g filter="url(#lily-soft)">
          <ellipse ref={mouthRef} cx={MOUTH.cx} cy={MOUTH.cy} rx={MOUTH.rx} ry={0} fill="url(#lily-mouth)" />
          <ellipse ref={teethRef} cx={MOUTH.cx} cy={MOUTH.cy - 3.5} rx={16} ry={3} fill="url(#lily-teeth)" opacity={0} />
          <g ref={lidsRef} opacity={0}>
            {EYES.map((e) => (
              <ellipse key={e.cx} cx={e.cx} cy={e.cy} rx={31} ry={21} fill="url(#lily-lid)" />
            ))}
          </g>
        </g>
      </svg>
    </motion.div>
  );
}
