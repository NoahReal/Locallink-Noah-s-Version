import { BookOpen, CalendarDays, ListChecks, PiggyBank, ShoppingBasket } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { t } from '../lib/i18n'

const ITEMS = [
  { to: '/plan', label: 'Meal planning', icon: CalendarDays },
  { to: '/recipes', label: 'Recipes', icon: BookOpen },
  { to: '/list', label: 'Ingredients', icon: ShoppingBasket },
  { to: '/budget', label: 'Budgeting', icon: PiggyBank },
  { to: '/setup', label: 'My answers', icon: ListChecks },
]

/** The round shortcuts across the shopper pages. */
export default function Hub() {
  return (
    <nav aria-label={t("Shopper sections")} className="no-print mb-8 flex flex-wrap justify-center gap-x-8 gap-y-4 sm:justify-start sm:gap-x-10">
      {ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end className="group flex flex-col items-center gap-2 text-center">
          {({ isActive }) => (
            <>
              <span className={`grid size-[4.5rem] place-items-center rounded-full border-2 border-ink/80 bg-gradient-to-br from-[#d8f7e4] to-[#c8efc0] text-primary transition duration-200 group-hover:-translate-y-1 group-hover:shadow-lg dark:from-[#234030] dark:to-[#1d3a2a] ${isActive ? 'ring-4 ring-accent/40 shadow-md' : ''}`}>
                <Icon className="size-7" strokeWidth={1.8} />
              </span>
              <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${isActive ? 'bg-primary text-surface' : 'bg-[#d9f2cf] text-[#28543c] dark:bg-primary-soft dark:text-primary'}`}>{t(label)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
