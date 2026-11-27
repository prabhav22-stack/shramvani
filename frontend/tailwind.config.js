/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Tamil"',
          '"Noto Sans Telugu"',
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
      keyframes: {
        micBreathe: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.45" },
          "50%": { transform: "scale(1.16)", opacity: "0.12" },
        },
        voiceWave: {
          "0%, 100%": { transform: "scaleY(0.32)" },
          "50%": { transform: "scaleY(1.15)" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.95)", opacity: "0.65" },
          "75%": { transform: "scale(1.38)", opacity: "0" },
          "100%": { transform: "scale(1.38)", opacity: "0" },
        },
        slideUpSheet: {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        scamPulse: {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(220, 38, 38, 0.35)" },
          "50%": { boxShadow: "0 0 0 8px rgba(220, 38, 38, 0)" },
        },
      },
      animation: {
        micBreathe: "micBreathe 2.4s ease-in-out infinite",
        wave1: "voiceWave 0.68s ease-in-out infinite",
        wave2: "voiceWave 0.52s ease-in-out 0.12s infinite",
        wave3: "voiceWave 0.62s ease-in-out 0.24s infinite",
        wave4: "voiceWave 0.50s ease-in-out 0.18s infinite",
        wave5: "voiceWave 0.66s ease-in-out 0.08s infinite",
        pulseRing: "pulseRing 1.4s cubic-bezier(0.24, 0, 0.38, 1) infinite",
        slideUp: "slideUpSheet 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        scamPulse: "scamPulse 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
