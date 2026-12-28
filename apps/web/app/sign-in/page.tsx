import { productName } from '@repo/core'
import { Screen } from '../ui'
import { SignInForm } from './sign-in-form'

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const { invitation } = await searchParams
  return (
    <Screen title={`Sign in to ${productName}`}>
      <SignInForm invitation={typeof invitation === 'string' ? invitation : undefined} />
    </Screen>
  )
}
