import { useId } from "react";

export function FleetEmptyIllustration({ className }: { readonly className?: string }) {
  const id = useId();
  const shadowId = `${id}-shadow`;
  const bodyGradientId = `${id}-body`;
  const headerGradientId = `${id}-header`;

  return (
    <svg
      aria-hidden="true"
      className={className}
      width="144"
      height="124"
      viewBox="0 0 144 124"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="70.3" cy="54.9" r="50.8" fill="#EAEEF9" />
      <circle cx="123.7" cy="2.8" r="2.8" fill="#E7EBF6" />
      <circle cx="22.3" cy="18.7" r="2.8" fill="#E7EBF6" />
      <circle cx="5.2" cy="70.3" r="5.2" fill="#E7EBF6" />

      <g transform="translate(0.9, 0.4)">
        <g filter={`url(#${shadowId})`}>
          <path
            d="M117.7 27.8V86.7C117.7 88.4 116.3 89.8 114.6 89.8H25.2C23.4 89.9 22 88.5 22 86.7V27.8C22 26 23.4 24.7 25.2 24.7H114.6C116.4 24.7 117.7 26.1 117.7 27.8Z"
            fill={`url(#${bodyGradientId})`}
          />
        </g>
        <path
          d="M117.7 27.8V32.4H22V27.8C22 26 23.4 24.7 25.2 24.7H114.6C116.4 24.7 117.7 26.1 117.7 27.8Z"
          fill={`url(#${headerGradientId})`}
        />
        <circle cx="56.7" cy="52.5" r="2.7" fill="#989FB0" />
        <circle cx="83.1" cy="52.5" r="2.7" fill="#989FB0" />
        <rect x="63.5" y="67.9" width="13" height="4.7" rx="2.4" fill="#989FB0" />
        <circle cx="26.2" cy="28.8" r="1.1" fill="#F9FAFB" />
        <circle cx="29.6" cy="28.8" r="1.1" fill="#F9FAFB" />
        <circle cx="33.1" cy="28.8" r="1.1" fill="#F9FAFB" />
        <rect x="112.6" y="0" width="2.6" height="17" rx="1.3" fill="#989FB0" />
        <rect x="124.4" y="26.8" width="17" height="2.6" rx="1.3" fill="#989FB0" />
        <path
          d="M123.2 18.8C122.7 18.3 122.7 17.4 123.2 16.9L133.5 6.7C134 6.2 134.9 6.2 135.4 6.7C135.9 7.2 135.9 8.1 135.4 8.6L125.1 18.8C124.6 19.3 123.7 19.3 123.2 18.8Z"
          fill="#989FB0"
        />
      </g>

      <defs>
        <filter
          id={shadowId}
          x="0"
          y="13.7"
          width="139.7"
          height="109.2"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dy="11" />
          <feGaussianBlur stdDeviation="11" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.4 0 0 0 0 0.48 0 0 0 0 0.58 0 0 0 0.27 0"
          />
          <feBlend mode="normal" in2="BackgroundImageFix" result="effect1_dropShadow" />
          <feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow" result="shape" />
        </filter>
        <linearGradient
          id={bodyGradientId}
          x1="69.8"
          y1="23.2"
          x2="69.8"
          y2="90.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FDFEFF" />
          <stop offset="1" stopColor="#ECF0F5" />
        </linearGradient>
        <linearGradient
          id={headerGradientId}
          x1="113.9"
          y1="24.7"
          x2="25.1"
          y2="28.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#B0BACC" />
          <stop offset="1" stopColor="#969EAE" />
        </linearGradient>
      </defs>
    </svg>
  );
}
