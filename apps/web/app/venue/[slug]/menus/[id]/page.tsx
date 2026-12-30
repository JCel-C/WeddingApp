import { dietaryTags } from '@repo/core'
import { notFound } from 'next/navigation'
import { venuePage } from '../../../../../lib/venue-page'
import { DeleteButton } from '../../save'
import { PageHead } from '../../console'
import { MenuForm } from './menu-form'

export default async function MenuPage({ params }: PageProps<'/venue/[slug]/menus/[id]'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  if (id === 'new') {
    return (
      <>
        <PageHead title="Add menu" back={{ href: `/venue/${slug}/menus`, label: 'Back to the list' }} />
        <MenuForm venueId={venue.id} slug={slug} />
      </>
    )
  }

  const { data: menu } = await client
    .from('menus')
    .select('*, menu_courses (id, name, position, menu_items (id, name, description, dietary_tags, position))')
    .eq('venue_id', venue.id)
    .eq('id', id)
    .maybeSingle()
  if (!menu) notFound()
  const inOrder = <T extends { position: number; name: string }>(rows: T[]) =>
    rows.toSorted((a, b) => a.position - b.position || a.name.localeCompare(b.name))

  return (
    <>
      <PageHead title={menu.name} back={{ href: `/venue/${slug}/menus`, label: 'Back to the list' }} />
      <MenuForm
        key={menu.version}
        venueId={venue.id}
        slug={slug}
        id={menu.id}
        version={menu.version}
        menu={{
          name: menu.name,
          courses: inOrder(menu.menu_courses).map((course) => ({
            id: course.id,
            name: course.name,
            items: inOrder(course.menu_items).map((item) => ({
              id: item.id,
              name: item.name,
              description: item.description,
              dietaryTags: dietaryTags.filter((tag) => item.dietary_tags.includes(tag)),
            })),
          })),
        }}
      />
      <DeleteButton
        url={`/api/venues/${venue.id}/menus/${menu.id}`}
        label="Delete menu"
        then={`/venue/${slug}/menus`}
      />
    </>
  )
}
