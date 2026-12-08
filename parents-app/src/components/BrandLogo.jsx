export default function BrandLogo({ compact = false, className = "", decorative = false }) {
  return (
    <img
      src={compact ? "/Icon.png" : "/Logo.png"}
      alt={decorative ? "" : "ASAN Rides"}
      width={compact ? 256 : 825}
      height={compact ? 256 : 203}
      className={`block max-w-full object-contain ${className}`}
      draggable={false}
    />
  );
}
