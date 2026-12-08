import type { SVGProps } from 'react'
const RadioCheckedIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    preserveAspectRatio="none"
    overflow="visible"
    style={{
      display: 'block',
    }}
    width="1em"
    height="1em"
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <g>
      <circle cx={10} cy={10} r={5.5} strokeWidth={5} stroke="currentColor" />
    </g>
  </svg>
)
export default RadioCheckedIcon
