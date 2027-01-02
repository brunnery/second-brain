import { registerStore, useStore } from "../../lib/storage.js";
import { GROCERIES } from "./data/groceries.js";

registerStore("groceries", () => ({
  schemaVersion: 1,
  items: GROCERIES, // editable: brand, store, label values
  ticks: {},        // { weekStart: { itemId: true } }
  done: {},         // { weekStart: bool } — the one tick for the whole shopping
}));
export const useGroceries = () => useStore("groceries");
