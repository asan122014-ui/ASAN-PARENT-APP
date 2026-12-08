import { motion, useReducedMotion } from "framer-motion";
import "./loader.css";

export default function RippleWaveLoader() {
  const reduceMotion = useReducedMotion();

  return (
    <div role="status" className="flex items-center justify-center gap-1">
      <span className="sr-only">Loading</span>
      {Array.from({ length: 7 }, (_, index) => (
        <motion.div
          key={index}
          aria-hidden="true"
          className="asan-loader-mark asan-loader-mark--wave"
          initial={false}
          animate={reduceMotion ? { scaleY: 1, scaleX: 1, translateY: "0%" } : {
            scaleY: [0.5, 1.5, 0.5],
            scaleX: [1, 0.8, 1],
            translateY: ["0%", "-15%", "0%"],
          }}
          transition={reduceMotion ? { duration: 0 } : { duration: 1, repeat: Infinity, ease: "easeInOut", delay: index * 0.1 }}
        />
      ))}
    </div>
  );
}
