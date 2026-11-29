import React from "react";

interface ShramVaniMarkProps {
  size?: "sm" | "md" | "lg";
  withSunrise?: boolean;
}

/**
 * Handcrafted Bahi-Khata Sunrise & Voice-Rupee Seal:
 * Warm terracotta-vermilion seal with turmeric gold sunrise rays and
 * a clean geometric soundwave forming a rupee/voice curve.
 */
export const ShramVaniMark: React.FC<ShramVaniMarkProps> = ({
  size = "md",
  withSunrise = false,
}) => {
  const dims =
    size === "lg"
      ? "w-16 h-16 rounded-2xl"
      : size === "sm"
      ? "w-8 h-8 rounded-xl"
      : "w-10 h-10 rounded-xl";

  return (
    <div
      className={`${dims} relative bg-gradient-to-br from-[#EC5B31] via-[#D94E28] to-[#B0310F] flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(217,78,40,0.38),inset_0_1px_1px_rgba(255,255,255,0.35)] ring-1 ring-[#E2B55A]/60`}
    >
      {withSunrise && (
        <span className="absolute -inset-2 rounded-3xl bg-[radial-gradient(circle,rgba(252,211,77,0.32)_0%,transparent_70%)] pointer-events-none" />
      )}
      <svg
        viewBox="0 0 32 32"
        className="w-[66%] h-[66%] text-[#FFFDF8] relative"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {withSunrise && (
          <path
            d="M16 2.5V5M8 5.5L9.8 7.3M24 5.5L22.2 7.3"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
        <path
          d="M5.5 13.5V18.5M9.5 10V22"
          stroke="#FCD34D"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M14.5 9.5H23.5M14.5 14H23.5M14.5 14C18.5 14 21.2 15.6 21.2 18.2C21.2 21 18.3 22.5 14.5 22.5L21.5 27"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M26.5 12.5V19.5"
          stroke="#FCD34D"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
