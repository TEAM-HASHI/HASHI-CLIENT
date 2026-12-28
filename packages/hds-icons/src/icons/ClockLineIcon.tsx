import type { SVGProps } from 'react'
const ClockLineIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    width="1em"
    height="1em"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <circle cx={12.5} cy={12.5} r={9} fill="white" stroke="#273033" />
    <path
      d="M12.4988 13.001L9.49878 16.001"
      strokeLinecap="round"
      stroke="#273033"
    />
    <path
      d="M12.5 8.18262V13.0644C12.5 13.2301 12.6343 13.3644 12.8 13.3644H16.8182"
      strokeLinecap="round"
      stroke="#FF5D5D"
    />
  </svg>
)
export default ClockLineIcon
