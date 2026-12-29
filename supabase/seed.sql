-- Invented data only. Two venues with two weddings each, and at least one row
-- in every table for every venue and wedding, so isolation can be tested.
--
-- Password for every account below, for local use only:
--   local-password-only
--
-- Accounts:
--   admin@rosewood.example    staff@rosewood.example
--   admin@lakeside.example    staff@lakeside.example
--   couple1a@rosewood.example couple1b@rosewood.example (first wedding)
--   couple2a@rosewood.example couple2b@rosewood.example (second wedding)
--   and the same four couple accounts at lakeside.example

create function pg_temp.add_user(p_email text) returns uuid language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users
    (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
     raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
     confirmation_token, recovery_token, email_change, email_change_token_new)
  values
    ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
     extensions.crypt('local-password-only', extensions.gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, 'email',
          jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true), now(), now());
  return v_id;
end
$$;

do $$
declare
  v record;
  w integer;
  v_venue uuid; v_admin uuid; v_staff uuid; v_room uuid; v_round uuid; v_long uuid;
  v_menu uuid; v_starter uuid; v_main uuid; v_soup uuid; v_beef uuid; v_risotto uuid;
  v_wedding uuid; v_partner uuid; v_household uuid; v_guest uuid; v_table uuid; v_cost uuid;
begin
  for v in
    select * from (values
      ('rosewood', 'Rosewood Estate', '#7a2e3a', '#c9a227',
        array['Thandi & Marco', 'Priya & Daniel'], array['The Jacobs family', 'The Naidoo family']),
      ('lakeside', 'Lakeside Barn', '#1f4e5f', '#d9822b',
        array['Lerato & Sam', 'Anna & Johan'], array['The Mokoena family', 'The Botha family'])
    ) as t (slug, name, primary_colour, accent_colour, couples, households)
  loop
    v_venue := public.create_venue(v.name, v.slug, 'Africa/Johannesburg');
    update public.venue_branding
      set primary_colour = v.primary_colour, accent_colour = v.accent_colour,
          welcome_text = 'Welcome to ' || v.name, font = 'playfair'
      where venue_id = v_venue;

    v_admin := pg_temp.add_user('admin@' || v.slug || '.example');
    v_staff := pg_temp.add_user('staff@' || v.slug || '.example');
    insert into public.venue_members (venue_id, user_id, role)
      values (v_venue, v_admin, 'admin'), (v_venue, v_staff, 'staff');

    -- The draft is a step ahead of what couples and guests see.
    insert into public.venue_details (venue_id, details) values (v_venue, jsonb_build_object(
      'about', 'A quiet estate between oak trees and water, for one wedding at a time.',
      'address', '1 Example Avenue, Example Valley', 'phone', '021 555 0100',
      'email', 'hello@' || v.slug || '.example', 'website', 'https://www.' || v.slug || '.example',
      'parking', 'Park at the main gate. A shuttle runs to the lawn from 14:00.',
      'accessibility', 'There are no steps from the shuttle to the hall. An accessible toilet is beside the hall.',
      'stay', 'The Example Inn is 5 minutes away by car.',
      'rules', 'Only petals as confetti, please. Music ends at midnight.'));
    insert into public.venue_drafts (venue_id, details)
      select venue_id, details || '{"rules": "Only petals as confetti, please. Music ends at 23:30."}'
      from public.venue_details where venue_id = v_venue;

    insert into public.rooms (venue_id, name, width_mm, length_mm, max_seated_guests)
      values (v_venue, 'Main hall', 12000, 20000, 160) returning id into v_room;
    insert into public.room_obstacles (venue_id, room_id, label, x_mm, y_mm, width_mm, length_mm)
      values (v_venue, v_room, 'Bar', 0, 0, 3000, 1000), (v_venue, v_room, 'Door', 5000, 19800, 2000, 200);
    insert into public.table_types (venue_id, name, shape, width_mm, length_mm, seats, quantity_owned)
      values (v_venue, 'Round of ten', 'round', 1800, 1800, 10, 14) returning id into v_round;
    insert into public.table_types (venue_id, name, shape, width_mm, length_mm, seats, quantity_owned)
      values (v_venue, 'Long table', 'rectangular', 900, 2400, 8, 6) returning id into v_long;

    insert into public.menus (venue_id, name) values (v_venue, 'Classic menu') returning id into v_menu;
    insert into public.menu_courses (venue_id, menu_id, name, position)
      values (v_venue, v_menu, 'Starter', 0) returning id into v_starter;
    insert into public.menu_courses (venue_id, menu_id, name, position)
      values (v_venue, v_menu, 'Main', 1) returning id into v_main;
    insert into public.menu_items (venue_id, menu_id, course_id, name, dietary_tags)
      values (v_venue, v_menu, v_starter, 'Butternut soup', '{vegetarian}') returning id into v_soup;
    insert into public.menu_items (venue_id, menu_id, course_id, name)
      values (v_venue, v_menu, v_main, 'Beef fillet') returning id into v_beef;
    insert into public.menu_items (venue_id, menu_id, course_id, name, dietary_tags)
      values (v_venue, v_menu, v_main, 'Mushroom risotto', '{vegetarian}') returning id into v_risotto;

    insert into public.invitations (venue_id, kind, role, email, token_hash, expires_at, created_by)
      values (v_venue, 'venue', 'staff', 'newstaff@' || v.slug || '.example',
              encode(extensions.gen_random_bytes(32), 'hex'), now() + interval '7 days', v_admin);

    -- Each wedding below starts with a copy of these.
    insert into public.supply_items
      (venue_id, name, category, basis, amount, per, spare_percent, supplier, order_days_before)
      values (v_venue, 'White chairs', 'furniture', 'guest', 1, 1, 2, 'Example Party Hire', 30),
             (v_venue, 'Napkins', 'linen', 'guest', 1, 1, 5, 'Example Linen', 14),
             (v_venue, 'Tablecloths', 'linen', 'table', 1, 1, 10, 'Example Linen', 14),
             (v_venue, 'Centrepieces', 'flowers', 'table', 1, 1, 0, 'Example Flowers', 7),
             (v_venue, 'Sparkling wine for the toast', 'drinks', 'guest', 1, 6, 10, 'Example Cellar', 21),
             (v_venue, 'Generator', 'equipment', 'fixed', 1, 1, 0, '', 45);

    for w in 1..2 loop
      insert into public.weddings (venue_id, couple_names, wedding_date, room_id, menu_id, rsvp_deadline)
        values (v_venue, v.couples[w], current_date + 90 * w, v_room, v_menu, now() + interval '60 days' * w)
        returning id into v_wedding;

      foreach v_partner in array array[
        pg_temp.add_user(format('couple%sa@%s.example', w, v.slug)),
        pg_temp.add_user(format('couple%sb@%s.example', w, v.slug))]
      loop
        insert into public.wedding_members (venue_id, wedding_id, user_id) values (v_venue, v_wedding, v_partner);
      end loop;

      insert into public.invitations (venue_id, wedding_id, kind, email, token_hash, expires_at, created_by)
        values (v_venue, v_wedding, 'couple', format('partner%s@%s.example', w, v.slug),
                encode(extensions.gen_random_bytes(32), 'hex'), now() + interval '7 days', v_staff);

      insert into public.wedding_menu_items (venue_id, wedding_id, course_id, item_id)
        values (v_venue, v_wedding, v_starter, v_soup), (v_venue, v_wedding, v_main, v_beef),
               (v_venue, v_wedding, v_main, v_risotto);

      insert into public.households (venue_id, wedding_id, display_name, last_replied_at)
        values (v_venue, v_wedding, v.households[w], now()) returning id into v_household;
      insert into public.guests (venue_id, wedding_id, household_id, name, rsvp)
        values (v_venue, v_wedding, v_household, 'Sipho Example', 'declined');
      insert into public.guests (venue_id, wedding_id, household_id, name, rsvp, dietary_tags, allergy_text)
        values (v_venue, v_wedding, v_household, 'Ruth Example', 'attending', '{vegetarian}', 'Peanuts, even traces')
        returning id into v_guest;
      insert into public.guest_meal_choices (venue_id, wedding_id, guest_id, course_id, item_id)
        values (v_venue, v_wedding, v_guest, v_starter, v_soup), (v_venue, v_wedding, v_guest, v_main, v_risotto);

      insert into public.layout_tables (venue_id, wedding_id, table_type_id, label, x_mm, y_mm)
        values (v_venue, v_wedding, v_round, 'Table 1', 3000, 5000) returning id into v_table;
      insert into public.seat_assignments (venue_id, wedding_id, guest_id, layout_table_id, seat_number)
        values (v_venue, v_wedding, v_guest, v_table, 1);

      insert into public.invitation_cards (venue_id, wedding_id, message, start_time, address, dress_code, programme, note)
        values (v_venue, v_wedding,
          'We can’t imagine this day without you. Come and celebrate with us, under the oaks and long into the night.',
          '15:00', '1 Example Avenue, Example Valley', 'Garden formal, in soft colours',
          '[{"time": "15:00", "title": "Ceremony under the oaks"}, {"time": "16:00", "title": "Drinks on the lawn"},
            {"time": "18:00", "title": "Dinner and speeches"}, {"time": "20:30", "title": "First dance"}]',
          'Parking is at the main gate. The lawn is soft, so leave thin heels at home.');

      insert into public.wedding_costs (venue_id, wedding_id, description, quantity, unit_price_cents, due_date)
        values (v_venue, v_wedding, 'Venue hire', 1, 2500000, current_date + 14) returning id into v_cost;
      insert into public.wedding_payments (id, venue_id, wedding_id, cost_id, amount_cents, method, paid_on, reference, recorded_by)
        values (gen_random_uuid(), v_venue, v_wedding, v_cost, 1000000, 'bank_transfer', current_date - 7, 'Deposit', v_staff);
      insert into public.wedding_costs (venue_id, wedding_id, description, quantity, unit_price_cents, due_date)
        values (v_venue, v_wedding, 'Three-course dinner', 40, 65000, current_date + 60);

      update public.wedding_supplies set status = 'ordered', ordered_quantity = 1
        where wedding_id = v_wedding and name = 'Generator';

      insert into public.final_versions (venue_id, wedding_id, version_number, snapshot, submitted_by)
        values (v_venue, v_wedding, 1, public.wedding_snapshot(v_wedding), v_partner);
      -- Reopened since, and one guest has to reply again.
      update public.guests set rsvp = 'pending' where wedding_id = v_wedding and name = 'Sipho Example';
      insert into public.audit_events (venue_id, wedding_id, actor_id, action, entity_type, entity_id)
        values (v_venue, v_wedding, v_partner, 'submitted', 'final_version', v_wedding);
    end loop;
  end loop;
end
$$;
