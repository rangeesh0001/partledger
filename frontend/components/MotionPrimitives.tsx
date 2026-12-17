"use client";

import React, { useEffect, useState } from "react";
import { animate } from "framer-motion";

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.75,
};

export const SPRING_SMOOTH = {
  type: "spring" as const,
  stiffness: 280,
  damping: 28,
  mass: 0.9,
};

export const SPRING_BOUNCY = {
  type: "spring" as const,
  stiffness: 340,
  damping: 22,
};

interface AnimatedNumberProps {
  value: number;
  format: (n: number) => string;
  duration?: number;
  className?: string;
}

/** Smoothly animates tabular numbers whenever a KPI loads or scope filters change. */
export function AnimatedNumber({
  value,
  format,
  duration = 0.65,
  className = "",
}: AnimatedNumberProps) {
  const isStatic =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("static") === "1";
  const [display, setDisplay] = useState(isStatic ? value : 0);

  useEffect(() => {
    if (isStatic) {
      setDisplay(value);
      return;
    }
    const controls = animate(display, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration, isStatic]);

  return <span className={className}>{format(display)}</span>;
}
