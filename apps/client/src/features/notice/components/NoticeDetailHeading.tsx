export const NoticeDetailHeading = ({
  title,
  displayDate,
}: {
  title: string
  displayDate: string
}) => (
  <div className="flex min-h-25 flex-col justify-center gap-2 py-6">
    <h1 className="typo-header-3 break-keep text-black">{title}</h1>
    <p className="typo-body-6 text-primary-200 leading-[1.38]">{displayDate}</p>
  </div>
)
