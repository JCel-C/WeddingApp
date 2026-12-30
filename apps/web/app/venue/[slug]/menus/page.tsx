import { venuePage } from '../../../../lib/venue-page'
import { ListPage } from '../list-page'

export default async function MenusPage({ params }: PageProps<'/venue/[slug]/menus'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const { data } = await client
    .from('menus')
    .select('id, name, menu_courses (name, position)')
    .eq('venue_id', venue.id)
    .order('name')
    .order('position', { referencedTable: 'menu_courses' })
    .throwOnError()
  return (
    <ListPage
      title="Menus"
      intro="No menus yet. Add a menu, and the couple will choose which of its dishes to offer their guests."
      about="What couples choose their dishes from."
      icon="dishes"
      add="Add menu"
      base={`/venue/${slug}/menus`}
      rows={data.map((menu) => ({
        id: menu.id,
        name: menu.name,
        detail: menu.menu_courses.map((course) => course.name).join(' · '),
      }))}
    />
  )
}
