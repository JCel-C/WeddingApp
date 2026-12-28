import { privacyNotice } from '@repo/core'

export function PrivacyNotice() {
  return (
    <>
      <p className="font-semibold">{privacyNotice.draft}</p>
      {privacyNotice.sections.map(({ heading, text }) => (
        <section key={heading} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{heading}</h2>
          {text.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      ))}
    </>
  )
}
