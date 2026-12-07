import type { SVGProps } from 'react'

const InformationIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    width="1em"
    height="1em"
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <circle cx="10" cy="10" r="9.5" stroke="currentColor" />
    <circle cx="10" cy="6" r="1" fill="currentColor" />
    <path d="M10 8.5V15.5" stroke="currentColor" strokeWidth="1.2" />
  </svg>
)

export default InformationIcon
