# Empty

## Purpose

`Empty`는 리스트나 콘텐츠가 비어 있을 때 공통 그래픽, 안내 문구, CTA 버튼을 보여주는 shared UI 컴포넌트입니다.

안내 문구를 기본으로 표시하며 제목, 그림, CTA를 화면에 맞게 선택합니다.

## Props

| Prop          | Type             | Required | Description                       |
| ------------- | ---------------- | -------- | --------------------------------- |
| `description` | `ReactNode`      | yes      | empty 상태에서 보여줄 안내 문구   |
| `title`       | `string`         | no       | 안내 제목                         |
| `image`       | `string \| null` | no       | 이미지 주소, `null`이면 숨김      |
| `actionLabel` | `string`         | no       | CTA 버튼 텍스트                   |
| `onAction`    | `() => void`     | no       | CTA 버튼 클릭 동작                |
| `className`   | `string`         | no       | 사용처 레이아웃 조정을 위한 class |

## Usage Policy

- 리스트 결과가 없거나 화면에서 기능을 사용할 수 없음을 안내할 때 사용합니다.
- `image`를 생략하면 기존 `empty.webp`를 표시합니다. 다른 그림이 필요하면 주소를 전달합니다.
- CTA를 표시하려면 `actionLabel`과 `onAction`을 함께 전달합니다. 둘 다 생략하면 버튼을 표시하지 않습니다.
- 화면별 세로 배치나 남는 영역 중앙 정렬은 `className`으로 조정합니다.

## Example

```tsx
<Empty
  description={
    <>
      가고 싶은 맛집을 찾아
      <br />
      Hashi에게 예약을 맡겨보세요!
    </>
  }
  actionLabel="일본 맛집 추천받기"
  onAction={handleRecommendPress}
/>
```
