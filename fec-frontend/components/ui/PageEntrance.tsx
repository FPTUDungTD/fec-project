"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import "./PageEntrance.css";

type IntroPhase = "entering" | "exiting" | "done";

interface FlyTarget {
  dx: number;
  dy: number;
  scale: number;
}

const SHUTTER_COLUMNS = [0, 1, 2, 3, 4];
const WORDMARK_LETTERS = ["F", "E", "C"];

export default function PageEntrance({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [introPhase, setIntroPhase] = useState<IntroPhase>("entering");
  const [counter, setCounter] = useState<number>(0);
  const [flyTarget, setFlyTarget] = useState<FlyTarget>({ dx: 0, dy: -220, scale: 0.3 });
  const [isIntroRevealing, setIsIntroRevealing] = useState<boolean>(false);
  const [isRouteEntering, setIsRouteEntering] = useState<boolean>(false);
  const [routeSweepKey, setRouteSweepKey] = useState<number>(0);

  const centerRef = useRef<HTMLDivElement | null>(null);
  const prevPathnameRef = useRef<string | null>(null);
  const introPhaseRef = useRef<IntroPhase>("entering");
  const rafRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  const triggerShutterOpen = useCallback(() => {
    if (introPhaseRef.current !== "entering") return;
    introPhaseRef.current = "exiting";

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    // Measure exact FLIP delta so "FEC - FPTU ENGLISH CLUB" glides into the navbar brand title
    if (typeof document !== "undefined") {
      const target = document.querySelector<HTMLElement>('[data-fec-brand-target="true"]');
      const source = centerRef.current;
      if (target && source) {
        const tRect = target.getBoundingClientRect();
        const sRect = source.getBoundingClientRect();
        if (tRect.width > 0 && sRect.width > 0) {
          const dx = Math.round(tRect.left + tRect.width / 2 - (sRect.left + sRect.width / 2));
          const dy = Math.round(tRect.top + tRect.height / 2 - (sRect.top + sRect.height / 2));
          const scale = Math.max(0.22, Math.min(0.45, Number((tRect.width / sRect.width).toFixed(3))));
          setFlyTarget({ dx, dy, scale });
        }
      }
    }

    setCounter(100);
    setIsIntroRevealing(true);
    setIntroPhase("exiting");

    if (doneTimerRef.current !== null) {
      window.clearTimeout(doneTimerRef.current);
    }
    doneTimerRef.current = window.setTimeout(() => {
      introPhaseRef.current = "done";
      setIntroPhase("done");
    }, 900);

    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
    }
    revealTimerRef.current = window.setTimeout(() => {
      setIsIntroRevealing(false);
    }, 940);
  }, []);

  // Architectural counter + shutter reveal on initial page load
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      const immediateTimer = window.setTimeout(() => {
        introPhaseRef.current = "done";
        setIntroPhase("done");
      }, 0);
      return () => window.clearTimeout(immediateTimer);
    }

    const duration = 900;
    const startTime = performance.now();

    const tick = (now: number) => {
      const t = Math.min((now - startTime) / duration, 1);
      // Realistic studio-style pacing: brisk opening, subtle poise, crisp finish
      const eased =
        t < 0.72
          ? (t / 0.72) * 0.82 * (2 - t / 0.72)
          : 0.82 + ((t - 0.72) / 0.28) * 0.18;
      const nextVal = Math.min(100, Math.round(eased * 100));
      setCounter(nextVal);

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        triggerShutterOpen();
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        triggerShutterOpen();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (doneTimerRef.current !== null) {
        window.clearTimeout(doneTimerRef.current);
      }
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
      }
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [triggerShutterOpen]);

  // Crisp editorial route transition on client-side navigation
  useEffect(() => {
    if (prevPathnameRef.current === null) {
      prevPathnameRef.current = pathname;
      return;
    }

    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (prefersReduced) {
        return;
      }

      const startId = window.requestAnimationFrame(() => {
        setRouteSweepKey((prev) => prev + 1);
        setIsRouteEntering(true);
      });

      const fallbackTimer = window.setTimeout(() => {
        setIsRouteEntering(false);
      }, 420);

      return () => {
        window.cancelAnimationFrame(startId);
        window.clearTimeout(fallbackTimer);
      };
    }
  }, [pathname]);

  const formattedCounter = String(counter).padStart(2, "0");
  const centerFlyStyle = {
    "--fec-fly-x": `${flyTarget.dx}px`,
    "--fec-fly-y": `${flyTarget.dy}px`,
    "--fec-fly-scale": `${flyTarget.scale}`,
  } as React.CSSProperties;

  return (
    <>
      {introPhase !== "done" && (
        <div
          className={`fec-intro-overlay ${
            introPhase === "exiting" ? "is-exiting" : ""
          }`}
          onClick={triggerShutterOpen}
          role="presentation"
          aria-hidden="true"
          suppressHydrationWarning
        >
          {/* 5 Architectural Vertical Shutters */}
          <div className="fec-shutter-grid" suppressHydrationWarning>
            {SHUTTER_COLUMNS.map((colIndex) => (
              <div
                key={colIndex}
                className={`fec-shutter-col fec-shutter-col--${colIndex}`}
                suppressHydrationWarning
              />
            ))}
          </div>

          {/* Crisp Architectural Hairline Frame & Corner Metadata */}
          <div className="fec-intro-chrome">
            <div className="fec-intro-corner fec-intro-corner--tl">
              <span className="fec-corner-dot" />
              <span>FEC — FPT UNIVERSITY</span>
            </div>
            <div className="fec-intro-corner fec-intro-corner--tr">
              <span>HANOI, VN</span>
            </div>
            <div className="fec-intro-corner fec-intro-corner--bl">
              <span>BE NICE</span>
              <span className="fec-corner-sep">/</span>
              <span>BE KIND</span>
              <span className="fec-corner-sep">/</span>
              <span>BE SMART</span>
            </div>
            <div className="fec-intro-corner fec-intro-corner--br">
              <span className="fec-counter-num">{formattedCounter}</span>
              <span className="fec-counter-unit">%</span>
            </div>
          </div>

          {/* Center Sculpted Editorial Typography — Glides into Navbar Brand Title */}
          <div
            ref={centerRef}
            className="fec-intro-center"
            style={centerFlyStyle}
          >
            <div className="fec-wordmark-row">
              {WORDMARK_LETTERS.map((letter, idx) => (
                <span key={letter} className="fec-letter-mask">
                  <span className={`fec-letter fec-letter--${idx}`}>
                    {letter}
                  </span>
                </span>
              ))}
            </div>

            <div className="fec-subtitle-mask">
              <span className="fec-subtitle-text">FPTU ENGLISH CLUB</span>
            </div>
          </div>

          {/* Full-width Surgical Crimson Progress Line */}
          <div className="fec-intro-baseline">
            <div
              className="fec-intro-baseline-fill"
              style={{ transform: `scaleX(${counter / 100})` }}
            />
          </div>
        </div>
      )}

      {routeSweepKey > 0 && (
        <div
          key={routeSweepKey}
          className="fec-route-bar"
          aria-hidden="true"
        />
      )}

      <div
        data-intro-active={introPhase === "entering" ? "true" : "false"}
        data-intro-phase={introPhase}
        className={`fec-page-stage ${
          isIntroRevealing
            ? "is-intro-revealing"
            : isRouteEntering
              ? "is-route-entering"
              : ""
        }`}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) {
            setIsIntroRevealing(false);
            setIsRouteEntering(false);
          }
        }}
      >
        {children}
      </div>
    </>
  );
}
