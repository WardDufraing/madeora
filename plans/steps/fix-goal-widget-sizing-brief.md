# fix/goal-widget-sizing

Problem: "My goal progress" (one goal) defaulted/minimised to a habit-sized card (4 rows) with empty space; "My goals" could shrink to 2 rows and cut a goal in half.
Changes: goal-progress gets its own sizes (default 3 rows, min 3, old maximums kept so saved layouts stay valid); goals list and rings layouts get an editor minimum of 3 rows (compact keeps 2) via variantMinimum.
Not done: pinning "All goals" below a scrolling list (that is PR 219's pattern; goals not yet adopted there, so no overlap).
