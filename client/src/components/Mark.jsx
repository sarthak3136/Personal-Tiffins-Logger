export default function Mark({ size = 36 }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="8" width="48" height="14" rx="7" fill="#1f6b4a" />
      <rect x="12" y="26" width="40" height="14" rx="7" fill="#d4890b" />
      <rect x="16" y="44" width="32" height="12" rx="6" fill="#241c15" />
    </svg>
  );
}
