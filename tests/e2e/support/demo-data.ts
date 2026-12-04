import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

/**
 * Synthetic demo content for browser tests and local trials: it is created through the app's own
 * API, as a signed-in person would, so every rule and permission applies and nothing bypasses
 * RLS. Only made-up names; never real household data.
 */

/** Today in the given zone and a day `offset` days from it, as YYYY-MM-DD. */
export function demoDay(offset = 0, timeZone = "Europe/Brussels"): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const value = new Date(`${today}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

async function post(
  page: Page,
  baseURL: string,
  path: string,
  data: object,
  method: "post" | "put" | "patch" = "post",
): Promise<unknown> {
  const response = await page.request[method](`${baseURL}${path}`, {
    data,
    headers: { origin: baseURL, "content-type": "application/json" },
  });
  if (!response.ok()) {
    throw new Error(
      `${method.toUpperCase()} ${path} answered ${String(response.status())}: ${await response.text()}`,
    );
  }
  return response.json();
}

interface DemoHabit {
  readonly name: string;
  readonly description?: string;
  readonly schedule: { kind: string; weekdays?: number[]; target?: number };
  readonly tracking?: {
    target: number;
    unit: string;
    unitKind: "preset" | "custom";
    quickAdds: number[];
  };
  /** Days back from today to complete (at most 7, the app's backdating limit). */
  readonly completedDaysAgo?: number[];
  readonly startedDaysAgo: number;
}

/** A varied set: once a day, weekdays, weekly targets, quantities, and names that are very long. */
export const demoHabits: readonly DemoHabit[] = [
  {
    name: "Morning stretch",
    description: "Ten minutes before breakfast.",
    schedule: { kind: "daily" },
    completedDaysAgo: [0, 1, 2, 3, 5],
    startedDaysAgo: 7,
  },
  {
    name: "Read for twenty minutes before going to sleep, without the phone in the room",
    schedule: { kind: "daily" },
    completedDaysAgo: [1, 2],
    startedDaysAgo: 7,
  },
  {
    name: "Gym",
    schedule: { kind: "weekly", target: 3 },
    completedDaysAgo: [1, 3],
    startedDaysAgo: 7,
  },
  {
    name: "Water the plants",
    schedule: { kind: "weekdays", weekdays: [1, 4] },
    completedDaysAgo: [],
    startedDaysAgo: 7,
  },
  {
    name: "Drink water",
    schedule: { kind: "daily" },
    tracking: { target: 2000, unit: "ml", unitKind: "preset", quickAdds: [250, 500] },
    startedDaysAgo: 7,
  },
  {
    name: "Supercalifragilisticexpialidocious-Habit-Name-Without-Any-Spaces-At-All",
    schedule: { kind: "daily" },
    startedDaysAgo: 3,
  },
];

/** Creates the demo habits for the signed-in person (personal), or in a Home when `homeId` is set. */
export async function seedDemoHabits(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
  /** Leave out content whose appearance depends on the weekday or month (visual tests). */
  stable = false,
): Promise<string[]> {
  const ids: string[] = [];
  for (const habit of demoHabits.filter((h) => !stable || h.schedule.kind === "daily")) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/habits", {
      id,
      homeId,
      name: habit.name,
      description: habit.description ?? "",
      schedule: habit.schedule,
      startsOn: demoDay(-habit.startedDaysAgo),
      weekStart: "monday",
      tracking: habit.tracking ?? null,
    });
    ids.push(id);
    for (const ago of habit.completedDaysAgo ?? []) {
      await post(page, baseURL, `/api/v1/habits/${id}/checkins`, {
        id: randomUUID(),
        onDate: demoDay(-ago),
        note: "",
        source: "app",
      });
    }
  }
  return ids;
}

interface DemoGoal {
  readonly title: string;
  readonly description?: string;
  readonly kind: "completion" | "measurable";
  readonly measure?: { target: number; unit: string; unitKind: "preset" | "custom" };
  readonly initial?: number;
  readonly deadlineInDays?: number;
  /** Amounts added as progress entries, oldest first (measurable goals only). */
  readonly entries?: readonly number[];
}

/** Goals of both kinds, one with a very long title, with and without a deadline. */
export const demoGoals: readonly DemoGoal[] = [
  {
    title: "Save for the summer holiday",
    description: "Put a little aside every month.",
    kind: "measurable",
    measure: { target: 1000, unit: "euro", unitKind: "custom" },
    initial: 250,
    deadlineInDays: 120,
    entries: [150, 100],
  },
  {
    title: "Run 100 km this autumn",
    kind: "measurable",
    measure: { target: 100, unit: "km", unitKind: "preset" },
    entries: [12.5, 7, 9.25],
    deadlineInDays: 45,
  },
  {
    title: "Read twelve books",
    kind: "measurable",
    measure: { target: 12, unit: "books", unitKind: "custom" },
    initial: 3,
  },
  { title: "Renew my passport", kind: "completion", deadlineInDays: 21 },
  { title: "Finish the family photo album", kind: "completion" },
  {
    title: "Organise the big spring clean of the attic, garage and shed together",
    kind: "completion",
    deadlineInDays: 90,
  },
];

interface DemoSeries {
  readonly title: string;
  readonly kind: "completion" | "measurable";
  readonly frequency: "weekly" | "monthly" | "yearly";
  readonly measure?: { target: number; unit: string; unitKind: "preset" | "custom" };
}

/** Recurring goals: a quantity per week, a monthly and a yearly completion goal. */
export const demoSeries: readonly DemoSeries[] = [
  {
    title: "Run 25 km a week",
    kind: "measurable",
    frequency: "weekly",
    measure: { target: 25, unit: "km", unitKind: "preset" },
  },
  { title: "No sweets", kind: "completion", frequency: "monthly" },
  { title: "Book the yearly check-up", kind: "completion", frequency: "yearly" },
];

/** Creates the demo goals and recurring goals for the signed-in person, or in a Home. */
export async function seedDemoGoals(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
  /** Leave out content whose appearance depends on the weekday or month (visual tests). */
  stable = false,
): Promise<string[]> {
  const ids: string[] = [];
  for (const goal of demoGoals) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/goals", {
      id,
      homeId,
      kind: goal.kind,
      title: goal.title,
      description: goal.description ?? "",
      measure: goal.measure ?? null,
      initial: goal.initial ?? null,
      deadline: goal.deadlineInDays === undefined ? null : demoDay(goal.deadlineInDays),
    });
    ids.push(id);
    for (const quantity of goal.entries ?? []) {
      await post(page, baseURL, `/api/v1/goals/${id}/entries`, {
        id: randomUUID(),
        mode: "add",
        quantity,
        note: "",
        source: "app",
      });
    }
  }
  for (const series of stable ? [] : demoSeries) {
    await post(page, baseURL, "/api/v1/goal-series", {
      id: randomUUID(),
      homeId,
      kind: series.kind,
      frequency: series.frequency,
      title: series.title,
      description: "",
      measure: series.measure ?? null,
      weekStart: "monday",
      firstPeriod: demoDay(0),
    });
  }
  return ids;
}

interface DemoTask {
  readonly title: string;
  readonly list: string;
  readonly description?: string;
  readonly priority?: "low" | "normal" | "high" | "urgent";
  /** Days from today; negative is overdue. */
  readonly dueInDays?: number;
  readonly labels?: readonly string[];
  readonly subtasks?: readonly string[];
  readonly weekly?: boolean;
  readonly done?: boolean;
}

const demoTaskLists = ["Errands", "Home and garden", "Work and money"] as const;
const demoTaskLabels: readonly { name: string; color: string | null }[] = [
  { name: "Quick", color: null },
  { name: "Needs a phone call", color: null },
];

/** Varied tasks: overdue, undated, long titles, subtasks, a weekly one and a finished one. */
export const demoTasks: readonly DemoTask[] = [
  {
    title: "Buy groceries",
    list: "Errands",
    dueInDays: 0,
    priority: "normal",
    labels: ["Quick"],
    subtasks: ["Milk", "Bread", "Tomatoes"],
  },
  { title: "Return the library books", list: "Errands", dueInDays: -2, priority: "high" },
  {
    title:
      "Compare three quotes for the new kitchen window and decide with the neighbours before the deadline",
    list: "Home and garden",
    description: "Ask about the delivery time and whether the old frame is taken away.",
    dueInDays: 5,
    labels: ["Needs a phone call"],
  },
  { title: "Water the plants", list: "Home and garden", weekly: true, dueInDays: 1 },
  { title: "Sort the garage", list: "Home and garden", priority: "low" },
  { title: "Pay the electricity bill", list: "Work and money", dueInDays: -1, priority: "urgent" },
  {
    title: "Book the dentist",
    list: "Work and money",
    dueInDays: 14,
    labels: ["Needs a phone call"],
  },
  { title: "Send the tax papers", list: "Work and money", done: true },
];

/** Creates lists, labels and tasks for the signed-in person, or in a Home. */
export async function seedDemoTasks(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
  /** Leave out content whose appearance depends on the weekday or month (visual tests). */
  stable = false,
): Promise<string[]> {
  const lists = new Map<string, string>();
  for (const name of demoTaskLists) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/task-lists", { id, homeId, name });
    lists.set(name, id);
  }
  const labels = new Map<string, string>();
  for (const label of demoTaskLabels) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/task-labels", {
      id,
      homeId,
      name: label.name,
      color: label.color,
    });
    labels.set(label.name, id);
  }
  const ids: string[] = [];
  for (const task of demoTasks.filter(
    // Stable: nothing recurring and nothing due further out than two days either way, so no
    // week group or relative label depends on the weekday.
    (t) => !stable || (!t.weekly && Math.abs(t.dueInDays ?? 0) <= 2),
  )) {
    const id = randomUUID();
    const dueDate = task.dueInDays === undefined ? null : demoDay(task.dueInDays);
    await post(page, baseURL, "/api/v1/tasks", {
      id,
      homeId,
      listId: lists.get(task.list),
      title: task.title,
      description: task.description ?? null,
      startDate: null,
      dueDate,
      priority: task.priority ?? null,
      labelIds: (task.labels ?? []).map((name) => labels.get(name)),
      assigneeIds: [],
      recurrence: task.weekly
        ? {
            frequency: "weekly",
            interval: 1,
            weekdays: [1, 4],
            startsOn: dueDate,
            endsOn: null,
            count: null,
          }
        : null,
    });
    ids.push(id);
    for (const title of task.subtasks ?? []) {
      await post(page, baseURL, `/api/v1/tasks/${id}/subtasks`, { id: randomUUID(), title });
    }
    if (task.done) {
      await post(page, baseURL, `/api/v1/tasks/${id}/completion`, { completed: true }, "put");
    }
  }
  return ids;
}

interface DemoChore {
  readonly title: string;
  readonly instructions?: string;
  readonly steps?: readonly string[];
  readonly minutes?: number;
  readonly dueInDays?: number;
  readonly recurrence?: { frequency: "daily" | "weekly"; weekdays?: number[] };
}

/** Home chores: one-off and recurring, with steps, minutes and a name that is very long. */
export const demoChores: readonly DemoChore[] = [
  { title: "Take out the bins", recurrence: { frequency: "weekly", weekdays: [2, 5] }, minutes: 5 },
  {
    title: "Clean the bathroom",
    instructions: "Sink, shower and floor. Use the green cloth for the sink.",
    steps: ["Sink", "Shower", "Floor"],
    recurrence: { frequency: "weekly", weekdays: [6] },
    minutes: 30,
  },
  { title: "Feed the fish", recurrence: { frequency: "daily" } },
  {
    title:
      "Clear out the shed, sort what can go to the recycling park and what is worth keeping for the summer",
    dueInDays: 6,
    minutes: 120,
  },
  { title: "Replace the vacuum filter", dueInDays: 0 },
];

/** Creates a chore category and the demo chores in a Home (chores always belong to one). */
export async function seedDemoChores(
  page: Page,
  baseURL: string,
  homeId: string,
  /** Leave out content whose appearance depends on the weekday or month (visual tests). */
  stable = false,
): Promise<string[]> {
  const categoryId = randomUUID();
  await post(page, baseURL, "/api/v1/chore-categories", {
    id: categoryId,
    homeId,
    name: "Cleaning",
    color: "sky",
  });
  const ids: string[] = [];
  // Stable: only chores due today, so the week groups never depend on the weekday.
  for (const chore of demoChores.filter((c) => !stable || (!c.recurrence && !c.dueInDays))) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/chores", {
      id,
      homeId,
      title: chore.title,
      instructions: chore.instructions ?? "",
      categoryId: chore.title.startsWith("Clean") ? categoryId : null,
      minutes: chore.minutes ?? null,
      steps: (chore.steps ?? []).map((label) => ({ label, mandatory: false })),
      assignment: { mode: "none", members: [] },
      dueDate: chore.recurrence ? null : demoDay(chore.dueInDays ?? 0),
      recurrence: chore.recurrence
        ? {
            frequency: chore.recurrence.frequency,
            interval: 1,
            weekdays: chore.recurrence.weekdays ?? null,
            startsOn: demoDay(0),
            endsOn: null,
            count: null,
          }
        : null,
      requiresApproval: false,
    });
    ids.push(id);
  }
  return ids;
}

interface DemoShoppingItem {
  readonly name: string;
  readonly quantity?: string;
  readonly unit?: string;
  readonly notes?: string;
  readonly category?: string;
}

/** Items of the weekly list: quantities, a note, a category and a name that is very long. */
export const demoShoppingItems: readonly DemoShoppingItem[] = [
  { name: "Milk", quantity: "2", unit: "l", category: "Dairy" },
  { name: "Bread", quantity: "1", category: "Bakery" },
  { name: "Tomatoes", quantity: "500", unit: "g", notes: "The ripe ones", category: "Vegetables" },
  { name: "Cheese", category: "Dairy" },
  { name: "Washing-up liquid" },
  {
    name: "Gluten-free sourdough crackers with rosemary and sea salt, the large family pack",
    notes: "Only if they are on offer; otherwise the plain ones from the bottom shelf.",
  },
];

/** Creates a shopping list with categories and items for the signed-in person, or in a Home. */
export async function seedDemoShopping(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
): Promise<string> {
  const listId = randomUUID();
  await post(page, baseURL, "/api/v1/shopping/lists", { id: listId, name: "Weekly shop", homeId });
  const categories = new Map<string, string>();
  for (const name of ["Dairy", "Bakery", "Vegetables"]) {
    const id = randomUUID();
    await post(page, baseURL, `/api/v1/shopping/lists/${listId}/categories`, { id, name });
    categories.set(name, id);
  }
  await post(page, baseURL, `/api/v1/shopping/lists/${listId}/items`, {
    items: demoShoppingItems.map((item) => ({
      id: randomUUID(),
      name: item.name,
      quantity: item.quantity ?? null,
      unit: item.unit ?? null,
      packaging: null,
      notes: item.notes ?? null,
      categoryId: item.category ? (categories.get(item.category) ?? null) : null,
      allowDuplicate: false,
    })),
  });
  return listId;
}

/** Creates pets in a Home; the first has a fuller profile, one has a very long name. */
export async function seedDemoPets(page: Page, baseURL: string, homeId: string): Promise<string[]> {
  const pets = [
    { name: "Bobbie", species: "dog", breed: "Border collie", sex: "male" },
    { name: "Miep", species: "cat", breed: null, sex: "female" },
    {
      name: "Sir Reginald Fluffington the Third of Westminster",
      species: null,
      breed: null,
      sex: null,
    },
  ] as const;
  const ids: string[] = [];
  for (const pet of pets) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/pets", { id, homeId, name: pet.name });
    ids.push(id);
    if (pet.species === null) continue;
    await post(
      page,
      baseURL,
      `/api/v1/pets/${id}`,
      {
        revision: 1,
        profile: {
          name: pet.name,
          species: pet.species,
          speciesLabel: "",
          breed: pet.breed ?? "",
          birthDate: null,
          ageYears: 3,
          ageMonths: null,
          ageRecordedOn: demoDay(0),
          sex: pet.sex,
          neutered: true,
          weight: 12.5,
          weightUnit: "kg",
          weightRecordedOn: demoDay(0),
          vetName: "Dr. Peeters",
          vetClinic: "Dierenkliniek Noord",
          vetPhone: "+32 3 555 01 01",
          vetEmail: "",
          vetAddress: "",
          diet: "Dry food twice a day, no treats from the table.",
          careInstructions: "",
          notes: "",
          unknown: [],
        },
      },
      "patch",
    );
  }
  return ids;
}

interface DemoEvent {
  readonly title: string;
  /** Days from today. */
  readonly day: number;
  readonly start?: string;
  readonly end?: string;
  readonly location?: string;
  readonly allDay?: boolean;
  readonly lastsDays?: number;
  readonly weekly?: boolean;
}

/** Events across a fortnight: timed, all day, multi-day, overlapping, weekly and a long title. */
export const demoEvents: readonly DemoEvent[] = [
  { title: "Dentist", day: 0, start: "09:00", end: "09:45", location: "Kerkstraat 12" },
  { title: "Team lunch", day: 0, start: "12:30", end: "13:30" },
  { title: "Parents evening at school", day: 0, start: "19:00", end: "20:30" },
  { title: "Birthday of Oma", day: 2, allDay: true },
  { title: "Swimming lesson", day: 1, start: "17:00", end: "18:00", weekly: true },
  { title: "Football", day: 3, start: "17:00", end: "18:30" },
  { title: "Weekend away in the Ardennes", day: 5, allDay: true, lastsDays: 3 },
  {
    title: "Annual meeting of the neighbourhood association, including the budget vote",
    day: 7,
    start: "20:00",
    end: "22:00",
    location: "Community centre, Hoogstraat 140, second floor",
  },
  { title: "Plumber", day: 4, start: "08:00", end: "12:00" },
  { title: "Dinner with the Peeters family", day: 4, start: "18:30", end: "21:30" },
];

/** Creates the demo events for the signed-in person, or in a Home. */
export async function seedDemoCalendar(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
): Promise<string[]> {
  const ids: string[] = [];
  for (const event of demoEvents) {
    const id = randomUUID();
    const startsOn = demoDay(event.day);
    await post(page, baseURL, "/api/v1/calendar/events", {
      id,
      homeId,
      event: {
        title: event.title,
        location: event.location ?? null,
        description: null,
        allDay: event.allDay ?? false,
        startsOn,
        endsOn: demoDay(event.day + (event.lastsDays ?? 1) - 1),
        startTime: event.allDay ? null : (event.start ?? null),
        endTime: event.allDay ? null : (event.end ?? null),
        timezone: "Europe/Brussels",
        repeat: event.weekly
          ? {
              frequency: "weekly",
              interval: 1,
              weekdays: [isoWeekdayOf(startsOn)],
              endsOn: null,
              count: 8,
            }
          : null,
        reminder: null,
      },
    });
    ids.push(id);
  }
  return ids;
}

function isoWeekdayOf(date: string): number {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

type DemoQuantity = { num: number; den: number; style: "decimal" | "fraction" };
const qty = (num: number, den = 1, style: "decimal" | "fraction" = "decimal"): DemoQuantity => ({
  num,
  den,
  style,
});

interface DemoIngredient {
  readonly name: string;
  readonly quantity?: DemoQuantity;
  readonly unit?: string;
  readonly note?: string;
}

interface DemoRecipe {
  readonly name: string;
  readonly servings?: number;
  readonly prepMinutes?: number;
  readonly cookMinutes?: number;
  readonly tags?: readonly string[];
  readonly notes?: string;
  readonly ingredients: readonly DemoIngredient[];
  readonly steps: readonly string[];
}

/** Recipes with and without times, fractions, notes, many steps and a very long name. */
export const demoRecipes: readonly DemoRecipe[] = [
  {
    name: "Pasta with tomato sauce",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 20,
    tags: ["Quick", "Vegetarian"],
    ingredients: [
      { name: "Spaghetti", quantity: qty(400), unit: "g" },
      { name: "Tomatoes", quantity: qty(800), unit: "g", note: "tinned, chopped" },
      { name: "Olive oil", quantity: qty(2), unit: "tbsp" },
      { name: "Garlic", quantity: qty(2), unit: "clove" },
      { name: "Salt" },
    ],
    steps: [
      "Boil the pasta in plenty of salted water.",
      "Fry the garlic gently in the oil, add the tomatoes and simmer for fifteen minutes.",
      "Drain the pasta and toss it with the sauce.",
    ],
  },
  {
    name: "Overnight oats",
    servings: 1,
    prepMinutes: 5,
    tags: ["Breakfast"],
    notes: "Keeps for two days in the fridge.",
    ingredients: [
      { name: "Oats", quantity: qty(1, 2, "fraction"), unit: "cup" },
      { name: "Milk", quantity: qty(150), unit: "ml" },
      { name: "Honey", quantity: qty(1), unit: "tsp" },
    ],
    steps: ["Mix everything in a jar.", "Leave it in the fridge overnight."],
  },
  {
    name: "Grandma's slow-cooked Flemish beef and beer stew with mustard bread and fries",
    servings: 6,
    prepMinutes: 30,
    cookMinutes: 180,
    tags: ["Weekend", "Belgian", "Comfort food"],
    ingredients: [
      { name: "Beef chuck", quantity: qty(1500), unit: "g", note: "in large cubes" },
      { name: "Brown beer", quantity: qty(660), unit: "ml" },
      { name: "Onions", quantity: qty(3), unit: "piece" },
      { name: "Bread", quantity: qty(2), unit: "slice" },
      { name: "Mustard", quantity: qty(2), unit: "tbsp" },
      { name: "Brown sugar", quantity: qty(1), unit: "tbsp" },
    ],
    steps: [
      "Brown the beef in batches.",
      "Soften the onions in the same pan.",
      "Add the beer, sugar and the bread spread with mustard.",
      "Simmer gently with the lid on for three hours, stirring now and then.",
      "Serve with fries.",
    ],
  },
  {
    name: "Green salad",
    ingredients: [{ name: "Lettuce" }, { name: "Cucumber" }, { name: "Vinaigrette" }],
    steps: ["Wash, chop and dress."],
  },
];

/** Creates published demo recipes for the signed-in person, or in a Home; returns their ids. */
export async function seedDemoRecipes(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
): Promise<string[]> {
  const ids: string[] = [];
  for (const recipe of demoRecipes) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/recipes", {
      id,
      homeId,
      publish: true,
      content: {
        name: recipe.name,
        servings: recipe.servings ?? null,
        servingsLabel: null,
        prepMinutes: recipe.prepMinutes ?? null,
        cookMinutes: recipe.cookMinutes ?? null,
        notes: recipe.notes ?? null,
        tags: recipe.tags ?? [],
        ingredients: recipe.ingredients.map((ingredient) => ({
          name: ingredient.name,
          quantity: ingredient.quantity ?? null,
          unit: ingredient.unit ?? null,
          note: ingredient.note ?? null,
        })),
        steps: recipe.steps,
        coverFileId: null,
      },
    });
    ids.push(id);
  }
  return ids;
}

/**
 * Plans meals in the week the planner shows today (from its first day, so every meal is on screen
 * whatever the weekday) for the signed-in person, or in a Home: recipes and custom titles in the
 * standard slots, a note and a long title. Seeds the recipes first when none are given.
 */
export async function seedDemoMeals(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
  recipeIds?: readonly string[],
): Promise<void> {
  const recipes = recipeIds ?? (await seedDemoRecipes(page, baseURL, homeId));
  // Anchor on the Monday of this week, the default first weekday of the planner, so every seeded
  // day lies in the shown week whatever weekday the suite runs on (the plan alone starts today).
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const params = new URLSearchParams({ from: monday.toISOString().slice(0, 10) });
  if (homeId) params.set("homeId", homeId);
  const response = await page.request.get(`${baseURL}/api/v1/meals/plan?${params.toString()}`);
  if (!response.ok()) throw new Error(`GET meals plan answered ${String(response.status())}`);
  const { plan } = (await response.json()) as {
    plan: { from: string; slots: { id: string; standardKey: string | null; enabled: boolean }[] };
  };
  const weekDay = (offset: number): string => {
    const value = new Date(`${plan.from}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  };
  const slot = (key: string): string => {
    const found = plan.slots.find((s) => s.standardKey === key && s.enabled) ?? plan.slots[0];
    if (!found) throw new Error("The meal plan has no slots");
    return found.id;
  };
  const keys = plan.slots.map((s) => s.standardKey);
  const breakfast = keys.includes("breakfast") ? "breakfast" : (keys[0] ?? "");
  const dinner = keys.includes("dinner") ? "dinner" : (keys[keys.length - 1] ?? "");
  const meals: {
    day: number;
    key: string;
    recipe?: number;
    title?: string;
    notes?: string;
    servings?: number;
  }[] = [
    { day: 0, key: breakfast, recipe: 1 },
    { day: 0, key: dinner, recipe: 0, servings: 4, notes: "Double the garlic." },
    { day: 1, key: dinner, title: "Leftovers" },
    { day: 2, key: dinner, recipe: 2 },
    { day: 3, key: dinner, title: "Pizza night with the neighbours and their three kids" },
    { day: 4, key: breakfast, recipe: 1 },
    { day: 5, key: dinner, recipe: 3 },
  ];
  for (const meal of meals) {
    const recipeId = meal.recipe === undefined ? null : (recipes[meal.recipe] ?? null);
    await post(page, baseURL, "/api/v1/meals/entries", {
      id: randomUUID(),
      homeId,
      date: weekDay(meal.day),
      slotId: slot(meal.key),
      recipeId,
      title: recipeId ? null : (meal.title ?? "Meal"),
      notes: meal.notes ?? null,
      servings: recipeId ? (meal.servings ?? null) : null,
    });
  }
}

/** Personal points: a few credits and a correction, two rewards, and one redeemed. */
export async function seedDemoPersonalPoints(page: Page, baseURL: string): Promise<void> {
  const credits: [number, string][] = [
    [40, "Finished the online course"],
    [15, "Ran 5 km"],
    [25, "A whole week without sweets, every single day, even at the birthday party on Friday"],
    [-5, "Correction: counted the run twice"],
  ];
  for (const [amount, reason] of credits) {
    await post(page, baseURL, "/api/v1/personal-point-adjustments", {
      id: randomUUID(),
      kind: amount > 0 ? "credit" : "correction",
      amount,
      reason,
      dryRun: false,
    });
  }
  const rewards: [string, number, string | null][] = [
    ["New book", 25, "Any book from the shop round the corner."],
    ["Cinema evening", 60, null],
    ["A long weekend away somewhere by the sea, without the laptop or any work email", 500, null],
  ];
  const ids: string[] = [];
  for (const [name, cost, description] of rewards) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/personal-rewards", {
      id,
      name,
      description,
      cost,
      enabled: true,
      availableFrom: null,
      availableUntil: null,
      totalLimit: null,
      periodLimit: null,
      limitPeriod: null,
    });
    ids.push(id);
  }
  await post(page, baseURL, "/api/v1/personal-reward-redemptions", {
    id: randomUUID(),
    rewardId: ids[0],
    expectedCost: 25,
    dryRun: false,
  });
}

/** Rewards in a Home (an admin creates them): with and without approval, one very long name. */
export async function seedDemoHomeRewards(
  page: Page,
  baseURL: string,
  homeId: string,
): Promise<void> {
  const rewards: [string, number, boolean][] = [
    ["Choose the film on Friday", 20, false],
    ["Stay up half an hour later", 30, true],
    ["A trip to the theme park with the whole family during the summer holidays", 400, true],
  ];
  for (const [name, cost, requiresApproval] of rewards) {
    await post(page, baseURL, "/api/v1/rewards", {
      id: randomUUID(),
      homeId,
      name,
      description: null,
      cost,
      requiresApproval,
      enabled: true,
      availableFrom: null,
      availableUntil: null,
      totalLimit: null,
      memberLimit: null,
      memberPeriod: null,
    });
  }
}
