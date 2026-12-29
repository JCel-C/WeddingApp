-- Added after seed.sql in the feedback copy: a fuller invented guest list for the
-- first wedding at Rosewood, with some work left for the tester to do.
do $$
declare
  v_wedding public.weddings;
  v_soup public.menu_items; v_beef public.menu_items; v_risotto public.menu_items;
  v_round uuid; v_tables uuid[]; v_table uuid;
  h record; g record;
  v_household uuid; v_guest uuid; v_seated integer := 0;
begin
  select w.* into strict v_wedding from public.weddings w join public.venues v on v.id = w.venue_id
    where v.slug = 'rosewood' and w.couple_names = 'Thandi & Marco';
  select * into strict v_soup from public.menu_items where menu_id = v_wedding.menu_id and name = 'Butternut soup';
  select * into strict v_beef from public.menu_items where menu_id = v_wedding.menu_id and name = 'Beef fillet';
  select * into strict v_risotto from public.menu_items where menu_id = v_wedding.menu_id and name = 'Mushroom risotto';
  select id into strict v_round from public.table_types where venue_id = v_wedding.venue_id and name = 'Round of ten';

  insert into public.layout_tables (venue_id, wedding_id, table_type_id, label, x_mm, y_mm)
    values (v_wedding.venue_id, v_wedding.id, v_round, 'Table 2', 8500, 5000),
           (v_wedding.venue_id, v_wedding.id, v_round, 'Table 3', 3000, 10000),
           (v_wedding.venue_id, v_wedding.id, v_round, 'Table 4', 8500, 10000);
  select array_agg(id order by label) into v_tables from public.layout_tables
    where wedding_id = v_wedding.id and label <> 'Table 1';

  for h in
    select * from (values
      ('The Example family', 'attending', array['Nomsa Example', 'Pieter Example', 'Lindiwe Example', 'Ben Example']),
      ('The Sample family', 'attending', array['Grace Sample', 'Tariq Sample', 'Aisha Sample']),
      ('The Placeholder family', 'attending', array['Johan Placeholder', 'Elna Placeholder']),
      ('Kabelo and Mia', 'attending', array['Kabelo Example', 'Mia Example']),
      ('The Invented family', 'attending', array['Sarah Invented', 'David Invented', 'Zanele Invented', 'Luca Invented']),
      ('Uncle Themba', 'attending', array['Themba Example']),
      ('The Testers', 'attending', array['Carla Tester', 'Ravi Tester', 'Nadia Tester', 'Omar Tester']),
      ('Auntie Rose', 'declined', array['Rose Example']),
      ('The Trial family', 'declined', array['Heinrich Trial', 'Marlene Trial']),
      ('The Pretend family', 'pending', array['Lebo Pretend', 'Craig Pretend', 'Anele Pretend']),
      ('Fatima and Greg', 'pending', array['Fatima Sample', 'Greg Sample']),
      ('Cousin Neo', 'pending', array['Neo Example'])
    ) as t (name, rsvp, guests)
  loop
    insert into public.households (venue_id, wedding_id, display_name, last_replied_at)
      values (v_wedding.venue_id, v_wedding.id, h.name, case when h.rsvp <> 'pending' then now() end) returning id into v_household;
    for g in select name, n from unnest(h.guests) with ordinality as t (name, n) loop
      insert into public.guests (venue_id, wedding_id, household_id, name, rsvp, dietary_tags, allergy_text, position)
        values (v_wedding.venue_id, v_wedding.id, v_household, g.name, h.rsvp,
          case when g.name in ('Aisha Sample', 'Nadia Tester') then array['vegetarian'] else '{}' end,
          case when g.name = 'Ben Example' then 'Shellfish' else '' end, g.n - 1)
        returning id into v_guest;
      continue when h.rsvp <> 'attending';
      insert into public.guest_meal_choices (venue_id, wedding_id, guest_id, course_id, item_id)
        values (v_wedding.venue_id, v_wedding.id, v_guest, v_soup.course_id, v_soup.id);
      -- Everyone but the Testers has chosen a main, and the first sixteen have a seat.
      if h.name <> 'The Testers' then
        insert into public.guest_meal_choices (venue_id, wedding_id, guest_id, course_id, item_id)
          values (v_wedding.venue_id, v_wedding.id, v_guest, v_beef.course_id,
            case when g.name in ('Aisha Sample', 'Elna Placeholder') then v_risotto.id else v_beef.id end);
        v_table := v_tables[1 + v_seated / 8];
        insert into public.seat_assignments (venue_id, wedding_id, guest_id, layout_table_id, seat_number)
          values (v_wedding.venue_id, v_wedding.id, v_guest, v_table, 1 + v_seated % 8);
        v_seated := v_seated + 1;
      end if;
    end loop;
  end loop;
end
$$;
