import product from '../product.json'

/**
 * The draft privacy notice, shown on the web and in the app. Square brackets
 * mark what still has to be decided. Change it whenever the app collects,
 * shares or keeps something new.
 */
export const privacyNotice: { title: string; draft: string; sections: { heading: string; text: string[] }[] } = {
  title: 'Privacy notice',
  draft: 'This is a draft for testing. It has not had a legal review yet, so please use invented details only.',
  sections: [
    {
      heading: 'Who is responsible',
      text: [
        `Your venue decides how ${product.name} is used for a wedding held there. ${product.name} is run by [name and contact details], who look after the information for the venue.`,
      ],
    },
    {
      heading: 'What we hold',
      text: [
        'Guests: the name the couple entered, adult or child, whether you’re coming, your dishes, your dietary needs and allergies if you give them, and your seat.',
        'Couples and venue teams: your email address, a scrambled form of your password, and a record of the kinds of changes you make.',
        'What the couple writes on the invitation, such as their message, the addresses and the programme, and whether each household is invited to the ceremony, the reception or both.',
        'What the venue publishes about itself, such as its address, phone number and email. Its couples and their guests see this.',
        'What the venue charges the couple, and the payments it recorded: the amount, the date, how it was paid and a reference. We don’t hold card or bank details.',
        'What the venue orders for a wedding, how many, and the supplier’s name. This names no guest.',
        'Dietary needs and allergies can say something about your health or beliefs. They’re optional. Give only what the kitchen needs to know.',
        'If you reply for other people, including children, please make sure that you may.',
      ],
    },
    {
      heading: 'Why we use it',
      text: [
        'To plan the wedding: to invite guests, prepare the right meals, seat everyone, set up the room, and show the couple what they owe the venue. We don’t sell it, advertise with it, or use it for anything else.',
      ],
    },
    {
      heading: 'Who can see it',
      text: [
        'The couple and the venue’s team see guests’ replies, dietary needs and allergies. The kitchen gets them on a printed sheet.',
        'If a guest taps “Open in Maps”, Google Maps opens with that address.',
        'Only the couple and the venue’s team see costs and payments. Guests don’t. Only the venue’s team sees its supply list.',
        'Anyone with your household’s link can see and change that household’s answers, so share it only with them.',
        'Companies that store the information and send our emails handle it for us: [list of companies]. It is stored in [country].',
      ],
    },
    {
      heading: 'When something goes wrong',
      text: [
        'The app sends us a report of the kind of error and where in our code it happened. We remove names, answers, email addresses and links before it is sent.',
      ],
    },
    {
      heading: 'On your device',
      text: [
        'The website uses a cookie only to keep venue teams and couples signed in. The app keeps your sign-in on your phone. Guests need no account and get no cookies. To stop misuse, we count visits using a scrambled form of the internet address.',
      ],
    },
    {
      heading: 'How long we keep it',
      text: [
        'Until the venue deletes the wedding, [number] days after the date at the latest. Backup copies are deleted within [number] days after that.',
      ],
    },
    {
      heading: 'Your choices',
      text: [
        'You can ask to see, correct or delete what we hold about you. Guests can ask the couple or the venue. You can also contact us at [contact address].',
        'In South Africa, you can complain to the Information Regulator.',
      ],
    },
  ],
}
