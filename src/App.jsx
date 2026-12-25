import { Home, Moon, Menu } from "lucide-react";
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
import { useFeedSnapshot, useMigrations } from "./features/coach.js";

const TABS = [
  { key: "home", label: "Today", Icon: Home, color: "var(--text)" },
  { key: "routines", label: "Routines", Icon: Moon, color: "var(--mobility)" },
  { key: "more", label: "More", Icon: Menu, color: "var(--text)" },
];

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
  else if (section === "more") page = <MorePage route={rest} />;
  else page = <TodayPage />;

  const active = TABS.find((t) => t.key === section)?.key || "home";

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
