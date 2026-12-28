'use server'

import { invitationTokenSchema, signInSchema } from '@repo/core'
import { redirect } from 'next/navigation'
import { sessionClient } from '../lib/supabase'

export type SignInState = { error: string; email: string } | null

export async function signIn(_previous: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '')
  const parsed = signInSchema.safeParse({ email, password: form.get('password') })
  // The same words every time, so nobody can find out who has an account.
  const failed = { error: 'That email and password don’t match.', email }
  if (!parsed.success) return failed

  const { error } = await (await sessionClient()).auth.signInWithPassword(parsed.data)
  if (error && error.status !== 400) return { error: 'Sign-in isn’t working right now. Try again shortly.', email }
  if (error) return failed

  const token = invitationTokenSchema.safeParse(form.get('invitation'))
  redirect(token.success ? `/invite/${token.data}` : '/')
}

export async function signOut() {
  await (await sessionClient()).auth.signOut({ scope: 'local' })
  redirect('/sign-in')
}
