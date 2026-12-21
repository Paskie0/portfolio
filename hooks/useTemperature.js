import {useState, useEffect} from "react";
import {getTemperature} from "@/services/weather";
import {withMinLoadingTime} from "@/lib/min-loading";

export const useTemperature = () => {
  const [temperature, setTemperature] = useState(null);
  const [tempLoading, setTempLoading] = useState(true);
  const [tempError, setTempError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    withMinLoadingTime(getTemperature).then((result) => {
      if (cancelled) return;
      if (result.status === "fulfilled") {
        setTemperature(result.value);
      } else {
        setTempError(result.reason?.message || "Failed to load temperature");
      }
      setTempLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return {temperature, tempLoading, tempError};
};
