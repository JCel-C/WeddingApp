import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { ApiError, respond } from '../../../../../../../lib/api'
import { maximumImageBytes, venueAssets } from '../../../../../../../lib/images'
import { adminClient } from '../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../lib/venue-api'

type Context = RouteContext<'/api/venues/[venueId]/branding/images/[kind]'>

/** The longest side, in pixels. */
const limits = { logo: 600, cover: 2000, ceremony: 1200, reception: 1200 }
type Kind = keyof typeof limits
const isKind = (kind: string): kind is Kind => Object.hasOwn(limits, kind)

async function prepare(request: Request, { params }: Context) {
  const { venueId, kind } = await params
  const { actorId } = await requireVenue(request, venueId, 'branding')
  if (!isKind(kind)) throw new ApiError(404, 'That was not found.')
  return { venueId, kind, actorId }
}

/**
 * Draws the picture again as WebP. That proves it is a picture, keeps it small,
 * and drops hidden details such as where a photo was taken.
 */
async function redraw(file: File, kind: Kind): Promise<Buffer> {
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
    const { format } = await image.metadata()
    if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error('Unsupported format')
    const size = limits[kind]
    return await image
      .autoOrient()
      .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
  } catch {
    throw new ApiError(400, 'Choose a JPEG, PNG or WebP picture.')
  }
}

async function replace(venueId: string, actorId: string, kind: Kind, path: string | null) {
  const admin = adminClient()
  const { data: old, error } = await admin.rpc('set_branding_image', {
    p_venue_id: venueId,
    p_actor_id: actorId,
    p_kind: kind,
    p_path: path as string,
  })
  check(error)
  if (old) await admin.storage.from(venueAssets).remove([old])
}

export async function PUT(request: Request, context: Context) {
  return respond(async () => {
    const { venueId, kind, actorId } = await prepare(request, context)
    const tooBig = new ApiError(413, 'Choose a picture smaller than 8 MB.')
    if (Number(request.headers.get('content-length')) > maximumImageBytes + 10_000) throw tooBig
    const file = (await request.formData().catch(() => null))?.get('file')
    if (!(file instanceof File)) throw new ApiError(400, 'Choose a picture.')
    if (file.size > maximumImageBytes) throw tooBig

    const image = await redraw(file, kind)
    const path = `${venueId}/${kind}-${randomUUID()}.webp`
    const { error } = await adminClient()
      .storage.from(venueAssets)
      .upload(path, image, { contentType: 'image/webp', cacheControl: '31536000' })
    if (error) throw new Error(`Could not store the picture: ${error.message}`)
    await replace(venueId, actorId, kind, path)
    return { path }
  })
}

export async function DELETE(request: Request, context: Context) {
  return respond(async () => {
    const { venueId, kind, actorId } = await prepare(request, context)
    await replace(venueId, actorId, kind, null)
    return {}
  })
}
