import { Home, Moon, Menu, CalendarDays, GraduationCap, ListChecks } from "lucide-react";
import { useRoute, go } from "./app/router.js";
import SideNav from "./app/SideNav.jsx";
import { useDesktop } from "./lib/device.js";
import TrainingPlanPage from "./features/plan/TrainingPlanPage.jsx";
import FoodPlanPage from "./features/plan/FoodPlanPage.jsx";
import CardioPlanPage from "./features/plan/CardioPlanPage.jsx";
import { ToastHost } from "./components/ui.jsx";
import { useProfile } from "./features/profile/store.js";
import Onboarding from "./features/profile/Onboarding.jsx";
import TodayPage from "./features/today/TodayPage.jsx";
import RoutinesView from "./features/routines/RoutinesView.jsx";
import { PageHead } from "./components/ui.jsx";
import MorePage from "./features/settings/MorePage.jsx";
import "./features/hubStores.js";
import DaysPage from "./features/today/Hub.jsx";
import WeekPage from "./features/week/WeekPage.jsx";
import WeatherPage from "./features/weather/WeatherPage.jsx";
import UniPage from "./features/uni/UniPage.jsx";
import TravelPage from "./features/travel/TravelPage.jsx";
import MoneyDeskPage from "./features/money/MoneyDeskPage.jsx";
import ProgressPage from "./features/progress/ProgressPage.jsx";
import GroceryPage from "./features/nutrition/GroceryPage.jsx";
import BuyPage from "./features/buy/BuyPage.jsx";
import { useFeedSnapshot, useMigrations } from "./features/coach.js";

const TABS = [
  { key: "home", label: "Today", Icon: Home, color: "var(--text)" },
  { key: "week", label: "Week", Icon: CalendarDays, color: "var(--money)" },
  { key: "routines", label: "Routines", Icon: Moon, color: "var(--mobility)" },
  { key: "uni", label: "Uni", Icon: GraduationCap, color: "var(--food)" },
  { key: "progress", label: "Progress", Icon: ListChecks, color: "var(--train)" },
  { key: "more", label: "More", Icon: Menu, color: "var(--text)" },
];

/* Dec 2026: hub pages; on the phone weather, money, travel and to buy are opened from More */
const HUB = { days: DaysPage, week: WeekPage, weather: WeatherPage, uni: UniPage, travel: TravelPage, money: MoneyDeskPage, progress: ProgressPage, buy: BuyPage, groceries: GroceryPage };
const UNDER_MORE = ["weather", "money", "travel", "buy", "groceries"];

/* a date from the address, or null */
const isoOf = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x || "") ? x : null);

export default function App() {
  const [profile] = useProfile();
  const route = useRoute();
  const desktop = useDesktop();
  const [section, ...rest] = route;
  useFeedSnapshot();
  useMigrations();

  if (!profile.onboarded) return <Onboarding />;

  let page;
  // Simplified app (Nov 2026): Train / Food / Money tabs are hidden, their code and data stay.
  if (section === "routines" || (section === "train" && rest[0] === "mobility")) page = <><PageHead eyebrow="Evenings" title="Routines" /><RoutinesView key={rest[0]} initial={rest[0]} /></>;
  else if (section === "plan" && rest[0] === "training") page = <TrainingPlanPage key={rest[1]} date={isoOf(rest[1])} />;
  else if (section === "plan" && rest[0] === "food") page = <FoodPlanPage key={rest[1]} date={isoOf(rest[1])} />;
  else if (section === "plan" && rest[0] === "cardio") page = <CardioPlanPage date={isoOf(rest[1])} />;
  else if (HUB[section]) { const Page = HUB[section]; page = <Page route={rest} />; }
  else if (section === "more") page = <MorePage route={rest} />;
  else page = <TodayPage />;

  const active = TABS.find((t) => t.key === section)?.key || (UNDER_MORE.includes(section) ? "more" : "home");

  return (
    <>
      <main className="app">{page}</main>
      {desktop ? <SideNav route={route} /> : <nav className="tabbar" aria-label="Main">
        <div className="tabbar-inner">
          {TABS.map(({ key, label, Icon, color }) => (
            <button key={key} className={`tab ${active === key ? "on" : ""}`} style={{ "--tabc": color }}
              aria-current={active === key ? "page" : undefined} onClick={() => go(key)}>
              <Icon size={21} strokeWidth={active === key ? 2.4 : 1.9} />
              {label}
              <span className="pip" />
            </button>
          ))}
        </div>
      </nav>}
      <ToastHost />
    </>
  );
}
