"use client";

import React, { useEffect, useRef, useState } from "react";
import "./RevealOnScroll.css";

export type RevealDirection = "up" | "down" | "left" | "right" | "zoom";

interface RevealOnScrollProps {
  children: React.ReactNode;
  direction?: RevealDirection;
  delay?: number;
  duration?: number;
  className?: string;
}

export function RevealOnScroll({
  children,
  direction = "up",
  delay = 0,
  duration = 460,
  className = "",
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      const id = window.requestAnimationFrame(() => setIsVisible(true));
      return () => window.cancelAnimationFrame(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -36px 0px",
      }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, []);

  const style = {
    "--fec-reveal-delay": `${delay}ms`,
    "--fec-reveal-duration": `${duration}ms`,
  } as React.CSSProperties;

  return (
    <div
      ref={ref}
      style={style}
      className={`fec-reveal fec-reveal--${direction} ${
        isVisible ? "is-visible" : ""
      } ${className}`.trim()}
    >
      {children}
    </div>
  );
}

interface AnimatedCounterProps {
  value: string;
  duration?: number;
}

export function AnimatedCounter({
  value,
  duration = 1400,
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const parsed = value.match(/^([^0-9]*)(\d+)(.*)$/);
  const initialDisplay = parsed ? `${parsed[1]}0${parsed[3]}` : value;
  const [displayValue, setDisplayValue] = useState<string>(initialDisplay);
  const hasAnimatedRef = useRef<boolean>(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const match = value.match(/^([^0-9]*)(\d+)(.*)$/);
    if (!match) return;

    hasAnimatedRef.current = false;
    const [, prefix, numStr, suffix] = match;
    const target = parseInt(numStr, 10);
    let rafId = 0;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      rafId = window.requestAnimationFrame(() => setDisplayValue(value));
      return () => {
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }

    const startCountUp = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;

      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        const current = Math.round(eased * target);
        setDisplayValue(`${prefix}${current}${suffix}`);

        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(value);
        }
      };

      rafId = window.requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            startCountUp();
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [value, duration]);

  return <span ref={ref}>{displayValue}</span>;
}
