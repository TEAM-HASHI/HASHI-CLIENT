import { Thumbnail } from '@hashi/hds-ui'
import { useRef } from 'react'

type RestaurantImageListProps = {
  images: string[]
  restaurantName: string
}

export const RestaurantImageList = ({
  images,
  restaurantName,
}: RestaurantImageListProps) => {
  const visibleImages = images.slice(0, 5)
  const didScroll = useRef(false)

  return (
    <span
      className="block w-full [scrollbar-width:none] overflow-x-auto overflow-y-hidden [&::-webkit-scrollbar]:hidden"
      data-testid="restaurant-image-list"
      onPointerDown={() => {
        didScroll.current = false
      }}
      onScroll={() => {
        didScroll.current = true
      }}
      onClickCapture={(event) => {
        if (didScroll.current && event.detail > 0) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
    >
      <span className="flex w-max gap-2">
        {visibleImages.length > 0 ? (
          visibleImages.map((image, index) => (
            <Thumbnail
              alt={`${restaurantName} 사진 ${index + 1}`}
              key={`${image}-${index}`}
              size="lg"
              src={image}
            />
          ))
        ) : (
          <Thumbnail alt="" aria-hidden="true" size="lg" />
        )}
      </span>
    </span>
  )
}
