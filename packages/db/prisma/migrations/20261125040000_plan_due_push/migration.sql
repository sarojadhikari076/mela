-- A function's tasks coming due, pushed in the morning to whoever has them (decision 1116), and
-- switched off in Mela's Account › Notifications like Mela's other pushes.
ALTER TYPE "push_kind" ADD VALUE 'PLAN_DUE';
