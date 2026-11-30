/** The 10 setup questions (shared by the homepage and the setup page). */
export const STEPS = [
  { key: 'table', kicker: 'Your household', title: 'Who are you cooking for?', sub: 'We size every recipe and every pack to your table.', side: 'Household', required: true },
  { key: 'budget', kicker: 'Your budget', title: 'What do you want to spend on groceries each week?', sub: "For every meal you ask us to plan. Staples you already have aren't counted.", side: 'Budget', required: true },
  { key: 'value', kicker: 'Your style', title: 'When it comes to price, which sounds like you?', sub: 'This decides how hard we chase the lowest price.', side: 'Shopping style' },
  { key: 'allergies', kicker: 'Safety first', title: 'Does anyone at home have a food allergy?', sub: "We never plan a meal with these. We only trust product data a person has checked.", side: 'Allergies', required: true },
  { key: 'diets', kicker: 'Your table', title: 'Any way of eating we should follow?', sub: 'Pick any that apply, or skip if you eat everything.', side: 'Diets' },
  { key: 'taste', kicker: 'Your tastes', title: 'What does your family love to eat?', sub: 'Pick favourites, and tell us anything to leave out.', side: 'Tastes', required: true },
  { key: 'kitchen', kicker: 'Your evenings', title: 'How much time do you have on a weeknight?', sub: 'Your longest cook time, and how comfortable you are in the kitchen.', side: 'Kitchen' },
  { key: 'rhythm', kicker: 'Your week', title: 'Which meals should we plan?', sub: "Dinners, plus breakfasts, lunches and snacks if you like, and what's already in the cupboard.", side: 'Week & pantry' },
  { key: 'store', kicker: 'Your store', title: 'Where do you usually shop?', sub: 'Deals, markdowns and stock all come from this store.', side: 'Store', required: true },
  { key: 'priorities', kicker: 'Last one', title: 'What matters most to you?', sub: 'When two dinners are equally good, these break the tie.', side: 'Priorities' },
]
