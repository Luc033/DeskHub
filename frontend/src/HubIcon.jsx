export default function HubIcon({ width = 35, height = 20, ...props }) {
  return (
    <svg
      width={width}
      height={height}
      aria-hidden="true"
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 35 20"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x=".9" y="2.5" width="33.2" height="15" rx="3.2" strokeWidth="1.45" />
      <path
        d="M5 5.8v8.4m0-4.2h5.9m0-4.2v8.4M14.5 8.1v4.1c0 1.8 1 2.8 2.65 2.8s2.65-1.2 2.65-2.8V8.1m0 5.4V15M23 4.7V15m0-3.45c0-1.95 1.3-3.45 3.25-3.45s3.25 1.5 3.25 3.45-1.3 3.45-3.25 3.45-3.25-1.5-3.25-3.45Z"
        strokeWidth="1.7"
      />
    </svg>
  );
}
