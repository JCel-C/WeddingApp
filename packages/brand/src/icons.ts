/**
 * The icons of the app, for web and mobile: lines on a grid of 24 by 24. They
 * only sit beside words, so screen readers skip them.
 */
export const icons = {
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
  calendar: 'M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  settings: 'M4 7h8M16 7h4M14 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4 17h4M12 17h8M10 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  people:
    'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M16 4.9a3.5 3.5 0 0 1 0 6.2M18 14.3a5 5 0 0 1 3.5 4.7v1',
  mail: 'M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM3.5 7l8.5 6 8.5-6',
  plan: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9 7.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM14 7.5h2.5v4H14zM8 16h8',
  dishes: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-1.5 0-3 2-3 5v6h3',
  money: 'M4 5.500h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM3 10h18M7 15h4',
  checklist: 'M9 4h6v3H9zM9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3M9 14l2 2 4-4',
  place: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11zM12 7.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  venue: 'M4 21V8l8-5 8 5v13M3 21h18M9 21v-6h6v6M9 10.500h.01M15 10.500h.01',
  room: 'M6 21V4h12v17M3 21h18M14.5 12.500v.01',
  table: 'M3 9c0-1.7 4-3 9-3s9 1.3 9 3-4 3-9 3-9-1.3-9-3zM12 12v7M8 20c0-.7 1.8-1 4-1s4 .3 4 1',
  supplies: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.5 8-4.500M12 12v9',
  brand:
    'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.4.3-2.8 1.8-2.800H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10zM7.5 11v.01M10.5 7.500v.01M15 7.500v.01',
  privacy: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  message: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z',
  phone:
    'M5 4h3.5l1.7 4.3-2.2 1.6a12 12 0 0 0 6.1 6.100l1.6-2.200L20 15.500V19a1 1 0 0 1-1 1C11 20 4 13 4 5a1 1 0 0 1 1-1z',
  website: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  leave: 'M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8M10 12h11M17 8l4 4-4 4',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  done: 'M5 12.500l4.5 4.500L19 7.5',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2',
  add: 'M12 5v14M5 12h14',
  next: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
} as const
export type IconName = keyof typeof icons
