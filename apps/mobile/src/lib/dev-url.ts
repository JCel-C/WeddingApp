/**
 * On a phone, 127.0.0.1 means the phone itself. During development the phone
 * already knows the computer's address, because it loaded the app from there
 * (`devHost`, such as "192.168.1.20:8081"), so use the same one for the database and the API.
 */
export function resolveDevUrl(url: string, devHost: string | undefined): string {
  const computer = devHost?.split(':')[0]
  if (!computer) return url
  return url.replace(/^(https?:\/\/)(127\.0\.0\.1|localhost)(?=[:/]|$)/, `$1${computer}`)
}
