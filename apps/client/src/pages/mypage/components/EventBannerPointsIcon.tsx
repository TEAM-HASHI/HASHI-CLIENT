import { useId, type SVGProps } from 'react'

// Figma에서 내보낸 SVG를 그대로 옮긴 페이지 전용 그림이다.

export const EventBannerPointsIcon = (props: SVGProps<SVGSVGElement>) => {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg
      width="46"
      height="38"
      viewBox="0 0 46 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <mask
        id={`${id}-mask0`}
        style={{ maskType: 'alpha' }}
        maskUnits="userSpaceOnUse"
        x="15"
        y="13"
        width="27"
        height="25"
      >
        <circle
          cx="12.58"
          cy="12.58"
          r="12.58"
          transform="matrix(1 0 -0.309017 0.951057 20.0352 13.0869)"
          fill="#2D383D"
        />
        <path
          d="M23.9152 30.7162L27.0693 21.0089H30.9038C33.2441 21.0089 34.0588 22.3631 33.4532 24.2268C32.8477 26.0905 31.1432 27.4313 28.7889 27.4313H26.8152L25.7479 30.7162H23.9152ZM27.2814 25.9966H29.0013C30.3829 25.9966 31.2428 25.2592 31.5782 24.2268C31.918 23.181 31.5286 22.4704 30.147 22.4704H28.4271L27.2814 25.9966Z"
          fill="white"
        />
      </mask>
      <g mask={`url(#${id}-mask0)`}>
        <ellipse
          cx="19.8888"
          cy="16.3856"
          rx="10.5177"
          ry="7.83674"
          fill="black"
          fillOpacity="0.29"
          style={{ mixBlendMode: 'multiply' }}
        />
      </g>
      <g filter={`url(#${id}-filter0_i)`}>
        <circle
          cx="12.58"
          cy="12.58"
          r="12.58"
          transform="matrix(1 0 -0.309017 0.951057 20.0352 13.0859)"
          fill="#2D383D"
        />
      </g>
      <path
        d="M22.8957 30.1136L26.0497 20.4064H29.8843C32.2245 20.4064 33.0392 21.7606 32.4337 23.6243C31.8281 25.4879 30.1237 26.8287 27.7694 26.8287H25.7957L24.7284 30.1136H22.8957ZM26.2618 25.3941H27.9818C29.3633 25.3941 30.2232 24.6567 30.5587 23.6243C30.8985 22.5785 30.5091 21.8678 29.1275 21.8678H27.4076L26.2618 25.3941Z"
        fill="white"
      />
      <mask
        id={`${id}-mask1`}
        style={{ maskType: 'alpha' }}
        maskUnits="userSpaceOnUse"
        x="15"
        y="13"
        width="27"
        height="24"
      >
        <circle
          cx="12.58"
          cy="12.58"
          r="12.58"
          transform="matrix(1 0 -0.309017 0.951057 19.7773 13)"
          fill="#858D90"
        />
      </mask>
      <g mask={`url(#${id}-mask1)`}>
        <ellipse
          cx="19.3598"
          cy="18.0919"
          rx="6.37116"
          ry="8.01581"
          transform="rotate(44.7618 19.3598 18.0919)"
          fill="#101010"
          style={{ mixBlendMode: 'difference' }}
        />
      </g>
      <g filter={`url(#${id}-filter1_i)`}>
        <circle
          cx="10.8428"
          cy="10.8428"
          r="10.8428"
          transform="matrix(1 0 0.38655 0.922268 0 0)"
          fill="#2D383D"
        />
      </g>
      <path
        d="M15.0504 14.2674L11.6498 6.15394H14.9548C16.9719 6.15394 18.5277 7.2858 19.1806 8.84349C19.8335 10.4012 19.2096 11.5218 17.1804 11.5218H15.4792L16.63 14.2674H15.0504ZM14.9767 10.3227H16.4591C17.6499 10.3227 17.9262 9.70639 17.5645 8.84349C17.1982 7.96939 16.4146 7.37545 15.2238 7.37545H13.7414L14.9767 10.3227Z"
        fill="white"
        fillOpacity="0.66"
      />
      <defs>
        <filter
          id={`${id}-filter0_i`}
          x="15.5586"
          y="13.0859"
          width="26.3398"
          height="23.9287"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend
            mode="normal"
            in="SourceGraphic"
            in2="BackgroundImageFix"
            result="shape"
          />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dx="-1" dy="-1.23738" />
          <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.25 0"
          />
          <feBlend
            mode="normal"
            in2="shape"
            result="effect1_innerShadow_11937_20964"
          />
        </filter>
        <filter
          id={`${id}-filter1_i`}
          x="3.40625"
          y="0"
          width="23.2539"
          height="20"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend
            mode="normal"
            in="SourceGraphic"
            in2="BackgroundImageFix"
            result="shape"
          />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dx="0.711005" dy="-1.06651" />
          <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.954064 0 0 0 0 0.954064 0 0 0 0 0.954064 0 0 0 0.25 0"
          />
          <feBlend
            mode="normal"
            in2="shape"
            result="effect1_innerShadow_11937_20964"
          />
        </filter>
      </defs>
    </svg>
  )
}
