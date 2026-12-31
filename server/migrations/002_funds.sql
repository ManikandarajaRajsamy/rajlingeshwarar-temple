alter table funds add column position serial;

-- the standing funds, so a new server can take money before any backup is brought in (an import overwrites them)
insert into funds (id, name_en, name_ta, description, image) values
  ('f1', 'Annadhanam', 'அன்னதானம்', 'Feed devotees every month at the temple.', 'images/fund-annadhanam.jpg'),
  ('f2', 'Renovation', 'திருப்பணி', 'Repair and renovation of the temple structure.', 'images/fund-renovation.jpg'),
  ('f4', 'General', 'பொது நிதி', 'Daily upkeep, oil, flowers and lighting.', 'images/fund-general.jpg'),
  ('f-pooja', 'Pooja bookings', 'பூஜை முன்பதிவு', 'Money received for booked poojas.', 'images/fund-general.jpg'),
  ('f-event', 'Event bookings', 'நிகழ்ச்சி முன்பதிவு', 'Money received for event bookings.', 'images/fund-general.jpg')
on conflict (id) do nothing;
