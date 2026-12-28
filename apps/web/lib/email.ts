import 'server-only'
import nodemailer from 'nodemailer'
import { setting } from './settings'

export async function sendEmail(message: { to: string; subject: string; text: string }) {
  await nodemailer.createTransport(setting('SMTP_URL')).sendMail({ from: setting('EMAIL_FROM'), ...message })
}
