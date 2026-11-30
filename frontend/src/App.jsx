import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Assistant from './components/Assistant'
import DemoTour from './components/DemoTour'
import NavBar from './components/NavBar'
import { Spinner } from './components/ui'
import { APP_BYLINE, APP_NAME, PROTOTYPE_NOTE } from './config'
import { homeFor, useApp } from './lib/app'
import Plan from './pages/customer/Plan'
import Landing from './pages/Landing'
import { t } from './lib/i18n'
import { Toaster, useViewTransitions } from './lib/motion'

const Credits = lazy(() => import('./pages/Credits'))
const Budget = lazy(() => import('./pages/customer/Budget'))
const Deals = lazy(() => import('./pages/customer/Deals'))
const List = lazy(() => import('./pages/customer/List'))
const RecipePage = lazy(() => import('./pages/customer/Recipe'))
const Recipes = lazy(() => import('./pages/customer/Recipes'))
const Setup = lazy(() => import('./pages/customer/Setup'))
const Tonight = lazy(() => import('./pages/customer/Tonight'))
const Voila = lazy(() => import('./pages/customer/Voila'))
const Start = lazy(() => import('./pages/Start'))
const Stores = lazy(() => import('./pages/Stores'))
const Login = lazy(() => import('./pages/Login'))
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminDeals = lazy(() => import('./pages/admin/Deals'))
const AdminProducts = lazy(() => import('./pages/admin/Products'))
const AdminRecipes = lazy(() => import('./pages/admin/Recipes'))
const AdminVerification = lazy(() => import('./pages/admin/Verification'))
const TeamDemand = lazy(() => import('./pages/team/Demand'))
const TeamMarkdowns = lazy(() => import('./pages/team/Markdowns'))
const TeamRestock = lazy(() => import('./pages/team/Restock'))
function Guard({ roles, children }) {
  const { me } = useApp()
  const loc = useLocation()
  if (me === undefined) return <Spinner />
  if (!me) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  if (roles && !roles.includes(me.role)) return <Navigate to={homeFor(me)} replace />
  return children
}

export default function App() {
  const { me, tourStep } = useApp()
  const loc = useLocation()
  const bare = loc.pathname === '/setup' // the setup questions get a full-focus page
  useViewTransitions()
  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[3000] focus:m-2 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-white">{t("Skip to content")}</a>
      <NavBar />
      <Toaster />
      <DemoTour />
      <Assistant />
      <main id="main" className={`flex-1 ${bare ? '' : 'mx-auto w-full max-w-7xl px-4 py-8'} ${tourStep != null ? 'pb-48' : ''}`}>
        <div key={loc.pathname} className={bare ? '' : 'anim-page'}>
        <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="/" element={me ? <Navigate to={homeFor(me)} replace /> : <Landing />} />
          <Route path="/how" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/start" element={<Start />} />
          <Route path="/stores" element={<Stores />} />
          <Route path="/credits" element={<Credits />} />
          <Route path="/setup" element={<Guard roles={['customer']}><Setup /></Guard>} />
          <Route path="/plan" element={<Guard roles={['customer']}><Plan /></Guard>} />
          <Route path="/list" element={<Guard roles={['customer']}><List /></Guard>} />
          <Route path="/tonight" element={<Guard roles={['customer']}><Tonight /></Guard>} />
          <Route path="/recipes" element={<Guard roles={['customer']}><Recipes /></Guard>} />
          <Route path="/budget" element={<Guard roles={['customer']}><Budget /></Guard>} />
          <Route path="/voila" element={<Guard roles={['customer']}><Voila /></Guard>} />
          <Route path="/deals" element={<Guard><Deals /></Guard>} />
          <Route path="/recipe/:id" element={<Guard><RecipePage /></Guard>} />
          <Route path="/team" element={<Guard roles={['teammate', 'admin']}><TeamRestock /></Guard>} />
          <Route path="/team/demand" element={<Guard roles={['teammate', 'admin']}><TeamDemand /></Guard>} />
          <Route path="/team/markdowns" element={<Guard roles={['teammate', 'admin']}><TeamMarkdowns /></Guard>} />
          <Route path="/admin" element={<Guard roles={['admin']}><AdminDashboard /></Guard>} />
          <Route path="/admin/deals" element={<Guard roles={['admin']}><AdminDeals /></Guard>} />
          <Route path="/admin/products" element={<Guard roles={['admin']}><AdminProducts /></Guard>} />
          <Route path="/admin/verification" element={<Guard roles={['admin']}><AdminVerification /></Guard>} />
          <Route path="/admin/recipes" element={<Guard roles={['admin']}><AdminRecipes /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        </div>
      </main>
      {!bare && (
        <footer className="border-t border-line no-print">
          <div className="mx-auto flex max-w-7xl flex-wrap items-baseline justify-between gap-3 px-4 py-8 text-sm text-muted">
            <span className="max-w-xl">
              <span className="font-serif text-base font-semibold text-ink">{APP_NAME}</span> <span className="font-serif italic">{APP_BYLINE}</span>
              <span className="mt-1 block">{t(PROTOTYPE_NOTE)}</span>
            </span>
            <span>{t('Works with Scene+ and Voilà by Sobeys (pilot). Maps © OpenStreetMap contributors.')} <a className="text-primary underline underline-offset-2" href="/credits">{t("Credits")}</a></span>
          </div>
        </footer>
      )}
    </div>
  )
}
