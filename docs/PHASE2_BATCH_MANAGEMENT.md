# SmartSeat 2.0 — Phase 2: Batch Deletion and Archival

## Implemented

- Added authenticated `PUT /api/batches/:id/archive` and `PUT /api/batches/:id/restore` endpoints.
- Archived batches are excluded from the default `GET /api/batches` response. Use `?archivedOnly=true` to list archived batches or `?includeArchived=true` to list all batches.
- Archive preserves Student documents and examination/seating history; it marks the batch inactive and records archive metadata.
- Restore reactivates an archived batch and clears archive metadata.
- Hard deletion requires an exact `confirmBatchName` in the DELETE request body.
- Hard deletion runs inside a MongoDB transaction. It snapshots batch names into saved seating allocations, detaches Batch references from exam subject/participation snapshots and room allocation plans, deletes Student records assigned to the batch, then deletes the Batch document.
- Nominal rolls are embedded student snapshots and are intentionally not deleted.
- Exam subject and participation batch references are now optional to support preserved historical snapshots after batch deletion.
- New exam subject records save `batchName` snapshots.
- Batch Management UI now includes archive/restore actions, an archived-batches view, and typed-name confirmation for permanent deletion.

## API behaviour

- `GET /api/batches` — non-archived batches only (active and inactive).
- `GET /api/batches?archivedOnly=true` — archived batches only.
- `GET /api/batches?includeArchived=true` — all batches.
- `PUT /api/batches/:id/archive` — archive a batch.
- `PUT /api/batches/:id/restore` — restore a batch.
- `DELETE /api/batches/:id` with JSON body `{ "confirmBatchName": "Exact Batch Name" }` — permanently delete an incorrectly uploaded batch.

## Important deployment requirement

Permanent deletion uses MongoDB transactions to avoid partially deleting related records. MongoDB transactions require a replica set or MongoDB Atlas. If the configured MongoDB server is a standalone instance, the delete endpoint will fail safely without committing a partial deletion. Do not work around this by manually deleting documents.

## Not run in this phase

- No database migration was executed.
- No MongoDB data was changed.
- No live API integration test was possible because this working copy has no database credentials or installed `node_modules`.
- Browser interaction testing remains to be completed in the user's local environment.
