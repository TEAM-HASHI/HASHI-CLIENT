import { useId, type SVGProps } from 'react'

// Figma에서 내보낸 SVG를 그대로 옮긴 페이지 전용 그림이다.

export const InviteLinkIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    width="43"
    height="43"
    viewBox="0 0 43 43"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <rect width="43" height="43" rx="5" fill="#F6F6F6" />
    <path
      d="M23.5466 20.4442C22.727 19.6257 21.6161 19.166 20.4579 19.166C19.2997 19.166 18.1888 19.6257 17.3692 20.4442L14.2796 23.5328C13.4603 24.3521 13 25.4634 13 26.622C13 27.7807 13.4603 28.8919 14.2796 29.7112C15.0989 30.5305 16.2101 30.9908 17.3687 30.9908C18.5274 30.9908 19.6386 30.5305 20.4579 29.7112L22.0022 28.1668"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="#4A5B63"
    />
    <path
      d="M20.4531 23.5466C21.2727 24.365 22.3836 24.8247 23.5418 24.8247C24.7 24.8247 25.8109 24.365 26.6305 23.5466L29.7201 20.4579C30.5394 19.6386 30.9997 18.5274 30.9997 17.3687C30.9997 16.2101 30.5394 15.0989 29.7201 14.2796C28.9008 13.4603 27.7896 13 26.631 13C25.4723 13 24.3611 13.4603 23.5418 14.2796L21.9975 15.8239"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="#4A5B63"
    />
  </svg>
)

export const InviteCodeIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    width="43"
    height="43"
    viewBox="0 0 43 43"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <rect width="43" height="43" rx="5" fill="#90A9B4" />
    <path
      d="M31.834 25.1543H30.3398L30.4805 22.623L28.3535 24.0117L27.5977 22.7285L29.8652 21.5859L27.5977 20.4258L28.3535 19.1426L30.4805 20.5312L30.3398 18H31.834L31.6934 20.5312L33.8203 19.1426L34.5586 20.4258L32.3086 21.5859L34.5586 22.7285L33.8203 24.0117L31.6934 22.623L31.834 25.1543Z"
      fill="#F6F6F6"
    />
    <path
      d="M22.5371 25.1543H21.043L21.1836 22.623L19.0566 24.0117L18.3008 22.7285L20.5684 21.5859L18.3008 20.4258L19.0566 19.1426L21.1836 20.5312L21.043 18H22.5371L22.3965 20.5312L24.5234 19.1426L25.2617 20.4258L23.0117 21.5859L25.2617 22.7285L24.5234 24.0117L22.3965 22.623L22.5371 25.1543Z"
      fill="#F6F6F6"
    />
    <path
      d="M13.2363 25.1543H11.7422L11.8828 22.623L9.75586 24.0117L9 22.7285L11.2676 21.5859L9 20.4258L9.75586 19.1426L11.8828 20.5312L11.7422 18H13.2363L13.0957 20.5312L15.2227 19.1426L15.9609 20.4258L13.7109 21.5859L15.9609 22.7285L15.2227 24.0117L13.0957 22.623L13.2363 25.1543Z"
      fill="#F6F6F6"
    />
  </svg>
)

export const InvitePointCoinsIcon = (props: SVGProps<SVGSVGElement>) => {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg
      width="43"
      height="43"
      viewBox="0 0 43 43"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <rect width="43" height="43" rx="5" fill="#E3E183" />
      <mask
        id={`${id}-mask0`}
        style={{ maskType: 'alpha' }}
        maskUnits="userSpaceOnUse"
        x="16"
        y="19"
        width="17"
        height="15"
      >
        <circle
          cx="7.79384"
          cy="7.79384"
          r="7.79384"
          transform="matrix(1 0 -0.309017 0.951057 19.4141 19.1055)"
          fill="#2D383D"
        />
        <path
          d="M21.7181 30.3427L23.6722 24.3287H26.0479C27.4977 24.3287 28.0025 25.1677 27.6273 26.3223C27.2521 27.4769 26.1962 28.3076 24.7376 28.3076H23.5148L22.8535 30.3427H21.7181ZM23.8036 27.4188H24.8691C25.7251 27.4188 26.2578 26.9619 26.4657 26.3223C26.6762 25.6744 26.4349 25.2341 25.579 25.2341H24.5134L23.8036 27.4188Z"
          fill="white"
        />
      </mask>
      <g mask={`url(#${id}-mask0)`}>
        <ellipse
          cx="19.3209"
          cy="21.1501"
          rx="6.51616"
          ry="4.85518"
          fill="black"
          fillOpacity="0.29"
          style={{ mixBlendMode: 'multiply' }}
        />
      </g>
      <g filter={`url(#${id}-filter0_i)`}>
        <circle
          cx="7.79384"
          cy="7.79384"
          r="7.79384"
          transform="matrix(1 0 -0.309017 0.951057 19.4141 19.1055)"
          fill="#2D383D"
        />
      </g>
      <path
        d="M21.0853 29.9658L23.0394 23.9517H25.415C26.8649 23.9517 27.3696 24.7907 26.9945 25.9453C26.6193 27.1 25.5634 27.9306 24.1048 27.9306H22.882L22.2207 29.9658H21.0853ZM23.1708 27.0418H24.2363C25.0923 27.0418 25.625 26.585 25.8328 25.9453C26.0434 25.2974 25.8021 24.8572 24.9462 24.8572H23.8806L23.1708 27.0418Z"
        fill="white"
      />
      <mask
        id={`${id}-mask1`}
        style={{ maskType: 'alpha' }}
        maskUnits="userSpaceOnUse"
        x="16"
        y="19"
        width="17"
        height="15"
      >
        <circle
          cx="7.79384"
          cy="7.79384"
          r="7.79384"
          transform="matrix(1 0 -0.309017 0.951057 19.25 19.0547)"
          fill="#858D90"
        />
      </mask>
      <g mask={`url(#${id}-mask1)`}>
        <ellipse
          cx="18.9932"
          cy="22.2109"
          rx="3.94719"
          ry="4.96612"
          transform="rotate(44.7618 18.9932 22.2109)"
          fill="#101010"
          style={{ mixBlendMode: 'difference' }}
        />
      </g>
      <g filter={`url(#${id}-filter1_i)`}>
        <circle
          cx="6.71757"
          cy="6.71757"
          r="6.71757"
          transform="matrix(1 0 0.38655 0.922268 7 11)"
          fill="#2D383D"
        />
      </g>
      <path
        d="M16.1594 19.4363L14.0526 14.4097H16.1003C17.3499 14.4097 18.3138 15.1109 18.7183 16.076C19.1228 17.0411 18.7363 17.7353 17.4791 17.7353H16.4251L17.1381 19.4363H16.1594ZM16.1138 16.9925H17.0322C17.7699 16.9925 17.9411 16.6106 17.7171 16.076C17.4901 15.5345 17.0046 15.1665 16.2669 15.1665H15.3485L16.1138 16.9925Z"
        fill="white"
        fillOpacity="0.66"
      />
      <defs>
        <filter
          id={`${id}-filter0_i`}
          x="16.6406"
          y="19.1055"
          width="16.3203"
          height="14.8252"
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
          <feOffset dx="-0.619541" dy="-0.766607" />
          <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.25 0"
          />
          <feBlend
            mode="normal"
            in2="shape"
            result="effect1_innerShadow_11609_239691"
          />
        </filter>
        <filter
          id={`${id}-filter1_i`}
          x="9.10938"
          y="11"
          width="14.4102"
          height="12.3906"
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
          <feOffset dx="0.440497" dy="-0.660745" />
          <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.954064 0 0 0 0 0.954064 0 0 0 0 0.954064 0 0 0 0.25 0"
          />
          <feBlend
            mode="normal"
            in2="shape"
            result="effect1_innerShadow_11609_239691"
          />
        </filter>
      </defs>
    </svg>
  )
}
