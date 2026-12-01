[.check_runs[] | select(.app.id == 15368 and .name == "Kody Review Gate" and
  (.external_id // "") != "" and
  (.details_url // "" | test("/actions/runs/[0-9]+/job/[0-9]+$")))] | max_by(.id) // empty
