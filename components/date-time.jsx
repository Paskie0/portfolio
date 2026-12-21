"use client";

import { useEffect, useState } from "react";
import { useTemperature } from "@/hooks/useTemperature";

export default function DateTime() {
  const { temperature, tempLoading, tempError } = useTemperature();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timeout;
    const tick = () => {
      const current = new Date();
      setNow(current);
      timeout = setTimeout(
        tick,
        60000 - (current.getSeconds() * 1000 + current.getMilliseconds()),
      );
    };
    tick();
    return () => clearTimeout(timeout);
  }, []);

  return tempLoading ? (
    <span className="shimmer">Geolocating...</span>
  ) : tempError ? (
    <span>No Signal...</span>
  ) : (
    <div className="text-nowrap">
      <span>
        {now.toLocaleTimeString("nl-NL", {
          timeZone: "Europe/Amsterdam",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })}
      </span>
      <span> • </span>
      <span className="group-hover:text-accent-fun"> {temperature}°C</span>
    </div>
  );
}
