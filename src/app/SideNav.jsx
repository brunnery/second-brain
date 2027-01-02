/* Laptop navigation: every page on its own, including what the phone keeps under More. */
import { Home, Dumbbell, Flame, Moon, Target, UtensilsCrossed, Scale, Cloud, Bell, CalendarDays, CalendarSync, Archive, CloudSun, GraduationCap, Wallet, Plane, ShoppingBag, ListChecks, LayoutList, ShoppingCart } from "lucide-react";
import { go } from "./router.js";

const GROUPS = [
  [
    { to: "home", label: "Overview", Icon: Home },
    { to: "days", label: "Day plan", Icon: LayoutList, color: "var(--train)" },
    { to: "week", label: "Week", Icon: CalendarDays, color: "var(--money)" },
    { to: "weather", label: "Weather", Icon: CloudSun, color: "var(--money)" },
    { to: "progress", label: "Progress", Icon: ListChecks, color: "var(--train)" },
    { to: "uni", label: "Uni", Icon: GraduationCap, color: "var(--food)" },
    { to: "money", label: "Money", Icon: Wallet, color: "var(--money)" },
    { to: "travel", label: "Travel", Icon: Plane, color: "var(--money)" },
    { to: "buy", label: "To buy", Icon: ShoppingBag, color: "var(--food)" },
  ],
  [
    { to: "plan/training", label: "Training", Icon: Dumbbell, color: "var(--train)" },
    { to: "plan/cardio", label: "Cardio", Icon: Flame, color: "var(--cardio)" },
    { to: "routines", label: "Routines", Icon: Moon, color: "var(--mobility)" },
    { to: "plan/food", label: "Food", Icon: UtensilsCrossed, color: "var(--food)" },
    { to: "groceries", label: "Groceries", Icon: ShoppingCart, color: "var(--food)" },
    { to: "more/body", label: "Weight", Icon: Scale, color: "var(--food)" },
  ],
  [
    { to: "more/goals", label: "Goals", Icon: Target },
    { to: "more/calendar", label: "Plan feed", Icon: CalendarSync },
    { to: "more/notify", label: "Reminders", Icon: Bell },
    { to: "more/sync", label: "Sync", Icon: Cloud },
    { to: "more/backup", label: "Backup", Icon: Archive },
  ],
];

export default function SideNav({ route }) {
  const path = route.join("/");
  const all = GROUPS.flat();
  const active = all.find((t) => path === t.to || path.startsWith(`${t.to}/`))?.to || (route[0] === "more" ? null : "home");
  return (
    <nav className="sidenav" aria-label="Main">
      {GROUPS.map((items, i) => (
        <div key={i} className="sidenav-group">
          {items.map(({ to, label, Icon, color }) => (
            <button key={to} type="button" className={active === to ? "on" : ""} style={{ "--tabc": color }} aria-current={active === to ? "page" : undefined} onClick={() => go(to)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
