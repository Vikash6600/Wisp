-- A single statement keeps the backup, full planner wipe and replacement atomic
-- even when the SQL plugin uses different pooled connections for separate calls.
CREATE TABLE planner_restore (image TEXT NOT NULL, backup TEXT NOT NULL, saved_at INTEGER NOT NULL);

CREATE TRIGGER restore_planner AFTER INSERT ON planner_restore BEGIN
    SELECT CASE WHEN (SELECT count(*) FROM sync_oplog WHERE synced_at IS NULL)
        != json_array_length(NEW.backup, '$.pending')
        THEN RAISE(ABORT, 'The planner changed during restore. Try again.') END;

    INSERT OR REPLACE INTO app_meta (key, value, updated_at) VALUES
        ('planner_backup', NEW.backup, NEW.saved_at),
        ('planner_backup_at', NEW.saved_at, NEW.saved_at);
    INSERT OR REPLACE INTO app_meta (key, value, updated_at)
        SELECT key, value, NEW.saved_at FROM json_each(NEW.image, '$.meta')
        WHERE key IN ('sync_applied_files','sync_last_snapshot_ts','sync_deltas_since_snapshot','sync_last_synced_at');

    DELETE FROM sync_oplog;
    DELETE FROM tasks;
    DELETE FROM recurrence_rules;
    DELETE FROM lists;
    DELETE FROM spaces;

    INSERT INTO spaces (id, title, color, icon, sort_order, is_archived, updated_at, deleted_at)
    SELECT json_extract(value, '$.id'),
           json_extract(value, '$.title'),
           json_extract(value, '$.color'),
           json_extract(value, '$.icon'),
           json_extract(value, '$.sortOrder'),
           json_extract(value, '$.isArchived'),
           json_extract(value, '$.updatedAt'),
           json_extract(value, '$.deletedAt')
    FROM json_each(NEW.image, '$.snapshot.spaces');

    INSERT INTO lists (id, space_id, title, description, color, icon, due_date, sort_order, is_archived, updated_at, deleted_at)
    SELECT json_extract(value, '$.id'),
           json_extract(value, '$.spaceId'),
           json_extract(value, '$.title'),
           json_extract(value, '$.description'),
           json_extract(value, '$.color'),
           json_extract(value, '$.icon'),
           json_extract(value, '$.dueDate'),
           json_extract(value, '$.sortOrder'),
           json_extract(value, '$.isArchived'),
           json_extract(value, '$.updatedAt'),
           json_extract(value, '$.deletedAt')
    FROM json_each(NEW.image, '$.snapshot.lists');

    INSERT INTO recurrence_rules (id, title, notes, rrule, start_date, end_date, start_minute, duration_minutes, color, reminder_offset_minutes, linked_list_id, linked_space_id, subtask_templates_json, updated_at, deleted_at, kind)
    SELECT json_extract(value, '$.id'),
           json_extract(value, '$.title'),
           json_extract(value, '$.notes'),
           json_extract(value, '$.rrule'),
           json_extract(value, '$.startDate'),
           json_extract(value, '$.endDate'),
           json_extract(value, '$.startMinute'),
           json_extract(value, '$.durationMinutes'),
           json_extract(value, '$.color'),
           json_extract(value, '$.reminderOffsetMinutes'),
           json_extract(value, '$.linkedListId'),
           json_extract(value, '$.linkedSpaceId'),
           coalesce(json_extract(value, '$.subtaskTemplates'), '[]'),
           json_extract(value, '$.updatedAt'),
           json_extract(value, '$.deletedAt'),
           coalesce(json_extract(value, '$.kind'), 'task')
    FROM json_each(NEW.image, '$.snapshot.recurrenceRules');

    INSERT INTO tasks (id, parent_id, title, notes, completed, completed_at, scheduled_date, start_minute, duration_minutes, color, reminder_at, list_id, linked_list_id, linked_space_id, recurrence_id, occurrence_date, is_skipped, sort_order, updated_at, deleted_at, kind, tags_json)
    SELECT json_extract(value, '$.id'),
           json_extract(value, '$.parentId'),
           json_extract(value, '$.title'),
           json_extract(value, '$.notes'),
           json_extract(value, '$.completed'),
           json_extract(value, '$.completedAt'),
           json_extract(value, '$.scheduledDate'),
           json_extract(value, '$.startMinute'),
           json_extract(value, '$.durationMinutes'),
           json_extract(value, '$.color'),
           json_extract(value, '$.reminderAt'),
           json_extract(value, '$.listId'),
           json_extract(value, '$.linkedListId'),
           json_extract(value, '$.linkedSpaceId'),
           json_extract(value, '$.recurrenceId'),
           json_extract(value, '$.occurrenceDate'),
           json_extract(value, '$.isSkipped'),
           json_extract(value, '$.sortOrder'),
           json_extract(value, '$.updatedAt'),
           json_extract(value, '$.deletedAt'),
           coalesce(json_extract(value, '$.kind'), 'task'),
           coalesce(json_extract(value, '$.tags'), '[]')
    FROM json_each(NEW.image, '$.snapshot.tasks');

    INSERT INTO sync_oplog (op_id, entity, entity_id, action, payload_json, hlc_timestamp, device_id, synced_at)
    SELECT json_extract(value, '$.opId'),
           json_extract(value, '$.entity'),
           json_extract(value, '$.entityId'),
           json_extract(value, '$.action'),
           json_extract(value, '$.payloadJson'),
           json_extract(value, '$.hlcTimestamp'),
           json_extract(value, '$.deviceId'),
           json_extract(value, '$.syncedAt')
    FROM json_each(NEW.image, '$.pending');

    DELETE FROM planner_restore;
END;
