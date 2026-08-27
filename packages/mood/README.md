# mood/ — behavioral indication family

Productized behavior-state indicators: plugins watch the agent's session behavior and expose a compact, user-facing state, rather than adding model-facing context or enforcing loop budgets.

| Package | Role | ctx key |
|---|---|---|
| [mood/](mood/README.md) | Four-state behavioral mood snapshot from session events | ctx.mood + mood/change event |
