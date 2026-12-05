-- FretGlow AI Dynamic Board Lesson Studio (Guitar Theory + STEM Homework)
-- Run remotely: npx wrangler d1 execute fretglow-db --remote --file=migrations/0002_board_lessons.sql

CREATE TABLE IF NOT EXISTS board_lessons (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL DEFAULT 'stem',
  subject TEXT NOT NULL DEFAULT '数学',
  title TEXT NOT NULL,
  prompt_text TEXT NOT NULL DEFAULT '',
  board_style TEXT NOT NULL DEFAULT 'chalk',
  lesson_json TEXT NOT NULL,
  creator_name TEXT NOT NULL DEFAULT '佳茵琴友',
  views INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_board_lessons_created ON board_lessons(created_at DESC);
