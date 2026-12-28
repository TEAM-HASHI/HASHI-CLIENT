import { useId } from 'react'
import type { SVGProps } from 'react'
const TrashIcon = (props: SVGProps<SVGSVGElement>) => {
  const prefix = useId()
  return (
    <svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <g clipPath={'url(#' + prefix + '-clip0_11609_226615)'}>
        <path
          d="M20.0327 6.12195V21.0578C20.0327 21.609 19.6718 22.0994 19.1342 22.2789C14.7992 23.7262 10.0982 23.7806 5.72869 22.434L5.24714 22.2856C4.65447 22.1029 4.25195 21.5695 4.25195 20.9668V6.16711"
          strokeWidth={1.2}
          stroke="currentColor"
        />
        <path
          d="M3.5 3.50623C3.5 3.0912 3.83644 2.75476 4.25146 2.75476H20.0322C20.4472 2.75476 20.7837 3.0912 20.7837 3.50623V5.76062H12.1418H3.5V3.50623Z"
          fill="currentColor"
        />
        <mask id={prefix + '-stroke0_11609_226615'} fill="white">
          <path d="M3.5 3.50623C3.5 3.0912 3.83644 2.75476 4.25146 2.75476H20.0322C20.4472 2.75476 20.7837 3.0912 20.7837 3.50623V5.76062H12.1418H3.5V3.50623Z" />
        </mask>
        <path
          d="M20.7837 5.76062V3.50623C20.7837 3.0912 20.4472 2.75476 20.0322 2.75476H4.25146C3.83644 2.75476 3.5 3.0912 3.5 3.50623V5.76062H12.1418H20.7837Z"
          strokeWidth={1.50293}
          stroke="currentColor"
          mask={'url(#' + prefix + '-stroke0_11609_226615)'}
        />
        <path
          d="M8.00781 1.25146C8.00781 0.836442 8.34425 0.5 8.75928 0.5H15.5225C15.9375 0.5 16.2739 0.836442 16.2739 1.25147V2.75439H8.00781V1.25146Z"
          fill="currentColor"
        />
        <mask id={prefix + '-stroke1_11609_226615'} fill="white">
          <path d="M8.00781 1.25146C8.00781 0.836442 8.34425 0.5 8.75928 0.5H15.5225C15.9375 0.5 16.2739 0.836442 16.2739 1.25147V2.75439H8.00781V1.25146Z" />
        </mask>
        <path
          d="M16.2739 2.75439V1.25147C16.2739 0.836442 15.9375 0.5 15.5225 0.5H8.75928C8.34425 0.5 8.00781 0.836442 8.00781 1.25146V2.75439H16.2739Z"
          strokeWidth={1.50293}
          stroke="currentColor"
          mask={'url(#' + prefix + '-stroke1_11609_226615)'}
        />
        <rect
          x={7.84009}
          y={7.30005}
          width={1.2}
          height={13.5264}
          rx={0.6}
          fill="currentColor"
        />
        <rect
          x={11.54}
          y={7.30005}
          width={1.2}
          height={13.5264}
          rx={0.6}
          fill="currentColor"
        />
        <rect
          x={15.24}
          y={7.30005}
          width={1.2}
          height={13.5264}
          rx={0.6}
          fill="currentColor"
        />
      </g>
      <defs>
        <clipPath id={prefix + '-clip0_11609_226615'}>
          <rect width={24} height={24} fill="white" />
        </clipPath>
      </defs>
    </svg>
  )
}
export default TrashIcon
