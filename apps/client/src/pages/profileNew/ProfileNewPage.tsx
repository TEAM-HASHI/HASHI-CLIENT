import { BackIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'

import { ProfileFields } from '@/features/profile/components/ProfileFields'
import { ProfileFormBottomBar } from '@/features/profile/components/ProfileFormBottomBar'
import { ProfileImageSection } from '@/features/profile/components/ProfileImageSection'
import { useProfileNewPage } from '@/pages/profileNew/hooks/useProfileNewPage'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

export const ProfileNewPage = () => {
  const {
    form,
    fields,
    canSubmit,
    formId,
    handleBackClick,
    handleSubmit,
    isSubmitting,
  } = useProfileNewPage()

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <h1 className="sr-only">프로필 생성</h1>
      <PageFixedArea>
        <div className="app-mobile-fixed-top z-fixed bg-white">
          <Header
            leftAction={
              <IconButton
                aria-label="뒤로가기"
                onClick={handleBackClick}
                size="xs"
              >
                <BackIcon className="size-6" />
              </IconButton>
            }
            title="프로필 생성"
          />
        </div>
      </PageFixedArea>

      <form
        className="app-mobile-fixed-header-content px-5"
        id={formId}
        onSubmit={handleSubmit}
      >
        <ProfileImageSection
          disabled={isSubmitting}
          errorMessage={form.profileImage.errorMessage}
          onImageChange={form.profileImage.onChange}
          onImageDelete={form.profileImage.onDelete}
          previewUrl={form.profileImage.previewUrl}
        />

        <ProfileFields disabled={isSubmitting} fields={fields} />

        {form.formError ? (
          <p className="typo-body-7 text-error mt-4" role="alert">
            {form.formError}
          </p>
        ) : null}
      </form>

      <ProfileFormBottomBar
        disabled={!canSubmit}
        formId={formId}
        label="완료"
        loading={isSubmitting}
      />
    </div>
  )
}
