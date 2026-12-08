import { motion, useReducedMotion } from "framer-motion";
import "./loader.css";

type PulsatingDotsProps = {
  label?: string;
};

const delays = [0, 0.3, 0.6];

export default function PulsatingDots({ label = "Loading" }: PulsatingDotsProps) {
  const reduceMotion = useReducedMotion();

  return (
    <div role="status" className="flex min-h-11 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-sm text-[#534c40]">
      <span aria-hidden="true" className="flex shrink-0 items-center gap-2" data-loader="pulsating-dots">
        {delays.map((delay) => (
          <motion.span
            key={delay}
            className="asan-loader-mark asan-loader-mark--dot"
            initial={false}
            animate={reduceMotion ? { scale: 1, opacity: 1 } : { scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
            transition={reduceMotion ? { duration: 0 } : { duration: 1, ease: "easeInOut", repeat: Infinity, delay }}
          />
        ))}
      </span>
      <span>{label}</span>
    </div>
  );
}
