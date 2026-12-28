#!/bin/sh
# Runs the API and one Celery worker on the same machine, so the worker sleeps and wakes with
# the site. Scheduled jobs need an always-on worker with beat; see docs/runbook.md.
(
  while true; do
    celery -A app.worker.celery_app worker --pool=solo --loglevel=info \
      --without-gossip --without-mingle
    echo "Worker stopped. Restarting in 5 seconds."
    sleep 5
  done
) &
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
