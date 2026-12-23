// The choices in the booking form. No browser code: the build uses them too.
export const GOALS = [["live", "To build and live"], ["invest", "To invest"], ["both", "Both"]];
export const BUDGETS = [["u3", "Up to 3 crore"], ["3-4", "3 to 4 crore"], ["4-5", "4 to 5 crore"], ["5+", "Above 5 crore"]];
export const WANT_SIZES = [["1 Kanal", "1 Kanal"], ["14 Marla", "14 Marla"], ["10 Marla", "10 Marla"], ["", "Not sure"]];
// the answers in one line, for the message to our team
export function bookSummary(b = {}) {
  const name = (list, k) => (list.find((g) => g[0] === k) || [])[1];
  return [b.goal && "Goal: " + name(GOALS, b.goal), b.budget && "Budget: " + name(BUDGETS, b.budget), b.size && "Size: " + b.size].filter(Boolean).join(" · ");
}
